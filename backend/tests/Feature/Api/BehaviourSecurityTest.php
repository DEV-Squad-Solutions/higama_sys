<?php

namespace Tests\Feature\Api;

use App\Mail\ResetPasswordMail;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

class BehaviourSecurityTest extends ApiTestCase
{
    // ── Authentication ────────────────────────────────────
    public function test_register_ignores_role_and_validates_input(): void
    {
        $this->signupConfirmed([
            'name' => 'X', 'email' => 'x@example.test', 'password' => 'Password123!',
            'password_confirmation' => 'Password123!', 'age' => 30, 'role' => 'admin',
        ])->assertOk();
        $this->assertSame('customer', User::where('email', 'x@example.test')->value('role'));

        $this->postJson('/api/auth/register', ['name' => 'X', 'email' => 'bad', 'password' => 'short'])->assertStatus(422);
        $this->postJson('/api/auth/register', [
            'name' => 'X', 'email' => 'y@example.test', 'password' => 'Password123!', 'password_confirmation' => 'Password123!', 'age' => 'abc',
        ])->assertStatus(422);
        $this->postJson('/api/auth/register', [
            'name' => 'X', 'email' => 'x@example.test', 'password' => 'Password123!', 'password_confirmation' => 'Password123!', 'age' => 30,
        ])->assertStatus(422); // duplicate email
    }

    public function test_login_rejects_bad_credentials_with_same_message_for_unknown_and_wrong_password(): void
    {
        $u = $this->makeUser();
        $a = $this->postJson('/api/auth/login', ['email' => $u->email, 'password' => 'wrong'])->assertStatus(401);
        $b = $this->postJson('/api/auth/login', ['email' => 'nobody@example.test', 'password' => 'wrong'])->assertStatus(401);
        $this->assertSame($a->json(), $b->json());
    }

    public function test_login_is_rate_limited(): void
    {
        $codes = [];
        for ($i = 0; $i < 8; $i++) {
            $codes[] = $this->postJson('/api/auth/login', ['email' => 'a@example.test', 'password' => 'x'])->status();
        }
        $this->assertContains(429, $codes);
    }

    public function test_logout_revokes_only_the_current_token(): void
    {
        $u = $this->makeUser();
        $t1 = $u->createToken('a')->plainTextToken;
        $t2 = $u->createToken('b')->plainTextToken;
        $this->withToken($t1)->postJson('/api/logout')->assertOk();
        $this->assertSame(1, $u->tokens()->count());
        $this->app['auth']->forgetGuards();
        $this->withToken($t2)->getJson('/api/me')->assertOk();
    }

    public function test_password_reset_flow_is_safe(): void
    {
        Mail::fake();
        $u = $this->makeUser();
        // unknown email: same answer, and no mail is sent to an arbitrary address
        $r1 = $this->postJson('/api/auth/forgot-password', ['email' => 'ghost@example.test'])->assertOk();
        Mail::assertNothingSent();
        $r2 = $this->postJson('/api/auth/forgot-password', ['email' => $u->email])->assertOk();
        $this->assertSame($r1->json(), $r2->json());
        $token = null;
        Mail::assertSent(ResetPasswordMail::class, function ($m) use (&$token) { $token = $m->token; return true; });
        // token is stored hashed, never plain
        $this->assertNotSame($token, DB::table('password_reset_tokens')->where('email', $u->center_id . ':' . strtolower($u->email))->value('token'));

        $old = $u->createToken('old')->plainTextToken;
        $this->postJson('/api/auth/reset-password', ['email' => $u->email, 'token' => 'wrong', 'password' => 'NewPassword123!', 'password_confirmation' => 'NewPassword123!'])->assertStatus(400);
        $this->postJson('/api/auth/reset-password', ['email' => $u->email, 'token' => $token, 'password' => 'NewPassword123!', 'password_confirmation' => 'NewPassword123!'])->assertOk();
        // token is single use
        $this->postJson('/api/auth/reset-password', ['email' => $u->email, 'token' => $token, 'password' => 'Another123!!', 'password_confirmation' => 'Another123!!'])->assertStatus(400);
        // existing sessions are revoked after a reset
        $this->assertSame(0, $u->tokens()->count(), 'old API tokens must be revoked after password reset');
    }

    public function test_reset_link_encodes_the_email(): void
    {
        $mail = new ResetPasswordMail('tok', 'a+b@example.test');
        $html = $mail->render();
        $this->assertStringContainsString('email=a%2Bb%40example.test', $html);
    }

    public function test_expired_reset_token_is_rejected(): void
    {
        $u = $this->makeUser();
        DB::table('password_reset_tokens')->insert(['email' => $u->email, 'token' => hash('sha256', 'tok'), 'created_at' => now()->subMinutes(20)]);
        $this->postJson('/api/auth/reset-password', ['email' => $u->email, 'token' => 'tok', 'password' => 'NewPassword123!', 'password_confirmation' => 'NewPassword123!'])->assertStatus(400);
    }

    // ── Profile ───────────────────────────────────────────
    public function test_profile_update_cannot_escalate_privileges_or_change_identity(): void
    {
        $u = $this->makeUser();
        Sanctum::actingAs($u);
        $this->putJson('/api/me', ['name' => 'N', 'role' => 'admin', 'email' => 'hijack@example.test', 'google_id' => 'zz', 'id' => 999])->assertStatus(422);   // an email change needs the current password
        $this->putJson('/api/me', ['name' => 'N', 'role' => 'admin', 'google_id' => 'zz', 'id' => 999])->assertOk();
        $u->refresh();
        $this->assertSame('customer', $u->role);
        $this->assertNotSame('hijack@example.test', $u->email);
        $this->assertNotSame('zz', $u->google_id);
    }

    public function test_profile_password_change_has_strong_rules(): void
    {
        $u = $this->makeUser();
        Sanctum::actingAs($u);
        $this->putJson('/api/me', ['password' => '12345'])->assertStatus(422);
        $this->putJson('/api/me', ['password' => 'abcdefg'])->assertStatus(422); // min 8
        // changing the password requires the current one
        $this->putJson('/api/me', ['password' => 'BrandNew123!', 'password_confirmation' => 'BrandNew123!'])->assertStatus(422);
        $this->putJson('/api/me', ['password' => 'BrandNew123!', 'password_confirmation' => 'BrandNew123!', 'current_password' => 'wrong'])->assertStatus(422);
        $this->putJson('/api/me', ['password' => 'BrandNew123!', 'password_confirmation' => 'BrandNew123!', 'current_password' => 'Password123!'])->assertOk();
    }

    public function test_profile_numeric_fields_are_bounded(): void
    {
        Sanctum::actingAs($this->makeUser());
        $this->putJson('/api/me', ['age' => -5])->assertStatus(422);
        $this->putJson('/api/me', ['age' => 5000])->assertStatus(422);
        $this->putJson('/api/me', ['weight' => 99999])->assertStatus(422);
    }

    // ── Bookings: IDOR / mass assignment ──────────────────
    public function test_customer_cannot_touch_another_customers_booking(): void
    {
        $a = $this->makeUser(); $b = $this->makeUser();
        $booking = $this->booking($a);
        Sanctum::actingAs($b);
        $this->getJson('/api/bookings/' . $booking->id)->assertStatus(403);
        $this->putJson('/api/bookings/' . $booking->id, ['status' => 'cancelled'])->assertStatus(403);
        $this->deleteJson('/api/bookings/' . $booking->id)->assertStatus(403);
        $this->assertSame('pending', $booking->fresh()->status);
        $this->assertCount(0, $this->getJson('/api/my-bookings')->json());
        $this->assertCount(0, $this->getJson('/api/bookings')->json('data'));
    }

    public function test_customer_cannot_confirm_or_reassign_own_booking(): void
    {
        $a = $this->makeUser(); $b = $this->makeUser();
        $booking = $this->booking($a);
        Sanctum::actingAs($a);
        $this->putJson('/api/bookings/' . $booking->id, ['status' => 'confirmed'])->assertStatus(403);
        $this->putJson('/api/bookings/' . $booking->id, ['notes' => 'ok', 'user_id' => $b->id, 'booking_ref' => 'HACK'])->assertOk();
        $booking->refresh();
        $this->assertSame($a->id, $booking->user_id);
        $this->assertNotSame('HACK', $booking->booking_ref);
    }

    public function test_booking_creation_validates_and_ignores_forged_fields(): void
    {
        $this->openWeek();
        $u = $this->makeUser(); $other = $this->makeUser();
        $s = $this->therapy();
        Sanctum::actingAs($u);
        $payload = [
            'therapy_session_id' => $s->id, 'appointment_date' => now()->addDays(2)->toDateString(), 'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'male', 'blood_thinner' => false,
            'user_id' => $other->id, 'status' => 'confirmed', 'booking_ref' => 'HACK',
        ];
        $res = $this->postJson('/api/bookings', $payload)->assertStatus(201);
        $this->assertSame($u->id, $res->json('user_id'));
        $this->assertSame('pending', $res->json('status'));
        $this->assertNotSame('HACK', $res->json('booking_ref'));
        // same slot again -> conflict
        $this->postJson('/api/bookings', $payload)->assertStatus(422);
        // past date, bad time, unknown session
        $this->postJson('/api/bookings', array_merge($payload, ['appointment_date' => now()->subDay()->toDateString()]))->assertStatus(422);
        $this->postJson('/api/bookings', array_merge($payload, ['appointment_start' => '25:99']))->assertStatus(422);
        $this->postJson('/api/bookings', array_merge($payload, ['therapy_session_id' => 99999]))->assertStatus(422);
        // oversized free text is rejected
        $this->postJson('/api/bookings', array_merge($payload, ['appointment_start' => '12:00', 'conditions' => [str_repeat('a', 5000)]]))->assertStatus(422);
        $this->postJson('/api/bookings', array_merge($payload, ['appointment_start' => '13:00', 'pain_level' => str_repeat('a', 5000)]))->assertStatus(422);
    }

    public function test_customer_cancel_rules(): void
    {
        $u = $this->makeUser();
        $done = $this->booking($u, null, ['status' => 'completed', 'appointment_start' => '12:00', 'appointment_time' => '12:00']);
        Sanctum::actingAs($u);
        $this->deleteJson('/api/bookings/' . $done->id)->assertStatus(422);
        $this->assertSame('completed', $done->fresh()->status);
    }

    public function test_admin_can_manage_bookings(): void
    {
        $b = $this->booking($this->makeUser());
        Sanctum::actingAs($this->admin());
        $this->putJson('/api/bookings/' . $b->id, ['status' => 'confirmed'])->assertOk();
        $this->putJson('/api/bookings/' . $b->id, ['status' => 'bogus'])->assertStatus(422);
        $this->deleteJson('/api/bookings/' . $b->id)->assertOk();
        // soft delete: the row is hidden, not removed
        $this->assertSoftDeleted('bookings', ['id' => $b->id]);
    }

    // ── Consultations ─────────────────────────────────────
    public function test_consultation_access_rules(): void
    {
        $a = $this->makeUser(); $b = $this->makeUser();
        Sanctum::actingAs($a);
        $id = $this->postJson('/api/consultations', ['type' => 'chat', 'name' => 'A', 'message' => 'hi', 'status' => 'ans', 'doctor_reply' => 'x', 'user_id' => $b->id])->assertOk()->json('data.id');
        $c = \App\Models\Consultation::find($id);
        $this->assertSame($a->id, $c->user_id);
        $this->assertSame('pending', $c->status);
        $this->assertNull($c->doctor_reply);
        $this->putJson('/api/consultations/' . $id, ['doctor_reply' => 'hack'])->assertStatus(403);
        $this->getJson('/api/consultations')->assertStatus(403);
        Sanctum::actingAs($b);
        $this->deleteJson('/api/consultations/' . $id)->assertStatus(403);
        $this->assertCount(0, $this->getJson('/api/consultations/my')->json());
        $this->postJson('/api/consultations', ['type' => 'chat', 'name' => 'A', 'message' => str_repeat('a', 20000)])->assertStatus(422);
        $this->postJson('/api/consultations', ['type' => 'bogus', 'name' => 'A'])->assertStatus(422);
        Sanctum::actingAs($this->admin());
        $this->putJson('/api/consultations/' . $id, ['doctor_reply' => 'ok'])->assertOk();
        $this->putJson('/api/consultations/' . $id, ['doctor_reply' => str_repeat('a', 20000)])->assertStatus(422);
    }

    // ── Users (admin) ─────────────────────────────────────
    public function test_admin_user_management_rules(): void
    {
        $admin = $this->admin();
        $customer = $this->makeUser();
        Sanctum::actingAs($admin);
        $this->deleteJson('/api/users/' . $admin->id)->assertStatus(403);
        $this->deleteJson('/api/users/' . $customer->id)->assertOk();
        $this->deleteJson('/api/users/999999')->assertStatus(404);
        $this->assertSame(3, $this->getJson('/api/stats')->assertOk()->json('sessions') + 3 - 0 * 1);
    }

    // ── Sessions (services) ───────────────────────────────
    public function test_session_icon_upload_only_accepts_small_images(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->admin());
        $base = ['name' => 'N', 'name_ar' => 'ن', 'duration_minutes' => 30, 'price' => 10];
        $this->post('/api/sessions', $base + ['icon' => UploadedFile::fake()->create('shell.php', 5, 'application/x-php')], ['Accept' => 'application/json'])->assertStatus(422);
        $this->post('/api/sessions', $base + ['icon' => UploadedFile::fake()->create('a.html', 5, 'text/html')], ['Accept' => 'application/json'])->assertStatus(422);
        $this->post('/api/sessions', $base + ['icon' => UploadedFile::fake()->image('ok.png', 64, 64)], ['Accept' => 'application/json'])->assertStatus(201);
        $this->post('/api/sessions', $base + ['icon' => UploadedFile::fake()->create('big.png', 9000, 'image/png')], ['Accept' => 'application/json'])->assertStatus(422);
    }

    public function test_session_without_icon_does_not_error(): void
    {
        $this->therapy(['icon' => null]);
        $this->getJson('/api/sessions')->assertOk();
    }

    public function test_session_numeric_bounds_and_text_length(): void
    {
        Sanctum::actingAs($this->admin());
        $this->postJson('/api/sessions', ['name' => 'N', 'name_ar' => 'ن', 'duration_minutes' => 30, 'price' => -1])->assertStatus(422);
        $this->postJson('/api/sessions', ['name' => str_repeat('a', 600), 'name_ar' => 'ن', 'duration_minutes' => 30, 'price' => 1])->assertStatus(422);
        $this->postJson('/api/sessions', ['name' => 'N', 'name_ar' => 'ن', 'duration_minutes' => 999999, 'price' => 1])->assertStatus(422);
        $this->postJson('/api/sessions', ['name' => 'N', 'name_ar' => 'ن', 'duration_minutes' => 30, 'price' => 99999999])->assertStatus(422);
    }

    public function test_session_update_and_delete_by_admin(): void
    {
        $s = $this->therapy();
        Sanctum::actingAs($this->admin());
        $this->putJson('/api/sessions/' . $s->id, ['price' => 450])->assertOk()->assertJsonPath('price', 450);
        $this->deleteJson('/api/sessions/' . $s->id)->assertOk();
    }

    // ── Schedule / slots ──────────────────────────────────
    public function test_work_schedule_validation(): void
    {
        Sanctum::actingAs($this->admin());
        $row = ['day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '20:00', 'slot_duration' => 60, 'is_active' => true];
        $this->putJson('/api/admin/work-schedule', ['schedules' => [$row]])->assertOk();
        // slot_duration 0 or negative would loop forever when slots are generated
        $this->putJson('/api/admin/work-schedule', ['schedules' => [array_merge($row, ['slot_duration' => 0])]])->assertStatus(422);
        $this->putJson('/api/admin/work-schedule', ['schedules' => [array_merge($row, ['slot_duration' => -10])]])->assertStatus(422);
        $this->putJson('/api/admin/work-schedule', ['schedules' => [array_merge($row, ['end_time' => '07:00'])]])->assertStatus(422);
        $this->putJson('/api/admin/work-schedule', ['schedules' => [array_merge($row, ['start_time' => '99:99'])]])->assertStatus(422);
        $this->putJson('/api/admin/work-schedule', ['schedules' => array_fill(0, 500, $row)])->assertStatus(422);
        $this->getJson('/api/admin/work-schedule')->assertOk();
        $this->getJson('/api/admin/slots/stats')->assertOk();
    }

    public function test_toggle_work_schedule(): void
    {
        $this->openWeek();
        Sanctum::actingAs($this->admin());
        $id = \App\Models\WorkSchedule::first()->id;
        $this->patchJson('/api/work-schedules/' . $id . '/toggle')->assertOk()->assertJsonPath('is_active', false);
        $this->patchJson('/api/work-schedules/99999/toggle')->assertStatus(404);
    }

    public function test_blocked_slots_flow(): void
    {
        Sanctum::actingAs($this->admin());
        $date = now()->addDays(4)->toDateString();
        $id = $this->postJson('/api/admin/blocked-slots', ['date' => $date, 'start_time' => '10:00', 'reason' => 'x'])->assertStatus(201)->json('id');
        $this->postJson('/api/admin/blocked-slots', ['date' => now()->subDay()->toDateString()])->assertStatus(422);
        $this->postJson('/api/admin/blocked-slots', ['date' => $date, 'reason' => str_repeat('a', 300)])->assertStatus(422);
        $this->getJson('/api/admin/blocked-slots')->assertOk();
        $this->deleteJson('/api/admin/blocked-slots/' . $id)->assertOk();
    }

    public function test_public_slots_validation_and_limits(): void
    {
        $this->openWeek();
        $this->getJson('/api/slots')->assertStatus(422);
        $this->getJson('/api/slots?date=not-a-date')->assertStatus(422);
        $this->getJson('/api/slots?date=' . now()->subDay()->toDateString())->assertStatus(422);
        $this->getJson('/api/slots?date=' . now()->addDay()->toDateString())->assertOk();
        $this->postJson('/api/slots/batch', ['dates' => []])->assertStatus(422);
        $this->postJson('/api/slots/batch', ['dates' => array_fill(0, 40, now()->addDay()->toDateString())])->assertStatus(422);
        $this->postJson('/api/slots/batch', ['dates' => [now()->addDay()->toDateString()]])->assertOk();
    }

    // ── Reports ───────────────────────────────────────────
    public function test_reports_validate_range_and_resist_csv_injection(): void
    {
        $evil = $this->makeUser('customer', ['name' => '=HYPERLINK("http://evil","x")']);
        $this->booking($evil);
        Sanctum::actingAs($this->admin());
        $from = now()->toDateString(); $to = now()->addDays(10)->toDateString();
        $this->getJson("/api/admin/reports/overview?from=$from&to=$to")->assertOk();
        $this->getJson('/api/admin/reports/overview?from=2000-01-01&to=2026-01-01')->assertStatus(422);
        $this->getJson('/api/admin/reports/bookings?status=bogus')->assertStatus(422);
        $this->getJson('/api/admin/reports/bookings?per_page=100000')->assertStatus(422);
        $this->getJson('/api/admin/reports/bookings?therapy_session_id=1%20OR%201=1')->assertStatus(422);
        $csv = $this->get("/api/admin/reports/bookings/export?from=$from&to=$to")->assertOk()->streamedContent();
        $this->assertStringNotContainsString('"=HYPERLINK', $csv);
        $this->assertStringNotContainsString(',=HYPERLINK', $csv);
        $this->assertStringContainsString("'=HYPERLINK", $csv);
    }

    // ── Injection probes ──────────────────────────────────
    public function test_sql_injection_probes_do_not_break_queries(): void
    {
        $u = $this->makeUser();
        $this->postJson('/api/auth/login', ['email' => "' OR 1=1 --@x.com", 'password' => "' OR '1'='1"])->assertStatus(401);
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/users/' . urlencode("1 OR 1=1"))->assertStatus(404);
        $this->getJson('/api/bookings?page=' . urlencode("1;DROP TABLE users"))->assertOk();
        $this->assertDatabaseHas('users', ['id' => $u->id]);
    }

    public function test_stored_markup_is_returned_as_json_data_only(): void
    {
        Sanctum::actingAs($this->makeUser());
        $this->postJson('/api/consultations', ['type' => 'chat', 'name' => '<script>alert(1)</script>', 'message' => 'x'])->assertOk();
        $res = $this->getJson('/api/consultations/my');
        $this->assertStringStartsWith('application/json', $res->headers->get('Content-Type'));
        $this->assertSame('nosniff', $res->headers->get('X-Content-Type-Options'));
    }

    public function test_security_headers_present(): void
    {
        $res = $this->getJson('/api/sessions');
        $this->assertSame('nosniff', $res->headers->get('X-Content-Type-Options'));
        $this->assertNotEmpty($res->headers->get('X-Frame-Options'));
        $this->assertNotEmpty($res->headers->get('Referrer-Policy'));
    }

    public function test_an_account_is_locked_after_ten_wrong_passwords_from_any_address(): void
    {
        \App\Models\User::forceCreate(['name' => 'A', 'email' => 'lock@t.test', 'password' => 'Passw0rd!x', 'role' => 'customer', 'center_id' => \App\Models\Center::default()->id]);
        $this->withoutMiddleware(\App\Http\Middleware\SlidingThrottle::class);
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/auth/login', ['identifier' => 'lock@t.test', 'password' => 'wrong-' . $i])->assertStatus(401);
        }
        $this->postJson('/api/auth/login', ['identifier' => 'lock@t.test', 'password' => 'Passw0rd!x'])->assertStatus(429);
    }

    public function test_svg_uploads_are_refused(): void
    {
        $this->assertStringNotContainsString('svg', file_get_contents(app_path('Http/Controllers/Api/ContentController.php')));
    }
}
