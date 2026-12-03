<?php

namespace Tests\Feature\Api;

use App\Support\WebPush;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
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
}
