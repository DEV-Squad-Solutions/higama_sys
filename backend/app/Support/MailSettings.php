<?php

namespace App\Support;

use Illuminate\Contracts\Mail\Mailable;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;

/**
 * One SMTP configuration for the whole platform, managed by the super admin.
 * The password is encrypted with the app key and is never returned by the API.
 * Env first: MAIL_MAILER=smtp + MAIL_HOST/PORT/USERNAME/PASSWORD/FROM_* in .env send mail with no clicking
 * (settings row empty). The screen is an override: a saved value wins, an empty one never blanks the .env value.
 * apply() runs per send and sets runtime config, so config:cache never freezes a screen change.
 */
class MailSettings
{
    private const KEY = 'mail';

    /** Ready Arabic templates: subject + opening line. {code} and {name} are replaced. */
    public const TEMPLATES = [
        'otp' => ['label' => 'كود تأكيد البريد', 'subject' => '{center}: كود تأكيد بريدك {code}', 'intro' => 'أهلاً بيك في {center}. استخدم الكود ده لتأكيد بريدك وتفعيل حسابك:'],
        'verify' => ['label' => 'رابط تأكيد البريد', 'subject' => '{center}: أكّد بريدك الإلكتروني', 'intro' => 'أهلاً بيك في {center}. اضغط على الزر لتأكيد بريدك الإلكتروني وتفعيل حسابك.'],
        'booking' => ['label' => 'استلام الحجز', 'subject' => '{center}: استلمنا حجزك رقم {ref}', 'intro' => 'استلمنا طلب حجزك في {center}. المركز بيراجع صورة التحويل وهيأكد حجزك. الرسالة دي للعلم بس.'],
        'confirmed' => ['label' => 'تأكيد الحجز من المركز', 'subject' => '{center}: اتأكد حجزك رقم {ref}', 'intro' => 'حجزك في {center} اتأكد. الرسالة دي للعلم بس.'],
        'reset' => ['label' => 'إعادة تعيين كلمة المرور', 'subject' => '{center}: إعادة تعيين كلمة المرور', 'intro' => 'وصلنا طلب لإعادة تعيين كلمة المرور لحسابك في {center}. اضغط على الزر لاختيار كلمة مرور جديدة.'],
    ];

    private static function stored(): array
    {
        try {
            if (! Schema::hasTable('platform_settings')) return [];
            $v = DB::table('platform_settings')->where('key', self::KEY)->value('value');
            $a = $v ? json_decode($v, true) : [];
            return is_array($a) ? $a : [];
        } catch (\Throwable) {
            return [];
        }
    }

    /** Settings screen holds a connection (host and sender). */
    public static function savedConfigured(): bool
    {
        $s = self::stored();
        return ! empty($s['host']) && ! empty($s['from_address']);
    }

    /** .env alone is a real SMTP connection: smtp driver, a non-local host and a sender address. Read through config(), never env(): under config:cache env() returns null outside config files. */
    public static function envConfigured(): bool
    {
        $host = (string) config('mail.mailers.smtp.host', '');
        $from = (string) config('mail.from.address', '');
        return config('mail.default') === 'smtp' && $host !== '' && ! in_array($host, ['127.0.0.1', 'localhost'], true) && $from !== '' && $from !== 'hello@example.com';
    }

    public static function configured(): bool
    {
        return self::savedConfigured() || self::envConfigured();
    }

    /** Where the connection in force comes from: the settings screen, .env, or nowhere. */
    public static function source(): string
    {
        return self::savedConfigured() ? 'settings' : (self::envConfigured() ? 'env' : 'none');
    }

    /** Safe view for the admin form: no password, only whether one is saved. */
    public static function view(): array
    {
        $s = self::stored();
        $tpl = [];
        foreach (self::TEMPLATES as $k => $d) {
            $tpl[$k] = ['label' => $d['label'], 'subject' => $s['templates'][$k]['subject'] ?? null, 'intro' => $s['templates'][$k]['intro'] ?? null, 'default_subject' => $d['subject'], 'default_intro' => $d['intro']];
        }
        $env = self::source() === 'env';
        return [
            'configured' => self::configured(), 'source' => self::source(),
            'host' => $s['host'] ?? ($env ? (string) config('mail.mailers.smtp.host') : ''), 'port' => (int) ($s['port'] ?? ($env ? config('mail.mailers.smtp.port') : 587)), 'encryption' => $s['encryption'] ?? (config('mail.mailers.smtp.scheme') === 'smtps' ? 'ssl' : 'tls'),
            'username' => $s['username'] ?? ($env ? (string) config('mail.mailers.smtp.username') : ''), 'has_password' => ! empty($s['password']) || ($env && filled(config('mail.mailers.smtp.password'))),
            'from_address' => $s['from_address'] ?? ($env ? (string) config('mail.from.address') : ''), 'from_name' => $s['from_name'] ?? ($env ? (string) config('mail.from.name') : ''),
            'templates' => $tpl,
        ];
    }

    public static function save(array $d): void
    {
        $s = self::stored();
        foreach (['host', 'port', 'encryption', 'username', 'from_address', 'from_name'] as $k) {
            if (array_key_exists($k, $d)) $s[$k] = $d[$k];
        }
        if (isset($d['password']) && $d['password'] !== '') $s['password'] = Crypt::encryptString($d['password']);
        if (! empty($d['clear_password'])) unset($s['password']);
        if (isset($d['templates']) && is_array($d['templates'])) {
            foreach (array_keys(self::TEMPLATES) as $k) {
                if (! isset($d['templates'][$k])) continue;
                $s['templates'][$k] = ['subject' => trim((string) ($d['templates'][$k]['subject'] ?? '')) ?: null, 'intro' => trim((string) ($d['templates'][$k]['intro'] ?? '')) ?: null];
            }
        }
        DB::table('platform_settings')->updateOrInsert(['key' => self::KEY], ['value' => json_encode($s, JSON_UNESCAPED_UNICODE), 'updated_at' => now(), 'created_at' => now()]);
    }

    public static function clearConnection(): void
    {
        $s = self::stored();
        foreach (['host', 'port', 'encryption', 'username', 'password', 'from_address', 'from_name'] as $k) unset($s[$k]);
        DB::table('platform_settings')->updateOrInsert(['key' => self::KEY], ['value' => json_encode($s, JSON_UNESCAPED_UNICODE), 'updated_at' => now(), 'created_at' => now()]);
    }

    public static function template(string $key, array $vars = []): array
    {
        $s = self::stored();
        $d = self::TEMPLATES[$key];
        $subject = $s['templates'][$key]['subject'] ?? null ?: $d['subject'];
        $intro = $s['templates'][$key]['intro'] ?? null ?: $d['intro'];
        $rep = [];
        foreach ($vars as $k => $v) $rep['{' . $k . '}'] = (string) $v;
        return ['subject' => strtr($subject, $rep), 'intro' => strtr($intro, $rep)];
    }

    /** Point the mailer at the saved SMTP settings. With nothing saved this is a no-op and .env stays in force; saved values win only when they hold a value. */
    public static function apply(): void
    {
        if (! self::savedConfigured()) return;
        $s = self::stored();
        $pw = null;
        if (! empty($s['password'])) {
            try { $pw = Crypt::decryptString($s['password']); } catch (\Throwable) { $pw = null; }
        }
        $set = [
            'mail.default' => 'smtp',
            'mail.mailers.smtp.host' => $s['host'],
            'mail.mailers.smtp.port' => (int) ($s['port'] ?? 587),
            'mail.mailers.smtp.scheme' => ($s['encryption'] ?? 'tls') === 'ssl' ? 'smtps' : 'smtp',
            'mail.mailers.smtp.url' => null,
            'mail.from.address' => $s['from_address'],
        ];
        if (! empty($s['username'])) $set['mail.mailers.smtp.username'] = $s['username'];
        if ($pw !== null && $pw !== '') $set['mail.mailers.smtp.password'] = $pw;
        if (! empty($s['from_name'])) $set['mail.from.name'] = $s['from_name'];
        config($set);
        try { Mail::purge('smtp'); } catch (\Throwable) { /* faked mailer in tests */ }
    }

    /** False when mail only goes to the log (no SMTP anywhere): nothing real is delivered, so callers must not claim a send. */
    public static function delivers(): bool
    {
        self::apply();
        $driver = config('mail.default');
        if ($driver === 'log') return false;
        if ($driver === 'smtp') {
            // Connect and authenticate without sending anything, so a dead host or a wrong password shows up here, not after we promised a mail.
            try {
                $t = Mail::mailer('smtp')->getSymfonyTransport();
                if (method_exists($t, 'start')) $t->start();
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Mail transport check failed: ' . $e->getMessage());
                return false;
            }
        }
        return true;
    }

    public static function send(string $to, Mailable $mailable): void
    {
        self::apply();
        Mail::to($to)->send($mailable);
    }
}
