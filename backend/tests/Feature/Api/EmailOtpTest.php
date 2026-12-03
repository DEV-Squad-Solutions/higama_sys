<?php

namespace Tests\Feature\Api;

use App\Mail\OtpMail;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class EmailOtpTest extends ApiTestCase
{
    private function reg(string $email = 'nour@example.test', array $h = []): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/auth/register', ['name' => 'Nour', 'email' => $email, 'password' => 'Password123!', 'password_confirmation' => 'Password123!'], $h);
    }

    private function center(string $name): \App\Models\Center
    {
        return \App\Models\Center::create(['name' => $name, 'slug' => \App\Models\Center::makeSlug($name)]);
    }

    private function adminOf(\App\Models\Center $c, array $extra = []): User
    {
        return $this->makeUser('admin', $extra + ['center_id' => $c->id]);
    }

    private function code(): string
    {
        return Mail::sent(OtpMail::class)->last()->code;
    }

    private function wrong(string $real): string
    {
        return $real === '000000' ? '111111' : '000000';
    }

    public function test_register_gives_no_token_and_mails_a_code(): void
    {
        Mail::fake();
        $this->reg()->assertStatus(201)->assertJsonPath('needs_verification', true)->assertJsonPath('code_sent', true)
            ->assertJsonMissingPath('token')->assertJsonPath('expires_in', 600);
        Mail::assertSent(OtpMail::class, fn ($m) => $m->hasTo('nour@example.test'));
        $this->assertMatchesRegularExpression('/^\d{6}$/', $this->code());
    }

    public function test_dev_code_only_when_the_mailer_is_log(): void
    {
        config(['mail.default' => 'log']);
        $this->reg()->assertStatus(201)->assertJsonStructure(['dev_code']);

        config(['mail.default' => 'smtp']);
        Mail::fake();
        $this->reg('mona@example.test')->assertStatus(201)->assertJsonMissing(['dev_code']);
    }

    public function test_email_is_required_and_code_is_stored_hashed(): void
    {
        Mail::fake();
        $this->postJson('/api/auth/register', ['name' => 'N', 'phone' => '01012345678', 'password' => 'Password123!', 'password_confirmation' => 'Password123!'])->assertStatus(422)->assertJsonValidationErrors('email');
        $this->reg()->assertStatus(201);
        $row = DB::table('email_otps')->first();
        $this->assertNotSame($this->code(), $row->code_hash);
        $this->assertSame(64, strlen($row->code_hash));
    }

    public function test_login_is_blocked_until_confirmed_then_confirm_returns_a_token(): void
    {
        Mail::fake();
        $this->reg()->assertStatus(201);
        $this->postJson('/api/auth/login', ['identifier' => 'nour@example.test', 'password' => 'Password123!'])
            ->assertStatus(403)->assertJsonPath('error', 'EMAIL_NOT_VERIFIED')->assertJsonMissingPath('token');
        $r = $this->postJson('/api/auth/email/otp/confirm', ['email' => 'nour@example.test', 'code' => $this->code()])->assertOk();
        $this->assertNotEmpty($r->json('token'));
        $this->assertSame('customer', $r->json('user.role'));
        $this->postJson('/api/auth/login', ['identifier' => 'nour@example.test', 'password' => 'Password123!'])->assertOk()->assertJsonStructure(['token']);
    }

    public function test_wrong_codes_lock_after_five_even_for_the_right_code(): void
    {
        Mail::fake();
        $this->reg()->assertStatus(201);
        $real = $this->code();
        for ($i = 0; $i < 4; $i++) {
            $this->postJson('/api/auth/email/otp/confirm', ['email' => 'nour@example.test', 'code' => $this->wrong($real)])->assertStatus(422);
        }
        $this->postJson('/api/auth/email/otp/confirm', ['email' => 'nour@example.test', 'code' => $this->wrong($real)])->assertStatus(429);
        $this->postJson('/api/auth/email/otp/confirm', ['email' => 'nour@example.test', 'code' => $real])->assertStatus(429);
        $this->assertNull(User::withoutGlobalScopes()->where('email', 'nour@example.test')->first()->email_verified_at);
    }

    public function test_code_expires_after_ten_minutes(): void
    {
        Mail::fake();
        $this->reg()->assertStatus(201);
        $real = $this->code();
        $this->travel(11)->minutes();
        $this->postJson('/api/auth/email/otp/confirm', ['email' => 'nour@example.test', 'code' => $real])->assertStatus(422);
    }

    public function test_resend_has_a_cooldown_then_works_and_old_code_stops_working(): void
    {
        Mail::fake();
        $this->withoutMiddleware(\App\Http\Middleware\SlidingThrottle::class);
        $this->reg()->assertStatus(201);
        $old = $this->code();
        $this->postJson('/api/auth/email/otp/send', ['email' => 'nour@example.test'])->assertStatus(429);
        $this->travel(61)->seconds();
        $this->postJson('/api/auth/email/otp/send', ['email' => 'nour@example.test'])->assertOk();
        Mail::assertSent(OtpMail::class, 2);
        $new = $this->code();
        if ($new !== $old) {
            $this->postJson('/api/auth/email/otp/confirm', ['email' => 'nour@example.test', 'code' => $old])->assertStatus(422);
        }
        $this->postJson('/api/auth/email/otp/confirm', ['email' => 'nour@example.test', 'code' => $new])->assertOk();
    }

    public function test_arabic_digits_are_accepted(): void
    {
        Mail::fake();
        $this->reg()->assertStatus(201);
        $ar = strtr($this->code(), ['0' => '٠', '1' => '١', '2' => '٢', '3' => '٣', '4' => '٤', '5' => '٥', '6' => '٦', '7' => '٧', '8' => '٨', '9' => '٩']);
        $this->postJson('/api/auth/email/otp/confirm', ['email' => 'nour@example.test', 'code' => $ar])->assertOk();
    }

    public function test_send_does_not_reveal_whether_an_email_exists(): void
    {
        Mail::fake();
        $this->postJson('/api/auth/email/otp/send', ['email' => 'nobody@example.test'])->assertOk()->assertJsonMissingPath('code_sent');
        Mail::assertNothingSent();
    }

    public function test_scope_is_per_center(): void
    {
        Mail::fake();
        $a = $this->center('A');
        $b = $this->center('B');
        $this->reg('same@x.test', ['X-Center' => $a->slug])->assertStatus(201);
        $codeA = $this->code();
        // the same email in center B is a different account; A's code does nothing there
        $this->postJson('/api/auth/email/otp/confirm', ['email' => 'same@x.test', 'code' => $codeA], ['X-Center' => $b->slug])->assertStatus(422);
        $this->reg('same@x.test', ['X-Center' => $b->slug])->assertStatus(201);
        $this->postJson('/api/auth/email/otp/confirm', ['email' => 'same@x.test', 'code' => $codeA], ['X-Center' => $a->slug])->assertOk()->assertJsonPath('user.center_id', $a->id);
    }

    public function test_existing_and_staff_accounts_are_not_blocked(): void
    {
        $a = $this->center('A');
        $this->adminOf($a, ['email' => 'boss@x.test']);
        $this->postJson('/api/auth/login', ['identifier' => 'boss@x.test', 'password' => 'Password123!'], ['X-Center' => $a->slug])->assertOk();
        $old = new User(['name' => 'Old', 'email' => 'old@x.test', 'password' => 'Password123!']);
        $old->forceFill(['role' => 'customer', 'center_id' => $a->id])->save();
        $this->postJson('/api/auth/login', ['identifier' => 'old@x.test', 'password' => 'Password123!'], ['X-Center' => $a->slug])->assertOk();
    }
}
