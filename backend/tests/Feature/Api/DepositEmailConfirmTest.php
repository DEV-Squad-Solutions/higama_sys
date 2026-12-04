<?php

namespace Tests\Feature\Api;

use App\Mail\BookingConfirmMail;
use App\Models\Booking;
use App\Services\KashierGateway;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;

/** Email confirmation + required deposit together: both must succeed, in any order, and only once. */
class DepositEmailConfirmTest extends ApiTestCase
{
    private string $token = '';

    protected function setUp(): void
    {
        parent::setUp();
        config(['payments.driver' => 'stub']);
        DB::table('platform_settings')->insert(['key' => 'mail', 'value' => json_encode(['host' => 'smtp.example.test', 'from_address' => 'no-reply@example.test', 'port' => 587]), 'created_at' => now(), 'updated_at' => now()]);
        Mail::fake();
        $this->openWeek();
        Sanctum::actingAs($this->admin());
        $this->putJson('/api/admin/payments', ['wallet_enabled' => true, 'merchant_id' => 'MID-T', 'api_key' => 'k-secret', 'secret_key' => 's-secret'])->assertOk();
        $this->postJson('/api/admin/payments/verify-keys')->assertOk();
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true, 'deposit_mode' => 'fixed', 'deposit_amount' => 50])->assertOk();
        $this->app['auth']->forgetGuards();
    }

    private function book(array $extra = [], string $slot = '10:00'): Booking
    {
        $s = \App\Models\TherapySession::first() ?: $this->therapy(['price' => 300]);
        $r = $this->postJson('/api/bookings/guest', $extra + [
            'guest_name' => 'Ali', 'guest_phone' => '01012345678', 'guest_email' => 'ali@example.test',
            'therapy_session_id' => $s->id, 'appointment_date' => now()->addDays(2)->toDateString(), 'appointment_start' => $slot,
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'male', 'blood_thinner' => false,
        ])->assertCreated();
        Mail::assertSent(BookingConfirmMail::class, function ($m) { $this->token = $m->token; return true; });
        return Booking::withoutGlobalScopes()->find($r->json('id'));
    }

    private function pay(Booking $b, string $status = 'SUCCESS', ?float $amount = null)
    {
        $data = ['merchantOrderId' => 'BK' . $b->id, 'status' => $status, 'amount' => $amount ?? 50, 'currency' => 'EGP', 'transactionId' => 'TX-' . $b->id, 'method' => 'wallet'];
        $data['signatureKeys'] = ['amount', 'currency', 'merchantOrderId', 'method', 'status', 'transactionId'];
        return $this->postJson('/api/payments/kashier/webhook', ['event' => 'pay', 'data' => $data], ['x-kashier-signature' => KashierGateway::signature($data, 'k-secret')]);
    }

    private function email(Booking $b)
    {
        return $this->postJson('/api/bookings/confirm-email', ['b' => $b->id, 't' => $this->token]);
    }

    public function test_email_alone_does_not_confirm_a_required_deposit_booking(): void
    {
        $b = $this->book();
        $this->assertSame('pending', $b->status);
        $this->email($b)->assertOk()->assertJsonPath('confirmed', false)->assertJsonPath('needs_payment', true);
        $this->assertSame('pending', $b->fresh()->status);
        $this->assertNotNull($b->fresh()->email_confirmed_at);
    }

    public function test_payment_alone_does_not_confirm_while_the_email_is_pending(): void
    {
        $b = $this->book();
        $this->pay($b)->assertOk();
        $b = $b->fresh();
        $this->assertSame('paid', $b->payment_status);
        $this->assertSame('pending', $b->status);
        $this->assertTrue($b->awaiting_email);
    }

    public function test_email_then_payment_and_payment_then_email_both_end_confirmed_once(): void
    {
        $a = $this->book([], '10:00');
        $this->email($a)->assertOk();
        $this->pay($a)->assertOk();
        $this->assertSame('confirmed', $a->fresh()->status);
        // repeats change nothing
        $this->pay($a)->assertOk()->assertJsonPath('duplicate', true);
        $this->email($a)->assertOk()->assertJsonPath('already', true);
        $this->assertSame('confirmed', $a->fresh()->status);

        $b = $this->book(['guest_phone' => '01099998888'], '12:00');
        $this->pay($b)->assertOk();
        $this->assertSame('pending', $b->fresh()->status);
        $this->email($b)->assertOk()->assertJsonPath('confirmed', true);
        $this->assertSame('confirmed', $b->fresh()->status);
        $this->pay($b)->assertOk()->assertJsonPath('duplicate', true);
        $this->assertSame(2, Booking::withoutGlobalScopes()->where('status', 'confirmed')->count());
    }

    public function test_payment_after_the_hold_expired_does_not_revive_the_slot_and_is_flagged_for_review(): void
    {
        $b = $this->book();
        $this->travel(31)->minutes();
        Booking::releaseExpiredPayments();
        $this->assertSame('cancelled', $b->fresh()->status);
        $this->pay($b)->assertOk()->assertJsonPath('late', true);
        $b = $b->fresh();
        $this->assertSame('cancelled', $b->status);              // slot not revived
        $this->assertSame('late_review', $b->payment_status);    // not silently "paid + cancelled"
        $this->assertSame('review', $b->refund_status);          // flagged; no refund rule chosen
        $this->assertNull($b->refund_amount);
        $this->pay($b)->assertOk()->assertJsonPath('duplicate', true);   // duplicate callback: same outcome
        $this->email($b)->assertStatus(410);                      // late email link cannot revive it either
        $this->assertSame('cancelled', $b->fresh()->status);
        // the slot is free for someone else
        $this->book(['guest_phone' => '01077776666']);
    }

    public function test_a_paid_booking_is_never_auto_cancelled_when_the_email_is_late(): void
    {
        $b = $this->book();
        $this->pay($b)->assertOk();
        $this->travel(61)->minutes();
        Booking::releaseExpiredPayments();
        $b = $b->fresh();
        $this->assertSame('pending', $b->status);                // stays for the owner, money not stranded
        $this->assertSame('paid', $b->payment_status);
        $this->email($b)->assertOk()->assertJsonPath('confirmed', true);
        $this->assertSame('confirmed', $b->fresh()->status);
    }

    public function test_a_failed_payment_cancels_and_a_later_success_is_flagged_not_revived(): void
    {
        $b = $this->book();
        $this->pay($b, 'FAILURE')->assertOk();
        $this->assertSame('cancelled', $b->fresh()->status);
        $this->pay($b)->assertOk()->assertJsonPath('late', true);
        $this->assertSame('cancelled', $b->fresh()->status);
        $this->assertSame('review', $b->fresh()->refund_status);
    }
}
