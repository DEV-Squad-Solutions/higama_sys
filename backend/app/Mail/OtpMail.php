<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;

class OtpMail extends Mailable
{
    public function __construct(public User $user, public string $code, public int $minutes = 10) {}

    public function build()
    {
        $center = $this->user->center;
        $t = \App\Support\MailSettings::template('otp', ['code' => $this->code, 'name' => $this->user->name, 'center' => $center?->name_ar ?: $center?->name]);
        return $this->from(config('mail.from.address'), $center?->name_ar ?: $center?->name ?: config('mail.from.name'))->subject($t['subject'])->view('emails.otp')
            ->with(['intro' => $t['intro'], 'name' => $this->user->name, 'code' => $this->code, 'minutes' => $this->minutes, 'center' => $center?->name_ar ?: $center?->name]);
    }
}
