<?php

namespace App\Mail;

use App\Models\Booking;
use Illuminate\Mail\Mailable;

/** Notification only, for a registered user with an account email. No links, nothing here changes state. */
class BookingNoticeMail extends Mailable
{
    /** @param 'booking'|'confirmed' $kind */
    public function __construct(public Booking $booking, public string $kind = 'booking') {}

    public function build()
    {
        $b = $this->booking->loadMissing('therapySession');
        $c = \App\Models\Center::withoutGlobalScopes()->whereKey($b->center_id)->first();
        $name = $c?->name_ar ?: $c?->name ?: config('mail.from.name');
        $t = \App\Support\MailSettings::template($this->kind, ['center' => $name, 'ref' => $b->booking_ref]);
        return $this->from(config('mail.from.address'), $name)->subject($t['subject'])->view('emails.booking-notice')
            ->with(['intro' => $t['intro'], 'center' => $name, 'ref' => $b->booking_ref, 'service' => $b->therapySession?->name_ar ?: $b->therapySession?->name,
                'date' => optional($b->appointment_date)->format('Y-m-d'), 'time' => $b->appointment_start]);
    }
}
