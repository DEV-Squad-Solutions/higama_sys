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
        return $this->subject('كود تأكيد بريدك: ' . $this->code)->view('emails.otp')
            ->with(['name' => $this->user->name, 'code' => $this->code, 'minutes' => $this->minutes, 'center' => $center?->name_ar ?: $center?->name]);
    }
}
