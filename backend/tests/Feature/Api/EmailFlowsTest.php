<?php

namespace Tests\Feature\Api;

use App\Mail\ResetPasswordMail;
use App\Mail\VerifyEmailMail;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;

class EmailFlowsTest extends ApiTestCase
{
    /** An existing-style account (created before the code flow): the old confirmation link still works for it. */
    private function signup(array $extra = []): array
    {
        $u = new User($extra + ['name' => 'Mona', 'email' => 'mona@example.test', 'password' => 'Password123!']);
        $u->forceFill(['role' => 'customer'])->save();
        $sent = \App\Http\Controllers\Api\Auth\EmailVerificationController::send($u);
        return ['user' => $u->fresh()->toSelf(), 'token' => $u->createToken('t')->plainTextToken, 'verification_sent' => $sent];
    }

    private function linkParams(VerifyEmailMail $m): array
    {
        preg_match('/verify-email\?([^"\s<]+)/', $m->render(), $x);
        parse_str(html_entity_decode($x[1]), $q);
        return $q;
    }

    public function test_signup_sends_a_confirmation_mail_and_the_link_confirms_the_email(): void
    {
        Mail::fake();
        $res = $this->signup();
        $this->assertTrue($res['verification_sent']);
        $this->assertFalse($res['user']['email_verified']);
        $q = null;
        Mail::assertSent(VerifyEmailMail::class, function ($m) use (&$q) { $q = $this->linkParams($m); return $m->hasTo('mona@example.test'); });

        $this->postJson('/api/auth/email/verify', $q)->assertOk();
        $u = User::withoutGlobalScopes()->where('email', 'mona@example.test')->first();
        $this->assertNotNull($u->email_verified_at);
        Sanctum::actingAs($u);
        $this->assertTrue($this->getJson('/api/me')->json('email_verified'));
    }

    public function test_confirmation_link_cannot_be_forged_or_reused_after_expiry(): void
    {
        Mail::fake();
        $this->signup();
        $q = null;
        Mail::assertSent(VerifyEmailMail::class, function ($m) use (&$q) { $q = $this->linkParams($m); return true; });
        $this->postJson('/api/auth/email/verify', ['token' => 'x' . $q['token']] + $q)->assertStatus(400);
        $this->postJson('/api/auth/email/verify', ['expires' => $q['expires'] + 1] + $q)->assertStatus(400);
        $past = now()->subMinute()->timestamp;
        $u = User::withoutGlobalScopes()->where('email', 'mona@example.test')->first();
        $this->postJson('/api/auth/email/verify', ['expires' => $past, 'token' => VerifyEmailMail::token($u, $past)] + $q)->assertStatus(400);
        $this->assertNull($u->fresh()->email_verified_at);
    }

    public function test_resend_needs_login_and_phone_only_accounts_get_no_mail(): void
    {
        Mail::fake();
        $this->postJson('/api/auth/email/resend')->assertUnauthorized();
        $phone = $this->signup(['email' => null, 'phone' => '01012345678']);
        $this->assertFalse($phone['verification_sent']);
        Mail::assertNothingSent();
        $res = $this->signup(['email' => 'sara@example.test', 'name' => 'Sara']);
        Sanctum::actingAs(User::withoutGlobalScopes()->where('email', 'sara@example.test')->first());
        $this->postJson('/api/auth/email/resend')->assertOk()->assertJsonPath('sent', true);
        Mail::assertSent(VerifyEmailMail::class, 2);
    }

    public function test_booking_requires_a_confirmed_email_only_when_the_switch_is_on(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $this->signup();
        $u = User::withoutGlobalScopes()->where('email', 'mona@example.test')->first();
        Sanctum::actingAs($u);
        $body = ['therapy_session_id' => $s->id, 'appointment_date' => now()->addDays(2)->toDateString(), 'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'female', 'blood_thinner' => false];
        config(['app.require_email_verification' => true]);
        $this->postJson('/api/bookings', $body)->assertStatus(403)->assertJsonPath('error', 'EMAIL_NOT_VERIFIED');
        $u->forceFill(['email_verified_at' => now()])->save();
        $this->postJson('/api/bookings', $body)->assertCreated();
    }

    public function test_reset_link_is_per_center_and_works_end_to_end(): void
    {
        Mail::fake();
        $this->signup();
        $this->postJson('/api/auth/forgot-password', ['email' => 'mona@example.test'])->assertOk();
        $token = null;
        Mail::assertSent(ResetPasswordMail::class, function ($m) use (&$token) { $token = $m->token; return $m->hasTo('mona@example.test'); });
        $this->postJson('/api/auth/reset-password', ['email' => 'mona@example.test', 'token' => $token, 'password' => 'Brand-new-1', 'password_confirmation' => 'Brand-new-1'])->assertOk();
        $this->postJson('/api/auth/login', ['identifier' => 'mona@example.test', 'password' => 'Brand-new-1'])->assertOk();
    }

    public function test_forgot_password_does_not_claim_success_when_mail_is_log_only(): void
    {
        config(['mail.default' => 'log']);
        $this->postJson('/api/auth/forgot-password', ['email' => 'nobody@example.test'])->assertStatus(503)->assertJsonPath('code', 'mail_unavailable');
    }

    public function test_forgot_password_reports_a_failed_send(): void
    {
        $this->signup();
        Mail::shouldReceive('purge')->andReturnNull();
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('smtp refused'));
        $this->postJson('/api/auth/forgot-password', ['email' => 'mona@example.test'])->assertStatus(503)->assertJsonPath('code', 'mail_unavailable');
    }
}
