<?php

namespace Tests\Feature\Api;

use App\Mail\BookingNoticeMail;
use App\Models\Booking;
use Illuminate\Support\Facades\Mail;

/** Booking emails: registered users only, notification only, centre name in subject and From. */
class BookingNoticeMailTest extends ApiTestCase
{
    public function test_guest_gets_no_email_and_registered_user_gets_received_then_confirmed(): void
    {
        Mail::fake();
        $s = $this->therapy();
        $body = ['therapy_session_id' => $s->id, 'appointment_date' => now()->addDays(2)->toDateString(), 'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'male', 'blood_thinner' => false, 'guest_name' => 'Mona', 'guest_phone' => '01001112222'];
        $this->postJson('/api/bookings/guest', $body)->assertCreated();
        Mail::assertNothingSent();
        Mail::assertNothingQueued();

        $user = $this->makeUser('customer');
        $this->assertNotNull($user->email);
        $b2 = $this->booking($user, $s);
        Mail::assertSent(BookingNoticeMail::class, fn ($m) => $m->kind === 'booking' && $m->hasTo($user->email));
        $b2->update(['status' => 'confirmed']);
        Mail::assertSent(BookingNoticeMail::class, fn ($m) => $m->kind === 'confirmed' && $m->hasTo($user->email));
    }

    public function test_template_puts_the_centre_name_in_subject_and_intro(): void
    {
        $t = \App\Support\MailSettings::template('booking', ['center' => 'الشراوي', 'ref' => 'CS-X']);
        $this->assertStringContainsString('الشراوي', $t['subject']);
        $this->assertStringContainsString('CS-X', $t['subject']);
        $this->assertStringContainsString('الشراوي', $t['intro']);
    }
}
