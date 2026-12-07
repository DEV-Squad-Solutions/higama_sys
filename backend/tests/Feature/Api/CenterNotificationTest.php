<?php

namespace Tests\Feature\Api;

use App\Mail\CenterActivityMail;
use App\Models\Center;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;

/** New bookings and consultations are copied to the centre's own inbox (centres.email). */
class CenterNotificationTest extends ApiTestCase
{
    private function centreWithInbox(string $email = 'desk@example.test'): Center
    {
        $center = Center::default();
        $center->forceFill(['email' => $email])->save();
        return $center;
    }

    public function test_a_new_guest_booking_is_emailed_to_the_centre_inbox(): void
    {
        Mail::fake();
        $this->centreWithInbox();
        $this->openWeek();
        $s = $this->therapy();

        $this->postJson('/api/bookings/guest', [
            'therapy_session_id' => $s->id,
            'appointment_date' => now()->addDays(2)->toDateString(),
            'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'],
            'gender' => 'male', 'blood_thinner' => false,
            'guest_name' => 'منى', 'guest_phone' => '01001112222',
        ])->assertCreated();

        Mail::assertSent(CenterActivityMail::class, fn ($m) => $m->title === 'حجز جديد'
            && $m->hasTo('desk@example.test')
            && ($m->rows['العميل'] ?? null) === 'منى');
    }

    public function test_a_new_consultation_is_emailed_to_the_centre_inbox(): void
    {
        Mail::fake();
        $this->centreWithInbox('owner@gmail.com');
        $u = $this->makeUser('customer');
        Sanctum::actingAs($u);

        $this->postJson('/api/consultations', ['type' => 'voice', 'name' => $u->name, 'message' => 'محتاج استشارة'])->assertOk();

        Mail::assertSent(CenterActivityMail::class, fn ($m) => $m->title === 'استشارة جديدة'
            && $m->hasTo('owner@gmail.com')
            && str_contains($m->rows['الرسالة'] ?? '', 'محتاج استشارة'));
    }

    public function test_nothing_is_emailed_when_the_centre_has_no_inbox(): void
    {
        Mail::fake();
        $this->openWeek();
        $s = $this->therapy();

        $this->postJson('/api/bookings/guest', [
            'therapy_session_id' => $s->id,
            'appointment_date' => now()->addDays(3)->toDateString(),
            'appointment_start' => '11:00',
            'conditions' => ['none'], 'goals' => ['relax'],
            'gender' => 'male', 'blood_thinner' => false,
            'guest_name' => 'Ali', 'guest_phone' => '01001113333',
        ])->assertCreated();

        Mail::assertNotSent(CenterActivityMail::class);
    }
}
