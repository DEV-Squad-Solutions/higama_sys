<?php

namespace App\Mail;

use App\Models\Booking;
use App\Models\Center;
use Illuminate\Mail\Mailable;

/** Sent after a booking is made: the booking only counts once the client presses the link. Carries the full booking details. */
class BookingConfirmMail extends Mailable
{
    public function __construct(public Booking $booking, public string $token, public ?string $slug = null, public int $minutes = 60) {}

    public function build()
    {
        $b = $this->booking;
        $base = rtrim(config('app.frontend_url'), '/') . ($this->slug ? '/c/' . rawurlencode($this->slug) : '');
        $url = $base . '/confirm-booking?' . http_build_query(['b' => $b->id, 't' => $this->token]);
        $name = $b->guest_name ?: ($b->user?->name ?? '');
        $t = \App\Support\MailSettings::template('booking', ['name' => $name, 'ref' => $b->booking_ref]);

        $center = Center::withoutGlobalScopes()->find($b->center_id);
        $session = $b->therapySession;
        $specialist = $b->specialist;
        $total = (float) ($session?->price ?? 0);
        $amount = (float) ($b->payment_amount ?? 0);
        $deposit = $b->is_deposit ? $amount : 0.0;
        $paid = $b->payment_status === 'paid' ? $amount : 0.0;
        $remaining = max(0, $total - $paid);

        return $this->subject($t['subject'])->view('emails.booking-confirm')->with([
            'intro' => $t['intro'], 'url' => $url, 'name' => $name, 'ref' => $b->booking_ref, 'minutes' => $this->minutes,
            'date' => substr((string) $b->appointment_date, 0, 10), 'time' => substr((string) $b->appointment_start, 0, 5),
            'dateHuman' => \Illuminate\Support\Carbon::parse(substr((string) $b->appointment_date, 0, 10))->locale('ar')->translatedFormat('l j F Y'),
            'center' => $center?->name_ar ?: $center?->name,
            'centerPhone' => $center?->phone,
            'service' => $session?->name_ar ?: $session?->name,
            'specialist' => $specialist?->name,
            'total' => $total, 'deposit' => $deposit, 'paid' => $paid, 'remaining' => $remaining,
            'payAtCenter' => $b->payment_method !== 'online',
            'currency' => 'ج.م',
        ]);
    }
}
