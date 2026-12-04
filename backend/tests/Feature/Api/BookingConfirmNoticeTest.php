<?php

namespace Tests\Feature\Api;

use App\Mail\BookingConfirmMail;
use App\Models\Booking;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;

/** «أكّد حجزك» from inside the app, the resend button, and the reminder before the hold runs out. */
class BookingConfirmNoticeTest extends ApiTestCase
{
    private function setupMail(): void
    {
        DB::table('platform_settings')->insert(['key' => 'mail', 'value' => json_encode(['host' => 'smtp.example.test', 'from_address' => 'no-reply@example.test', 'port' => 587]), 'created_at' => now(), 'updated_at' => now()]);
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

    /** A signed-in client's booking: no guest fields (the API refuses them when the client is known). */
    private function mine($s, array $extra = []): array
    {
        $p = $this->payload($s, $extra);
        unset($p['guest_name'], $p['guest_phone']);
        return $p;
    }

    public function test_a_signed_in_client_confirms_from_the_app_without_the_email_link(): void
    {
        $this->setupMail();
        $this->openWeek();
        $u = $this->makeUser();
        Sanctum::actingAs($u);
        $s = $this->therapy();
        $this->postJson('/api/bookings', $this->mine($s))->assertCreated()->assertJsonPath('awaiting_email', true);
        $b = Booking::first();
        Mail::assertSent(BookingConfirmMail::class);

        // another client cannot touch it
        Sanctum::actingAs($this->makeUser());
        $this->postJson("/api/my-bookings/{$b->id}/confirm")->assertNotFound();

        Sanctum::actingAs($u);
        $this->postJson("/api/my-bookings/{$b->id}/confirm")->assertOk()->assertJsonPath('confirmed', true);
        $b = $b->fresh();
        $this->assertSame('confirmed', $b->status);
        $this->assertNotNull($b->email_confirmed_at);
        $this->assertNull($b->confirm_expires_at);
        $this->assertFalse($b->awaiting_email);
        // pressing it twice is harmless
        $this->postJson("/api/my-bookings/{$b->id}/confirm")->assertOk()->assertJsonPath('already', true);
    }

    public function test_the_browser_that_booked_can_confirm_with_its_guest_token_only(): void
    {
        $this->setupMail();
        $this->openWeek();
        $s = $this->therapy();
        $r = $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_email' => 'mona@example.test']))->assertCreated();
        $token = $r->json('guest_token');
        $b = Booking::first();
        $this->postJson("/api/guest/bookings/{$b->id}/confirm")->assertStatus(401);
        $this->postJson("/api/guest/bookings/{$b->id}/confirm", [], ['X-Guest-Token' => 'x' . str_repeat('y', 40)])->assertNotFound();
        $this->postJson("/api/guest/bookings/{$b->id}/confirm", [], ['X-Guest-Token' => $token])->assertOk()->assertJsonPath('confirmed', true);
        $this->assertSame('confirmed', $b->fresh()->status);
    }

    public function test_resend_sends_a_fresh_link_and_restarts_the_hold(): void
    {
        $this->setupMail();
        $this->openWeek();
        $u = $this->makeUser();
        Sanctum::actingAs($u);
        $s = $this->therapy();
        $this->postJson('/api/bookings', $this->mine($s))->assertCreated();
        $b = Booking::first();
        $this->travel(20)->minutes();
        $before = $b->fresh()->confirm_expires_at;
        $r = $this->postJson("/api/my-bookings/{$b->id}/resend-confirmation")->assertOk();
        $r->assertJsonPath('ok', true);
        $this->assertStringContainsString('@example.test', (string) $r->json('sent_to'));
        $this->assertNotSame('', (string) $r->json('sent_to'));
        $this->assertTrue($b->fresh()->confirm_expires_at->gt($before));
        Mail::assertSent(BookingConfirmMail::class, 2);
        // and the new link works
        $token = null;
        Mail::assertSent(BookingConfirmMail::class, function ($m) use (&$token) { $token = $m->token; return true; });
        $this->postJson('/api/bookings/confirm-email', ['b' => $b->id, 't' => $token])->assertOk();
        $this->assertSame('confirmed', $b->fresh()->status);
    }

    public function test_resend_is_refused_when_nothing_awaits_confirmation(): void
    {
        $this->setupMail();
        $this->openWeek();
        $u = $this->makeUser();
        Sanctum::actingAs($u);
        $b = $this->booking($u);            // no email hold on this one
        $this->postJson("/api/my-bookings/{$b->id}/resend-confirmation")->assertStatus(422)->assertJsonPath('error', 'NOT_AWAITING');
    }

    public function test_a_reminder_goes_out_once_shortly_before_the_hold_expires(): void
    {
        $this->setupMail();
        $this->openWeek();
        $u = $this->makeUser();
        Sanctum::actingAs($u);
        $s = $this->therapy();
        $this->postJson('/api/bookings', $this->mine($s))->assertCreated();
        $b = Booking::first();
        // well before the window: nothing
        Booking::sendDueConfirmReminders();
        $this->assertNull($b->fresh()->confirm_reminded_at);
        // inside the last 15 minutes: reminded once
        $this->travel(50)->minutes();
        Booking::sendDueConfirmReminders();
        $this->assertNotNull($b->fresh()->confirm_reminded_at);
        $this->travel(2)->minutes();
        Booking::sendDueConfirmReminders();
        $this->assertNotNull($b->fresh()->confirm_reminded_at);
        $this->assertSame('pending', $b->fresh()->status);
    }
}
