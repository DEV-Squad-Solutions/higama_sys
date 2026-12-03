<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\Center;
use App\Models\CenterPaymentSetting;
use App\Models\User;
use App\Services\KashierGateway;
use Laravel\Sanctum\Sanctum;

class PaymentsTest extends ApiTestCase
{
    private function actAdmin(): User
    {
        $u = $this->admin();
        Sanctum::actingAs($u);
        return $u;
    }

    private function enableOnline(array $extra = []): void
    {
        $this->actAdmin();
        $this->putJson('/api/admin/payments', $extra + ['card_enabled' => true, 'wallet_enabled' => true, 'instapay_enabled' => true,
            'merchant_id' => 'MID-TEST-1', 'api_key' => 'pay-key-SECRET', 'secret_key' => 'sec-key-SECRET'])->assertOk();
        $this->app['auth']->forgetGuards();   // continue as an anonymous visitor
    }

    private function asAdminAgain(): void
    {
        Sanctum::actingAs(User::withoutGlobalScopes()->where('role', 'admin')->first());
    }

    private function body(int $sessionId, array $extra = []): array
    {
        return $extra + ['therapy_session_id' => $sessionId, 'appointment_date' => now()->addDays(2)->toDateString(), 'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'female', 'blood_thinner' => false];
    }

    protected function setUp(): void
    {
        parent::setUp();
        config(['payments.driver' => 'stub']);
    }

    public function test_keys_are_write_only_and_online_needs_keys(): void
    {
        $this->actAdmin();
        $this->getJson('/api/admin/payments')->assertOk()->assertJsonPath('pay_at_center', true)->assertJsonPath('card_enabled', false)->assertJsonPath('mode', 'test');
        $this->putJson('/api/admin/payments', ['card_enabled' => true])->assertStatus(422)->assertJsonPath('error', 'KEYS_REQUIRED');
        $this->enableOnline(['payout_note' => 'بنك مصر']);
        $this->asAdminAgain();
        $res = $this->getJson('/api/admin/payments')->assertOk();
        $this->assertTrue($res->json('api_key_saved'));
        $this->assertStringNotContainsString('SECRET', $res->getContent());
        $row = \DB::table('center_payment_settings')->first();
        $this->assertStringNotContainsString('SECRET', json_encode($row));   // encrypted at rest
        // blank key keeps the saved one
        $this->putJson('/api/admin/payments', ['api_key' => '', 'mode' => 'live'])->assertOk();
        $this->assertSame('pay-key-SECRET', CenterPaymentSetting::first()->api_key);
        $this->putJson('/api/admin/payments', ['pay_at_center' => false, 'card_enabled' => false, 'wallet_enabled' => false, 'instapay_enabled' => false])->assertStatus(422);
    }

    public function test_only_admins_reach_payment_settings(): void
    {
        $this->getJson('/api/admin/payments')->assertUnauthorized();
        Sanctum::actingAs($this->makeUser('customer'));
        $this->getJson('/api/admin/payments')->assertForbidden();
    }

    public function test_public_options_show_only_enabled_methods_and_no_keys(): void
    {
        $this->getJson('/api/payments/options')->assertOk()->assertExactJson(['pay_at_center' => true, 'online' => [], 'deposit' => null, 'currency' => 'EGP', 'refund_fee_percent' => 10]);
        $this->enableOnline(['wallet_enabled' => false]);
        $res = $this->getJson('/api/payments/options')->assertOk();
        $this->assertSame(['card', 'instapay'], $res->json('online'));
        $this->assertStringNotContainsString('MID', $res->getContent());
    }

    public function test_pay_at_center_booking_is_unchanged(): void
    {
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $res = $this->postJson('/api/bookings/guest', $this->body($s->id, ['guest_name' => 'Ali', 'guest_phone' => '01012345678']))->assertCreated();
        $this->assertSame('pending', $res->json('status'));
        $this->assertSame('unpaid', $res->json('payment_status'));
        $this->assertNull($res->json('payment_url'));
        $this->assertArrayNotHasKey('payment_session', $res->json());
    }

    public function test_online_booking_is_confirmed_only_by_a_signed_webhook(): void
    {
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $this->enableOnline();
        $res = $this->postJson('/api/bookings/guest', $this->body($s->id, ['guest_name' => 'Ali', 'guest_phone' => '01012345678', 'payment_method' => 'online', 'payment_channel' => 'wallet']))->assertCreated();
        $this->assertSame('pending', $res->json('status'));
        $this->assertSame('pending', $res->json('payment_status'));
        $this->assertStringContainsString('/pay/stub', $res->json('payment_url'));
        $b = Booking::withoutGlobalScopes()->find($res->json('id'));
        $this->assertEquals(300.0, (float) $b->payment_amount);

        $data = ['merchantOrderId' => 'BK' . $b->id, 'status' => 'SUCCESS', 'amount' => 300, 'currency' => 'EGP', 'transactionId' => 'TX-1', 'method' => 'wallet'];
        $data['signatureKeys'] = ['amount', 'currency', 'merchantOrderId', 'method', 'status', 'transactionId'];
        // forged / wrong key / tampered amount
        $this->postJson('/api/payments/kashier/webhook', ['event' => 'pay', 'data' => $data], ['x-kashier-signature' => 'nope'])->assertStatus(401);
        $bad = $data; $bad['amount'] = 1;
        $this->postJson('/api/payments/kashier/webhook', ['event' => 'pay', 'data' => $bad], ['x-kashier-signature' => KashierGateway::signature($data, 'pay-key-SECRET')])->assertStatus(401);
        $this->postJson('/api/payments/kashier/webhook', ['event' => 'pay', 'data' => $data], ['x-kashier-signature' => KashierGateway::signature($data, 'wrong-key')])->assertStatus(401);
        $this->assertSame('pending', $b->fresh()->status);
        // correct signature but a different amount than the price
        $cheap = $data; $cheap['amount'] = 1;
        $this->postJson('/api/payments/kashier/webhook', ['event' => 'pay', 'data' => $cheap], ['x-kashier-signature' => KashierGateway::signature($cheap, 'pay-key-SECRET')])->assertStatus(422);
        $this->assertSame('pending', $b->fresh()->status);
        // real one
        $sig = ['x-kashier-signature' => KashierGateway::signature($data, 'pay-key-SECRET')];
        $this->postJson('/api/payments/kashier/webhook', ['event' => 'pay', 'data' => $data], $sig)->assertOk();
        $this->postJson('/api/payments/kashier/webhook', ['event' => 'pay', 'data' => $data], $sig)->assertOk()->assertJsonPath('duplicate', true);
        $b->refresh();
        $this->assertSame('confirmed', $b->status);
        $this->assertSame('paid', $b->payment_status);
    }

    public function test_deposit_is_taken_by_wallet_and_confirmed_by_the_signed_webhook(): void
    {
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $this->enableOnline();
        $this->asAdminAgain();
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true, 'deposit_amount' => 50])->assertStatus(422);   // keys not verified yet
        $this->postJson('/api/admin/payments/verify-keys')->assertOk()->assertJsonPath('ok', true);
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true, 'deposit_amount' => 50])->assertOk()->assertJsonPath('deposit_active', true);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/payments/options')->assertOk()->assertJsonPath('deposit.amount', 50)->assertJsonPath('deposit.channel', 'wallet');
        // the client asks to pay at the center: the deposit still applies (cannot be skipped)
        $res = $this->postJson('/api/bookings/guest', $this->body($s->id, ['guest_name' => 'Ali', 'guest_phone' => '01012345678', 'payment_method' => 'center']))->assertCreated();
        $this->assertSame('pending', $res->json('status'));
        $this->assertSame('pending', $res->json('payment_status'));
        $this->assertNotNull($res->json('payment_url'));
        $b = Booking::withoutGlobalScopes()->find($res->json('id'));
        $this->assertEquals(50.0, (float) $b->payment_amount);
        $this->assertTrue((bool) $b->is_deposit);
        $this->assertSame('wallet', $b->payment_channel);
        $data = ['merchantOrderId' => 'BK' . $b->id, 'status' => 'SUCCESS', 'amount' => 50, 'currency' => 'EGP', 'transactionId' => 'TX-D', 'method' => 'wallet'];
        $data['signatureKeys'] = ['amount', 'currency', 'merchantOrderId', 'method', 'status', 'transactionId'];
        $this->postJson('/api/payments/kashier/webhook', ['event' => 'pay', 'data' => $data], ['x-kashier-signature' => 'forged'])->assertStatus(401);
        $this->assertSame('pending', $b->fresh()->status);
        $this->postJson('/api/payments/kashier/webhook', ['event' => 'pay', 'data' => $data], ['x-kashier-signature' => KashierGateway::signature($data, 'pay-key-SECRET')])->assertOk();
        $this->assertSame('confirmed', $b->fresh()->status);
    }

    public function test_deposit_needs_wallet_and_keys_and_is_skipped_for_staff_desk_bookings(): void
    {
        $this->actAdmin();
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true, 'deposit_amount' => 50])->assertStatus(422)->assertJsonPath('error', 'DEPOSIT_NEEDS_GATEWAY');
        $this->enableOnline();
        $this->asAdminAgain();
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true])->assertStatus(422);   // no amount
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true, 'deposit_amount' => 50])->assertStatus(422)->assertJsonPath('error', 'DEPOSIT_NEEDS_GATEWAY');   // not verified
        $this->postJson('/api/admin/payments/verify-keys')->assertOk()->assertJsonPath('settings.keys_verified', true);
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true, 'deposit_amount' => 50])->assertOk();
        // changing a key un-verifies it: the deposit stops being asked of clients until re-verified
        $this->putJson('/api/admin/payments', ['api_key' => 'another-key'])->assertOk()->assertJsonPath('keys_verified', false)->assertJsonPath('deposit_active', false)->assertJsonPath('deposit_turned_off', true);
        $this->postJson('/api/admin/payments/verify-keys')->assertOk();
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $r = $this->postJson('/api/bookings', $this->body($s->id, ['guest_phone' => '01099998888']) + ['guest_name' => 'Walk In'])->assertCreated();   // desk booking by the admin
        $this->assertSame('unpaid', $r->json('payment_status'));
        $this->assertFalse((bool) $r->json('is_deposit'));
    }

    public function test_real_gateway_key_check_rejects_wrong_keys_and_never_echoes_them(): void
    {
        config(['payments.driver' => 'http']);
        \Illuminate\Support\Facades\Http::fake(['*' => \Illuminate\Support\Facades\Http::sequence()->push(['message' => 'unauthorized'], 401)->push(['sessionUrl' => 'https://x'], 200)]);
        $this->enableOnline();
        $this->asAdminAgain();
        $res = $this->postJson('/api/admin/payments/verify-keys')->assertOk()->assertJsonPath('ok', false);
        $this->assertStringNotContainsString('SECRET', $res->getContent());
        $this->assertFalse(CenterPaymentSetting::first()->keysVerified());
        $this->postJson('/api/admin/payments/verify-keys')->assertOk()->assertJsonPath('ok', true)->assertJsonPath('checked', 'http');
        $this->assertTrue(CenterPaymentSetting::first()->keysVerified());
    }

    public function test_deposit_can_be_set_per_service(): void
    {
        $this->openWeek();
        $a = $this->therapy(['price' => 300, 'deposit_amount' => 80]);
        $b = $this->therapy(['price' => 400]);   // no deposit set on this service
        $this->enableOnline();
        $this->asAdminAgain();
        $this->postJson('/api/admin/payments/verify-keys')->assertOk();
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true, 'deposit_mode' => 'per_service'])->assertOk()->assertJsonPath('deposit_active', true);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/payments/options')->assertOk()->assertJsonPath('deposit.mode', 'per_service')->assertJsonPath('deposit.services.' . $a->id, 80);
        $r = $this->postJson('/api/bookings/guest', $this->body($a->id, ['guest_name' => 'Ali', 'guest_phone' => '01012345678']))->assertCreated();
        $this->assertEquals(80.0, (float) Booking::withoutGlobalScopes()->find($r->json('id'))->payment_amount);
        $r2 = $this->postJson('/api/bookings/guest', $this->body($b->id, ['guest_name' => 'Sara', 'guest_phone' => '01012345679', 'appointment_start' => '11:00']))->assertCreated();
        $this->assertSame('unpaid', $r2->json('payment_status'));   // this service has no deposit
        $this->asAdminAgain();
        $this->putJson('/api/admin/payments', ['deposit_mode' => 'fixed'])->assertStatus(422);   // fixed needs an amount
        $this->putJson('/api/admin/payments', ['deposit_mode' => 'fixed', 'deposit_amount' => 500])->assertOk();
        $this->app['auth']->forgetGuards();
        $r3 = $this->postJson('/api/bookings/guest', $this->body($a->id, ['guest_name' => 'Omar', 'guest_phone' => '01012345680', 'appointment_start' => '12:00']))->assertCreated();
        $this->assertEquals(300.0, (float) Booking::withoutGlobalScopes()->find($r3->json('id'))->payment_amount);   // capped at the price
    }

    public function test_failed_payment_frees_the_slot_and_unpaid_holds_expire(): void
    {
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $this->enableOnline();
        $mk = fn () => $this->postJson('/api/bookings/guest', $this->body($s->id, ['guest_name' => 'Ali', 'guest_phone' => '01012345678', 'payment_method' => 'online', 'payment_channel' => 'card']));
        $r = $mk()->assertCreated();
        $b = Booking::withoutGlobalScopes()->find($r->json('id'));
        $mk()->assertStatus(422);                                   // held while payment is pending
        $this->postJson("/api/payments/stub/{$b->id}/fail", ['s' => $b->payment_session])->assertOk();
        $this->assertSame('cancelled', $b->fresh()->status);
        $r2 = $mk()->assertCreated();                               // slot is free again
        Booking::withoutGlobalScopes()->whereKey($r2->json('id'))->update(['payment_expires_at' => now()->subMinute()]);
        $mk()->assertCreated();                                     // expired hold released
        $this->assertSame('expired', Booking::withoutGlobalScopes()->find($r2->json('id'))->payment_status);
    }

    public function test_stub_checkout_needs_the_session_token_and_only_in_stub_mode(): void
    {
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $this->enableOnline();
        $r = $this->postJson('/api/bookings/guest', $this->body($s->id, ['guest_name' => 'Ali', 'guest_phone' => '01012345678', 'payment_method' => 'online', 'payment_channel' => 'card']))->assertCreated();
        $id = $r->json('id');
        $this->postJson("/api/payments/stub/$id/pay", ['s' => 'guess'])->assertForbidden();
        config(['payments.driver' => 'http']);
        $tok = Booking::withoutGlobalScopes()->find($id)->payment_session;
        $this->postJson("/api/payments/stub/$id/pay", ['s' => $tok])->assertNotFound();
    }

    public function test_unavailable_channel_price_zero_and_online_only_are_refused(): void
    {
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $free = $this->therapy(['price' => 0, 'name' => 'Free']);
        $g = ['guest_name' => 'Ali', 'guest_phone' => '01012345678', 'payment_method' => 'online', 'payment_channel' => 'card'];
        $this->postJson('/api/bookings/guest', $this->body($s->id, $g))->assertStatus(422)->assertJsonPath('error', 'PAYMENT_METHOD_UNAVAILABLE');
        $this->enableOnline(['wallet_enabled' => false]);
        $this->postJson('/api/bookings/guest', $this->body($s->id, ['payment_channel' => 'wallet'] + $g))->assertStatus(422);
        $this->postJson('/api/bookings/guest', $this->body($free->id, $g))->assertStatus(422)->assertJsonPath('error', 'NO_PRICE');
        $this->asAdminAgain();
        $this->putJson('/api/admin/payments', ['pay_at_center' => false])->assertOk();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/bookings/guest', $this->body($s->id, ['payment_method' => 'center', 'guest_name' => 'Ali', 'guest_phone' => '01012345678']))->assertStatus(422)->assertJsonPath('error', 'ONLINE_ONLY');
    }

    public function test_checkout_returns_to_our_own_site_only(): void
    {
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $this->enableOnline();
        $front = rtrim(config('app.frontend_url'), '/');
        $g = ['guest_name' => 'Ali', 'guest_phone' => '01012345678', 'payment_method' => 'online', 'payment_channel' => 'card'];
        $ok = $this->postJson('/api/bookings/guest', $this->body($s->id, $g + ['return_base' => $front . '/c/x']))->assertCreated();
        $this->assertStringStartsWith($front . '/c/x/pay/stub', $ok->json('payment_url'));
        $evil = $this->postJson('/api/bookings/guest', $this->body($s->id, ['appointment_start' => '12:00', 'return_base' => 'https://evil.example'] + $g))->assertCreated();
        $this->assertStringStartsWith($front, $evil->json('payment_url'));
        $this->assertStringNotContainsString('evil', $evil->json('payment_url'));
    }

    public function test_cancelling_a_paid_booking_creates_a_refund_minus_the_center_fee(): void
    {
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $this->enableOnline();
        $r = $this->postJson('/api/bookings/guest', $this->body($s->id, ['guest_name' => 'Ali', 'guest_phone' => '01012345678', 'payment_method' => 'online', 'payment_channel' => 'card']))->assertCreated();
        $b = Booking::withoutGlobalScopes()->find($r->json('id'));
        $this->postJson("/api/payments/stub/{$b->id}/pay", ['s' => $b->payment_session])->assertOk();
        $this->asAdminAgain();
        $this->putJson('/api/admin/payments', ['refund_fee_percent' => 20])->assertOk()->assertJsonPath('refund_fee_percent', 20);
        $this->putJson('/api/admin/payments', ['refund_fee_percent' => 101])->assertStatus(422);
        $this->putJson("/api/bookings/{$b->id}", ['status' => 'cancelled'])->assertOk();
        $b->refresh();
        $this->assertSame('due', $b->refund_status);
        $this->assertEquals(240.0, (float) $b->refund_amount);          // 300 minus 20%
        $this->postJson("/api/admin/bookings/{$b->id}/refund-done")->assertOk();
        $this->assertSame('refunded', $b->fresh()->refund_status);
        $this->postJson("/api/admin/bookings/{$b->id}/refund-done")->assertStatus(422);
        // pay-at-center and unpaid cancellations never create a refund
        $c = $this->booking($this->makeUser('customer'), $s);
        $c->update(['status' => 'cancelled']);
        $this->assertSame('none', $c->fresh()->refund_status);
    }

    public function test_a_cancelled_slot_can_be_booked_by_someone_else_paid_or_not(): void
    {
        $this->openWeek();
        $s = $this->therapy(['price' => 300]);
        $this->enableOnline();
        $date = now()->addDays(2)->toDateString();
        $guest = fn (array $x = []) => $this->postJson('/api/bookings/guest', $this->body($s->id, $x + ['guest_name' => 'Ali', 'guest_phone' => '01012345678']));
        $free = fn () => collect($this->getJson('/api/slots?date=' . $date)->json('slots') ?? $this->getJson('/api/slots?date=' . $date)->json())
            ->contains(fn ($x) => ($x['start_time'] ?? null) === '10:00' && ($x['is_available'] ?? false));

        // 1) pay-at-center booking cancelled by the customer (guest token)
        $a = $guest()->assertCreated();
        $this->assertFalse($free());
        $this->deleteJson('/api/guest/bookings/' . $a->json('id'), [], ['X-Guest-Token' => $a->json('guest_token')])->assertOk();
        $this->assertTrue($free());
        // 2) someone else takes it; the admin cancels it
        $b = $guest(['guest_name' => 'Sara', 'guest_phone' => '01099999999'])->assertCreated();
        $this->assertFalse($free());
        $this->asAdminAgain();
        $this->putJson('/api/bookings/' . $b->json('id'), ['status' => 'cancelled'])->assertOk();
        $this->app['auth']->forgetGuards();
        $this->assertTrue($free());
        // 3) a PAID online booking is cancelled: the slot is free again, and the refund is recorded
        $c = $guest(['payment_method' => 'online', 'payment_channel' => 'card'])->assertCreated();
        $row = Booking::withoutGlobalScopes()->find($c->json('id'));
        $this->postJson("/api/payments/stub/{$row->id}/pay", ['s' => $row->payment_session])->assertOk();
        $this->assertFalse($free());
        $this->deleteJson('/api/guest/bookings/' . $row->id, [], ['X-Guest-Token' => $c->json('guest_token')])->assertOk();
        $this->assertTrue($free());
        $this->assertSame('due', $row->fresh()->refund_status);
        $d = $guest(['guest_name' => 'Omar', 'guest_phone' => '01088888888'])->assertCreated();   // someone else books it
        $this->assertSame('pending', $d->json('status'));
    }

    public function test_each_center_uses_its_own_keys(): void
    {
        $this->enableOnline();
        $other = Center::create(['slug' => 'other', 'name' => 'Other']);
        $this->assertFalse(CenterPaymentSetting::forCenter($other->id)->hasKeys());
        $this->assertNotSame(CenterPaymentSetting::forCenter($other->id)->id, CenterPaymentSetting::where('api_key', '!=', null)->first()->id);
    }

    public function test_the_stub_checkout_is_dead_in_production_even_if_the_driver_says_stub(): void
    {
        $this->openWeek();
        $u = $this->makeUser();
        $b = $this->booking($u, null, ['payment_session' => 'tok123', 'payment_status' => 'pending', 'payment_method' => 'online', 'payment_amount' => 100]);
        config(['payments.driver' => 'stub']);
        $this->assertTrue(KashierGateway::stubAllowed());
        app()->detectEnvironment(fn () => 'production');
        $this->assertFalse(KashierGateway::stubAllowed());
        config(['payments.stub_in_production' => true]);
        $this->assertTrue(KashierGateway::stubAllowed());   // staging opt-in only
        config(['payments.stub_in_production' => false]);
        $this->postJson("/api/payments/stub/{$b->id}/pay", ['s' => 'tok123'])->assertNotFound();
        $this->getJson("/api/payments/stub/{$b->id}?s=tok123")->assertNotFound();
        $this->assertNotSame('paid', $b->fresh()->payment_status);
    }

    public function test_mandatory_deposit_cannot_be_enabled_without_the_centers_own_verified_gateway(): void
    {
        $this->actingAs($this->admin(), 'sanctum');
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true, 'deposit_mode' => 'fixed', 'deposit_amount' => 100, 'wallet_enabled' => true])->assertStatus(422)->assertJsonPath('error', 'KEYS_REQUIRED');
        $this->putJson('/api/admin/payments', ['deposit_enabled' => true, 'deposit_mode' => 'fixed', 'deposit_amount' => 100])->assertStatus(422)->assertJsonPath('error', 'DEPOSIT_NEEDS_GATEWAY');
        $this->assertFalse((bool) \App\Models\CenterPaymentSetting::first()?->deposit_enabled);
    }
}
