<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

class ResetPasswordMail extends Mailable
{
    public function __construct(public $token, public $email, public ?string $slug = null) {}

    public function build()
    {
        $base = rtrim(config('app.frontend_url'), '/') . ($this->slug ? '/c/' . rawurlencode($this->slug) : '');
        $url = $base . '/reset-password?' . http_build_query(['token' => $this->token, 'email' => $this->email]);
        $t = \App\Support\MailSettings::template('reset');
        return $this->subject($t['subject'])->view('emails.reset-password')->with(['intro' => $t['intro'], 'url' => $url]);
    }
}
