<?php

namespace App\Support;

use App\Mail\OtpMail;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/** Six-digit email confirmation code: stored hashed, 10 minutes, 5 tries, 60 second resend gap, 5 sends an hour. */
class EmailOtp
{
    public const TTL_MIN = 10;
    public const MAX_TRIES = 5;
    public const COOLDOWN = 60;
    public const MAX_SENDS_PER_HOUR = 5;

    private static function hash(User $u, string $code): string
    {
        return hash_hmac('sha256', $u->id . '|' . mb_strtolower((string) $u->email) . '|' . $code, config('app.key'));
    }

    /** @return array{sent:bool, wait:int, reason?:string} */
    public static function issue(User $u): array
    {
        if (! $u->email || $u->email_verified_at) return ['sent' => false, 'wait' => 0, 'reason' => 'none'];
        $last = DB::table('email_otps')->where('user_id', $u->id)->orderByDesc('id')->first();
        if ($last) {
            $wait = self::COOLDOWN - now()->diffInSeconds(\Illuminate\Support\Carbon::parse($last->last_sent_at), true);
            if ($wait > 0) return ['sent' => false, 'wait' => (int) ceil($wait), 'reason' => 'cooldown'];
        }
        $hour = DB::table('email_otps')->where('user_id', $u->id)->where('last_sent_at', '>=', now()->subHour())->count();
        if ($hour >= self::MAX_SENDS_PER_HOUR) return ['sent' => false, 'wait' => 600, 'reason' => 'hourly'];

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        DB::table('email_otps')->where('user_id', $u->id)->where('last_sent_at', '<', now()->subHour())->delete();
        DB::table('email_otps')->insert([
            'user_id' => $u->id, 'center_id' => $u->center_id, 'email' => $u->email, 'code_hash' => self::hash($u, $code),
            'attempts' => 0, 'expires_at' => now()->addMinutes(self::TTL_MIN), 'last_sent_at' => now(), 'created_at' => now(), 'updated_at' => now(),
        ]);
        try {
            \App\Support\MailSettings::send($u->email, new OtpMail($u, $code, self::TTL_MIN));
        } catch (\Throwable $e) {
            Log::error('OTP mail failed: ' . $e->getMessage());
            return ['sent' => false, 'wait' => 0, 'reason' => 'mail'];
        }
        // When mail only goes to the log (local/staging without SMTP) the code travels in the response so testers can proceed.
        $dev = (\App\Support\MailSettings::apply() || true) && config('mail.default') === 'log' ? ['dev_code' => $code] : [];
        return ['sent' => true, 'wait' => self::COOLDOWN] + $dev;
    }

    /** @return 'ok'|'bad'|'expired'|'locked'|'none' */
    public static function check(User $u, string $code): string
    {
        $row = DB::table('email_otps')->where('user_id', $u->id)->orderByDesc('id')->first();
        if (! $row) return 'none';
        if (now()->gt(\Illuminate\Support\Carbon::parse($row->expires_at))) return 'expired';
        if ($row->attempts >= self::MAX_TRIES) return 'locked';
        if (! hash_equals($row->code_hash, self::hash($u, $code))) {
            DB::table('email_otps')->where('id', $row->id)->increment('attempts');
            return ($row->attempts + 1 >= self::MAX_TRIES) ? 'locked' : 'bad';
        }
        DB::table('email_otps')->where('user_id', $u->id)->delete();   // single use
        return 'ok';
    }

    public static function mask(string $email): string
    {
        [$n, $d] = array_pad(explode('@', $email, 2), 2, '');
        return mb_substr($n, 0, 2) . str_repeat('*', max(1, mb_strlen($n) - 2)) . '@' . $d;
    }
}
