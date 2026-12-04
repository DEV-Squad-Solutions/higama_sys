<?php

namespace App\Support;

use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * Web Push without extra packages: VAPID (RFC 8292) + aes128gcm payload encryption (RFC 8188 / 8291).
 * The VAPID key pair is generated on first use and kept in platform_settings (private key encrypted with the app key).
 */
class WebPush
{
    private const KEY = 'webpush';
    private const SPKI_PREFIX = '3059301306072a8648ce3d020106082a8648ce3d030107034200';

    public static function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
    public static function unb64u(string $s): string { return base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4)); }

    /** [privatePem, publicRaw(65 bytes)] */
    public static function vapid(): array
    {
        $row = DB::table('platform_settings')->where('key', self::KEY)->value('value');
        $a = $row ? json_decode($row, true) : null;
        if (is_array($a) && isset($a['priv'], $a['pub'])) {
            return [Crypt::decryptString($a['priv']), self::unb64u($a['pub'])];
        }
        $k = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
        openssl_pkey_export($k, $pem);
        $d = openssl_pkey_get_details($k)['ec'];
        $pub = "\x04" . str_pad($d['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['y'], 32, "\0", STR_PAD_LEFT);
        DB::table('platform_settings')->updateOrInsert(['key' => self::KEY], [
            'value' => json_encode(['priv' => Crypt::encryptString($pem), 'pub' => self::b64u($pub)]),
            'updated_at' => now(), 'created_at' => now(),
        ]);
        return [$pem, $pub];
    }

    public static function publicKey(): string { return self::b64u(self::vapid()[1]); }

    private static function jwt(string $endpoint): string
    {
        [$pem] = self::vapid();
        $u = parse_url($endpoint);
        $aud = $u['scheme'] . '://' . $u['host'] . (isset($u['port']) ? ':' . $u['port'] : '');
        $h = self::b64u(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
        $c = self::b64u(json_encode(['aud' => $aud, 'exp' => time() + 12 * 3600, 'sub' => 'mailto:' . (config('mail.from.address') ?: 'admin@example.com')]));
        openssl_sign("$h.$c", $der, $pem, OPENSSL_ALGO_SHA256);
        // DER ECDSA signature -> raw R||S (64 bytes)
        $o = 3; $rl = ord($der[$o]); $r = substr($der, $o + 1, $rl); $o += 1 + $rl + 1; $sl = ord($der[$o]); $s = substr($der, $o + 1, $sl);
        $r = str_pad(ltrim($r, "\0"), 32, "\0", STR_PAD_LEFT); $s = str_pad(ltrim($s, "\0"), 32, "\0", STR_PAD_LEFT);
        return "$h.$c." . self::b64u($r . $s);
    }

    /** Encrypt one message for a subscription (aes128gcm). Exposed for tests. */
    public static function encrypt(string $payload, string $uaPub, string $authSecret, ?string $asPem = null, ?string $asPub = null, ?string $salt = null): string
    {
        if (! $asPem) {
            $k = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
            openssl_pkey_export($k, $asPem);
            $d = openssl_pkey_get_details($k)['ec'];
            $asPub = "\x04" . str_pad($d['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['y'], 32, "\0", STR_PAD_LEFT);
        }
        $peer = openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(hex2bin(self::SPKI_PREFIX) . $uaPub), 64, "\n") . "-----END PUBLIC KEY-----\n");
        $secret = openssl_pkey_derive($peer, openssl_pkey_get_private($asPem), 32);
        $salt = $salt ?? random_bytes(16);
        $prk = hash_hkdf('sha256', $secret, 32, "WebPush: info\0" . $uaPub . $asPub, $authSecret);
        $cek = hash_hkdf('sha256', $prk, 16, "Content-Encoding: aes128gcm\0", $salt);
        $nonce = hash_hkdf('sha256', $prk, 12, "Content-Encoding: nonce\0", $salt);
        $ct = openssl_encrypt($payload . "\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);
        return $salt . pack('N', 4096) . chr(strlen($asPub)) . $asPub . $ct . $tag;
    }

    /** @return int HTTP status (0 on network error) */
    public static function send(object $sub, array $message): int
    {
        try {
            $body = self::encrypt(json_encode($message, JSON_UNESCAPED_UNICODE), self::unb64u($sub->p256dh), self::unb64u($sub->auth));
            $res = Http::timeout(4)->withHeaders([
                'Authorization' => 'vapid t=' . self::jwt($sub->endpoint) . ', k=' . self::publicKey(),
                'Content-Encoding' => 'aes128gcm', 'TTL' => '86400', 'Urgency' => 'high',
            ])->withBody($body, 'application/octet-stream')->post($sub->endpoint);
            return $res->status();
        } catch (\Throwable) {
            return 0;
        }
    }

    /** Push to every device of the center's admins. Never throws; dead subscriptions are removed. */
    /** A message to one client's own devices (their booking confirmation nudge). Generic text only. */
    public static function notifyUser(?int $userId, array $message): void
    {
        if (! $userId) return;
        try {
            $subs = DB::table('push_subscriptions')->where('user_id', $userId)->select('push_subscriptions.*')->get();
            foreach ($subs as $s) {
                $st = self::send($s, $message);
                if (in_array($st, [404, 410], true)) DB::table('push_subscriptions')->where('id', $s->id)->delete();
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /** Push to every device of the given roles in one center (admins today, and doctors). Never throws; dead subscriptions are removed. */
    public static function notifyRoles(?int $centerId, array $roles, array $message): void
    {
        try {
            $subs = DB::table('push_subscriptions')
                ->join('users', 'users.id', '=', 'push_subscriptions.user_id')
                ->whereIn('users.role', $roles)
                ->where('users.center_id', $centerId)            // the account must still belong to this center today
                ->where('push_subscriptions.center_id', $centerId)
                ->select('push_subscriptions.*')->get();
            foreach ($subs as $s) {
                $st = self::send($s, $message);
                if (in_array($st, [404, 410], true)) DB::table('push_subscriptions')->where('id', $s->id)->delete();
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public static function notifyAdmins(?int $centerId, array $message): void
    {
        self::notifyRoles($centerId, ['admin'], $message);
    }
}
