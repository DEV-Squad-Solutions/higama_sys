<?php

namespace App\Mail;

use App\Models\Booking;
use Illuminate\Mail\Mailable;

/** Sent after a booking is made: the booking only counts once the client presses the link. */
class BookingConfirmMail extends Mailable
{
    public function __construct(public Booking $booking, public string $token, public ?string $slug = null, public int $minutes = 60) {}

    public function build()
    {
        $base = rtrim(config('app.frontend_url'), '/') . ($this->slug ? '/c/' . rawurlencode($this->slug) : '');
        $url = $base . '/confirm-booking?' . http_build_query(['b' => $this->booking->id, 't' => $this->token]);
        $name = $this->booking->guest_name ?: ($this->booking->user?->name ?? '');
        $t = \App\Support\MailSettings::template('booking', ['name' => $name, 'ref' => $this->booking->booking_ref]);
        return $this->subject($t['subject'])->view('emails.booking-confirm')->with([
            'intro' => $t['intro'], 'url' => $url, 'name' => $name, 'ref' => $this->booking->booking_ref, 'minutes' => $this->minutes,
            'date' => substr((string) $this->booking->appointment_date, 0, 10), 'time' => substr((string) $this->booking->appointment_start, 0, 5),
        ]);
    }
}
