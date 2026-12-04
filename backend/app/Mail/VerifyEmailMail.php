<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;

class VerifyEmailMail extends Mailable
{
    public function __construct(public User $user, public ?string $slug = null) {}

    public static function token(User $user, int $expires): string
    {
        return hash_hmac('sha256', $user->id . '|' . $user->email . '|' . $expires, config('app.key'));
    }

    public function build()
    {
        $expires = now()->addDay()->timestamp;
        $base = rtrim(config('app.frontend_url'), '/') . ($this->slug ? '/c/' . rawurlencode($this->slug) : '');
        $url = $base . '/verify-email?' . http_build_query(['id' => $this->user->id, 'expires' => $expires, 'token' => self::token($this->user, $expires)]);
        $t = \App\Support\MailSettings::template('verify', ['name' => $this->user->name, 'center' => $this->user->center?->name_ar ?: $this->user->center?->name]);
        return $this->from(config('mail.from.address'), $this->user->center?->name_ar ?: $this->user->center?->name ?: config('mail.from.name'))->subject($t['subject'])->view('emails.verify-email')->with(['intro' => $t['intro'], 'url' => $url, 'name' => $this->user->name]);
    }
}
