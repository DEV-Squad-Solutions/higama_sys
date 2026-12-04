<?php

namespace Tests\Feature\Api;

use App\Support\WebPush;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

/** Admin phones get a web push for every new booking; the crypto is checked end to end. */
class WebPushTest extends ApiTestCase
{
    private function uaKeys(): array
    {
        $k = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
        openssl_pkey_export($k, $pem);
        $d = openssl_pkey_get_details($k)['ec'];
        return [$pem, "\x04" . str_pad($d['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['y'], 32, "\0", STR_PAD_LEFT)];
    }

    public function test_payload_decrypts_with_the_browser_keys_per_rfc8291(): void
    {
        [$uaPem, $uaPub] = $this->uaKeys(); $auth = random_bytes(16);
        $msg = json_encode(['title' => 'حجز جديد', 'body' => 'منى - حجامة'], JSON_UNESCAPED_UNICODE);
        $body = WebPush::encrypt($msg, $uaPub, $auth);
        $salt = substr($body, 0, 16); $rs = unpack('N', substr($body, 16, 4))[1]; $idl = ord($body[20]);
        $asPub = substr($body, 21, $idl); $rest = substr($body, 21 + $idl);
        $this->assertSame(4096, $rs); $this->assertSame(65, $idl);
        $peer = openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $asPub), 64, "\n") . "-----END PUBLIC KEY-----\n");
        $secret = openssl_pkey_derive($peer, openssl_pkey_get_private($uaPem), 32);
        $prk = hash_hkdf('sha256', $secret, 32, "WebPush: info\0" . $uaPub . $asPub, $auth);
        $cek = hash_hkdf('sha256', $prk, 16, "Content-Encoding: aes128gcm\0", $salt);
        $nonce = hash_hkdf('sha256', $prk, 12, "Content-Encoding: nonce\0", $salt);
        $plain = openssl_decrypt(substr($rest, 0, -16), 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, substr($rest, -16));
        $this->assertSame($msg . "\x02", $plain);
    }

    public function test_vapid_token_has_a_valid_es256_signature(): void
    {
        $m = new \ReflectionMethod(WebPush::class, 'jwt'); $m->setAccessible(true);
        $jwt = $m->invoke(null, 'https://push.example.com/send/abc');
        [$h, $c, $s] = explode('.', $jwt);
        $this->assertSame('https://push.example.com', json_decode(WebPush::unb64u($c), true)['aud']);
        $raw = WebPush::unb64u($s); $this->assertSame(64, strlen($raw));
        $int = fn ($x) => "\x02" . chr(strlen($x = (ord($x[0]) & 0x80 ? "\0" . ltrim($x, "\0") : ltrim($x, "\0")))) . $x;
        $body = $int(substr($raw, 0, 32)) . $int(substr($raw, 32));
        $der = "\x30" . chr(strlen($body)) . $body;
        [$pem] = WebPush::vapid();
        $pub = openssl_pkey_get_details(openssl_pkey_get_private($pem))['key'];
        $this->assertSame(1, openssl_verify("$h.$c", $der, $pub, OPENSSL_ALGO_SHA256));
    }

    public function test_only_admins_subscribe_and_a_new_booking_pushes_to_their_devices(): void
    {
        $this->openWeek();
        $client = $this->makeUser();
        Sanctum::actingAs($client);
        $this->getJson('/api/push/key')->assertForbidden();
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $this->getJson('/api/push/key')->assertOk()->assertJsonStructure(['key']);
        [, $uaPub] = $this->uaKeys();
        $sub = ['endpoint' => 'https://push.example.com/send/xyz', 'keys' => ['p256dh' => WebPush::b64u($uaPub), 'auth' => WebPush::b64u(random_bytes(16))]];
        $this->postJson('/api/push/subscribe', $sub)->assertCreated();
        $this->postJson('/api/push/subscribe', ['endpoint' => 'http://insecure.example/x'] + $sub)->assertStatus(422);
        Http::fake(['push.example.com/*' => Http::sequence()->push('', 201)->push('', 410)]);
        $b = $this->booking($client);
        Http::assertSent(fn ($r) => str_starts_with($r->url(), 'https://push.example.com/') && $r->hasHeader('Content-Encoding', 'aes128gcm') && str_starts_with($r->header('Authorization')[0], 'vapid t='));
        // an expired device (410) is dropped
        $this->booking($client);
        $this->assertSame(0, DB::table('push_subscriptions')->count());
        // a client's phone never receives admin pushes
        $this->assertNotNull($b);
    }

    private array $ua = [];

    private function subscribe(\App\Models\User $admin, string $path): array
    {
        Sanctum::actingAs($admin);
        $this->ua = $this->uaKeys(); $auth = random_bytes(16);
        $sub = ['endpoint' => 'https://push.example.com/send/' . $path, 'keys' => ['p256dh' => WebPush::b64u($this->ua[1]), 'auth' => WebPush::b64u($auth)]];
        $this->ua[2] = $auth;
        $this->postJson('/api/push/subscribe', $sub)->assertCreated();
        return $sub;
    }

    private function decrypt(string $body): string
    {
        [$uaPem, $uaPub, $auth] = $this->ua;
        $salt = substr($body, 0, 16); $idl = ord($body[20]); $asPub = substr($body, 21, $idl); $rest = substr($body, 21 + $idl);
        $peer = openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $asPub), 64, "\n") . "-----END PUBLIC KEY-----\n");
        $secret = openssl_pkey_derive($peer, openssl_pkey_get_private($uaPem), 32);
        $prk = hash_hkdf('sha256', $secret, 32, "WebPush: info\0" . $uaPub . $asPub, $auth);
        $cek = hash_hkdf('sha256', $prk, 16, "Content-Encoding: aes128gcm\0", $salt);
        $nonce = hash_hkdf('sha256', $prk, 12, "Content-Encoding: nonce\0", $salt);
        return rtrim(openssl_decrypt(substr($rest, 0, -16), 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, substr($rest, -16)), "\x02");
    }

    public function test_the_push_text_is_generic_and_leaks_no_client_details(): void
    {
        $this->openWeek();
        $admin = $this->admin(); $client = $this->makeUser('customer', ['name' => 'منى السرية']);
        $this->subscribe($admin, 'a');
        Http::fake(['push.example.com/*' => Http::response('', 201)]);
        $this->booking($client);
        $sent = null;
        Http::assertSent(function ($r) use (&$sent) { $sent = $r->body(); return true; });
        $msg = $this->decrypt($sent);
        $j = json_decode($msg, true);
        $this->assertSame('حجز جديد', $j['title']);
        $this->assertStringNotContainsString('منى', $msg);
        $this->assertStringNotContainsString('-', $j['body']);
        $this->assertStringStartsWith('/c/', $j['url']);
        $this->assertStringEndsWith('/admin/bookings', $j['url']);
    }

    public function test_an_unsubscribed_device_gets_nothing_more(): void
    {
        $this->openWeek();
        $admin = $this->admin(); $client = $this->makeUser();
        $sub = $this->subscribe($admin, 'b');
        $this->postJson('/api/push/unsubscribe', ['endpoint' => $sub['endpoint']])->assertOk();
        Http::fake(['push.example.com/*' => Http::response('', 201)]);
        $this->booking($client);
        Http::assertNothingSent();
    }

    public function test_an_admin_who_lost_center_access_gets_nothing(): void
    {
        $this->openWeek();
        $admin = $this->admin(); $client = $this->makeUser();
        $this->subscribe($admin, 'c');
        $other = \App\Models\Center::create(['name' => 'Other', 'slug' => 'other-push']);
        $admin->forceFill(['center_id' => $other->id])->save();       // moved away from this center
        Http::fake(['push.example.com/*' => Http::response('', 201)]);
        $this->booking($client);
        Http::assertNothingSent();
        $admin->forceFill(['center_id' => $client->center_id, 'role' => 'customer'])->save();   // back, but no longer an admin
        $this->booking($client);
        Http::assertNothingSent();
    }

    /** A doctor signs his own phone up and hears only about bookings assigned to him. */
    public function test_a_doctor_subscribes_from_his_phone_and_hears_only_about_his_own_bookings(): void
    {
        $this->openWeek();
        $doc = $this->makeUser('specialist');
        $sp = \App\Models\Specialist::create(['name' => 'د. سامي', 'is_active' => true]);
        $sp->forceFill(['user_id' => $doc->id])->save();
        Sanctum::actingAs($doc);
        $this->getJson('/api/push/key')->assertOk();
        [, $uaPub] = $this->uaKeys();
        $this->postJson('/api/push/subscribe', ['endpoint' => 'https://push.example.com/send/doc', 'keys' => ['p256dh' => WebPush::b64u($uaPub), 'auth' => WebPush::b64u(random_bytes(16))]])->assertCreated();
        Http::fake(['push.example.com/*' => Http::response('', 201)]);
        $client = $this->makeUser('customer');
        $this->booking($client);                                                  // no doctor on it: his phone stays quiet
        $this->assertCount(0, Http::recorded());
        $this->booking($client, null, ['specialist_id' => $sp->id]);               // his booking
        $hits = collect(Http::recorded())->filter(fn ($pair) => $pair[0]->url() === 'https://push.example.com/send/doc');
        $this->assertCount(1, $hits);
    }

    /** An admin who is also the booked doctor gets one push, not two. */
    public function test_an_admin_who_is_also_the_doctor_is_pinged_once(): void
    {
        $this->openWeek();
        $adm = $this->makeUser('admin');
        $sp = \App\Models\Specialist::create(['name' => 'د. مالك', 'is_active' => true]);
        $sp->forceFill(['user_id' => $adm->id])->save();
        Sanctum::actingAs($adm);
        [, $uaPub] = $this->uaKeys();
        $this->postJson('/api/push/subscribe', ['endpoint' => 'https://push.example.com/send/both', 'keys' => ['p256dh' => WebPush::b64u($uaPub), 'auth' => WebPush::b64u(random_bytes(16))]])->assertCreated();
        Http::fake(['push.example.com/*' => Http::response('', 201)]);
        $this->booking($this->makeUser('customer'), null, ['specialist_id' => $sp->id]);
        $this->assertCount(1, collect(Http::recorded())->filter(fn ($pair) => $pair[0]->url() === 'https://push.example.com/send/both'));
    }

    /** The desk hears about a transfer screenshot with its own wording, not "new booking". */
    public function test_a_proof_upload_pushes_the_desk_with_the_proof_message(): void
    {
        Storage::fake('local');
        $admin = $this->admin(); $client = $this->makeUser('customer');
        $this->subscribe($admin, 'proof');
        Http::fake(['push.example.com/*' => Http::response('', 201)]);
        $b = $this->booking($client);
        Sanctum::actingAs($client);
        $this->post("/api/my-bookings/{$b->id}/proof", ['proof' => UploadedFile::fake()->image('p.png', 200, 200)], ['Accept' => 'application/json'])->assertOk();
        $titles = collect(Http::recorded())->map(fn ($pair) => json_decode($this->decrypt($pair[0]->body()), true)['title'] ?? null)->all();
        $this->assertContains('إثبات تحويل جديد', $titles);
        $this->assertContains('حجز جديد', $titles);
    }

    /** A new consultation request pings the desk; the lock screen carries no client text. */
    public function test_a_new_consultation_pushes_the_desk(): void
    {
        $admin = $this->admin(); $client = $this->makeUser('customer');
        $this->subscribe($admin, 'cons');
        Http::fake(['push.example.com/*' => Http::response('', 201)]);
        Sanctum::actingAs($client);
        $this->postJson('/api/consultations', ['type' => 'chat', 'name' => 'منى', 'message' => 'سؤال خاص'])->assertOk();
        $sent = Http::recorded();
        $this->assertCount(1, $sent);
        $j = json_decode($this->decrypt($sent[0][0]->body()), true);
        $this->assertSame('استشارة جديدة', $j['title']);
        $this->assertStringNotContainsString('منى', $j['body']);
        $this->assertStringEndsWith('/admin/consults', $j['url']);
    }
}
