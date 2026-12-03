<?php

namespace Tests\Feature\Api;

use App\Mail\BookingConfirmMail;
use App\Models\Booking;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class BookingEmailConfirmTest extends ApiTestCase
{
    private function setupMail(bool $on = true): void
    {
        if ($on) {
            DB::table('platform_settings')->insert(['key' => 'mail', 'value' => json_encode(['host' => 'smtp.example.test', 'from_address' => 'no-reply@example.test', 'port' => 587]), 'created_at' => now(), 'updated_at' => now()]);
        }
        Mail::fake();
    }

    private function payload($s, array $extra = []): array
    {
        return $extra + [
            'guest_name' => 'Mona', 'guest_phone' => '01001112222',
            'therapy_session_id' => $s->id, 'appointment_date' => now()->addDays(2)->toDateString(), 'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'male', 'blood_thinner' => false,
        ];
    }

    public function test_email_booking_waits_then_is_confirmed_by_the_link_only(): void
    {
        $this->setupMail();
        $this->openWeek();
        $s = $this->therapy();
        $res = $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_email' => 'mona@example.test']))->assertCreated();
        $res->assertJsonPath('awaiting_email', true)->assertJsonPath('confirm_email_sent', true);
        $this->assertArrayNotHasKey('confirm_token_hash', $res->json());
        $b = Booking::first();
        $this->assertSame('pending', $b->status);
        $token = null;
        Mail::assertSent(BookingConfirmMail::class, function ($m) use (&$token) { $token = $m->token; return $m->hasTo('mona@example.test'); });
        // wrong token / wrong id do nothing
        $this->postJson('/api/bookings/confirm-email', ['b' => $b->id, 't' => 'nope'])->assertNotFound();
        $this->assertSame('pending', $b->fresh()->status);
        $this->postJson('/api/bookings/confirm-email', ['b' => $b->id, 't' => $token])->assertOk();
        $b = $b->fresh();
        $this->assertSame('confirmed', $b->status);
        $this->assertNotNull($b->email_confirmed_at);
        $this->assertFalse($b->awaiting_email);
        $this->postJson('/api/bookings/confirm-email', ['b' => $b->id, 't' => $token])->assertOk()->assertJsonPath('already', true);
    }

    public function test_unconfirmed_booking_expires_frees_the_slot_and_cannot_be_confirmed_late(): void
    {
        $this->setupMail();
        $this->openWeek();
        $s = $this->therapy();
        $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_email' => 'mona@example.test']))->assertCreated();
        $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_name' => 'Sara', 'guest_phone' => '01001112223', 'guest_email' => 's@example.test']))->assertStatus(422);
        $token = null;
        Mail::assertSent(BookingConfirmMail::class, function ($m) use (&$token) { $token = $m->token; return true; });
        $b = Booking::first();
        $this->travel(61)->minutes();
        $this->postJson('/api/bookings/confirm-email', ['b' => $b->id, 't' => $token])->assertStatus(410);
        $this->assertSame('cancelled', $b->fresh()->status);
        $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_name' => 'Sara', 'guest_phone' => '01001112223', 'guest_email' => 's@example.test']))->assertCreated();
    }

    public function test_no_email_or_no_mail_setup_keeps_the_old_flow_with_no_expiry(): void
    {
        $this->setupMail();
        $this->openWeek();
        $s = $this->therapy();
        // phone-only guest: no email to confirm
        $r = $this->postJson('/api/bookings/guest', $this->payload($s))->assertCreated();
        $r->assertJsonPath('awaiting_email', false);
        $this->assertNull(Booking::first()->confirm_expires_at);
        Mail::assertNothingSent();
    }

    public function test_mail_not_configured_never_holds_a_booking(): void
    {
        $this->setupMail(false);
        $this->openWeek();
        $s = $this->therapy();
        $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_email' => 'mona@example.test']))->assertCreated()->assertJsonPath('awaiting_email', false);
        Mail::assertNothingSent();
    }
}
