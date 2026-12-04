<?php

namespace App\Console\Commands;

use App\Support\MailSettings;
use Illuminate\Console\Command;
use Illuminate\Mail\Mailable;

/** php artisan mail:check you@example.com -> says where the mail config comes from (.env or the platform screen) and sends one real test message. Never prints the password. */
class MailCheck extends Command
{
    protected $signature = 'mail:check {to}';
    protected $description = 'Show the active mail source and send a test message';

    public function handle(): int
    {
        MailSettings::apply();
        $this->line('source: ' . MailSettings::source());
        $this->line('mailer: ' . config('mail.default'));
        $this->line('host: ' . config('mail.mailers.smtp.host') . ':' . config('mail.mailers.smtp.port') . ' scheme=' . (config('mail.mailers.smtp.scheme') ?? 'auto'));
        $this->line('from: ' . config('mail.from.address') . ' | username: ' . (config('mail.mailers.smtp.username') ?: '(none)') . ' | password set: ' . (config('mail.mailers.smtp.password') ? 'yes' : 'no'));
        try {
            MailSettings::send($this->argument('to'), new class extends Mailable {
                public function build() { return $this->subject('Mail check ' . now()->toDateTimeString())->html('<p>Test message from <code>php artisan mail:check</code>.</p>'); }
            });
        } catch (\Throwable $e) {
            $this->error('SEND FAILED: ' . $e->getMessage());
            return 1;
        }
        $this->info('SENT to ' . $this->argument('to'));
        return 0;
    }
}
