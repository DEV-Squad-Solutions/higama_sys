<?php

namespace Tests\Feature\Api;

use Laravel\Sanctum\Sanctum;

class ProjectionTest extends ApiTestCase
{
    private const SELF = ['id', 'name', 'email', 'phone', 'age', 'weight', 'role', 'center_id', 'perms', 'created_at', 'updated_at', 'bio', 'avatar_url', 'email_verified', 'is_specialist'];

    private function assertOnlyKeys(array $obj, array $allowed, string $where): void
    {
        $extra = array_diff(array_keys($obj), $allowed);
        $this->assertSame([], array_values($extra), "$where returns unexpected fields: " . implode(',', $extra));
    }

    public function test_register_login_me_and_profile_update_return_self_projection(): void
    {
        $res = $this->postJson('/api/auth/register', [
            'name' => 'New User', 'email' => 'new@example.test', 'password' => 'Password123!',
            'password_confirmation' => 'Password123!', 'age' => 30, 'weight' => 70,
        ])->assertOk();
        $this->assertOnlyKeys($res->json('user'), self::SELF, 'register');

        $u = $this->makeUser();
        $res = $this->postJson('/api/auth/login', ['email' => $u->email, 'password' => 'Password123!'])->assertOk();
        $this->assertOnlyKeys($res->json('user'), self::SELF, 'login');

        Sanctum::actingAs($u);
        $this->assertOnlyKeys($this->getJson('/api/me')->assertOk()->json(), self::SELF, 'GET /me');
        $this->assertOnlyKeys($this->getJson('/api/user')->assertOk()->json(), self::SELF, 'GET /user');
        $res = $this->putJson('/api/me', ['name' => 'Renamed'])->assertOk();
        $this->assertOnlyKeys($res->json('user'), self::SELF, 'PUT /me');
    }

    public function test_login_tolerates_email_case_and_a_trailing_space_in_the_password(): void
    {
        $this->postJson('/api/auth/register', ['name' => 'Case Test', 'email' => 'case@example.com', 'password' => 'Password123!', 'password_confirmation' => 'Password123!']);
        $this->postJson('/api/auth/login', ['email' => 'CASE@Example.com', 'password' => 'Password123! '])->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'case@example.com', 'password' => 'Wrong123!'])->assertStatus(401);
    }

    public function test_change_password_needs_current_one_enforces_strength_and_signs_out_other_sessions(): void
    {
        $this->withoutMiddleware(\Illuminate\Routing\Middleware\ThrottleRequests::class);
        $this->postJson('/api/auth/register', ['name' => 'Pw Test', 'email' => 'pw@example.com', 'password' => 'Password123!', 'password_confirmation' => 'Password123!']);
        $a = $this->postJson('/api/auth/login', ['email' => 'pw@example.com', 'password' => 'Password123!'])->json('token');
        $b = $this->postJson('/api/auth/login', ['email' => 'pw@example.com', 'password' => 'Password123!'])->json('token');
        $call = function (string $tok, array $body) {
            $this->app['auth']->forgetGuards();
            return $this->withHeader('Authorization', 'Bearer ' . $tok)->postJson('/api/me/password', $body);
        };
        $call($a, ['current_password' => 'nope', 'password' => 'NewPassw0rd9', 'password_confirmation' => 'NewPassw0rd9'])->assertStatus(422);
        $call($a, ['current_password' => 'Password123!', 'password' => 'short1', 'password_confirmation' => 'short1'])->assertStatus(422);
        $call($a, ['current_password' => 'Password123!', 'password' => 'onlyletterspw', 'password_confirmation' => 'onlyletterspw'])->assertStatus(422);
        $call($a, ['current_password' => 'Password123!', 'password' => 'Password123!', 'password_confirmation' => 'Password123!'])->assertStatus(422);
        $call($a, ['current_password' => 'Password123!', 'password' => 'NewPassw0rd9', 'password_confirmation' => 'Other1234567'])->assertStatus(422);
        $call($a, ['current_password' => 'Password123!', 'password' => 'NewPassw0rd9', 'password_confirmation' => 'NewPassw0rd9'])->assertOk();
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $b)->getJson('/api/me')->assertStatus(401);
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $a)->getJson('/api/me')->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'pw@example.com', 'password' => 'Password123!'])->assertStatus(401);
        $this->postJson('/api/auth/login', ['email' => 'pw@example.com', 'password' => 'NewPassw0rd9'])->assertOk();
    }

    public function test_deactivated_specialist_cannot_sign_in_or_be_booked_and_can_return(): void
    {
        $this->withoutMiddleware(\Illuminate\Routing\Middleware\ThrottleRequests::class);
        $admin = $this->makeUser('admin');
        $sp = \App\Models\Specialist::create(['name' => 'Dr X', 'hours' => array_fill_keys(range(0, 6), ['start' => '10:00', 'end' => '18:00'])]);
        $u = $this->makeUser('specialist', ['email' => 'drx@example.com', 'password' => 'Password123!']);
        $sp->forceFill(['user_id' => $u->id])->save();
        $tok = $this->postJson('/api/auth/login', ['email' => 'drx@example.com', 'password' => 'Password123!'])->assertOk()->json('token');
        Sanctum::actingAs($admin);
        $this->putJson('/api/admin/specialists/' . $sp->id, ['is_active' => false])->assertOk();
        $this->assertSame(0, $u->tokens()->count());
        $this->postJson('/api/auth/login', ['email' => 'drx@example.com', 'password' => 'Password123!'])->assertStatus(403);
        $this->assertNotContains($sp->id, collect($this->getJson('/api/specialists')->json())->pluck('id')->all());
        $this->putJson('/api/admin/specialists/' . $sp->id, ['is_active' => true])->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'drx@example.com', 'password' => 'Password123!'])->assertOk();
        $this->assertDatabaseHas('specialists', ['id' => $sp->id, 'name' => 'Dr X']);
    }

    public function test_every_role_can_set_a_profile_photo_and_bio(): void
    {
        \Illuminate\Support\Facades\Storage::fake('public');
        foreach (['customer', 'admin', 'super_admin'] as $role) {
            $u = $this->makeUser($role, $role === 'super_admin' ? ['center_id' => null] : []);
            Sanctum::actingAs($u);
            $res = $this->putJson('/api/me', ['bio' => 'نبذة عني ' . $role])->assertOk();
            $this->assertSame('نبذة عني ' . $role, $res->json('user.bio'));
            $res = $this->post('/api/me/avatar', ['photo' => \Illuminate\Http\UploadedFile::fake()->image('me.png', 200, 200)], ['Accept' => 'application/json'])->assertOk();
            $this->assertNotEmpty($res->json('user.avatar_url'));
            $path = $u->fresh()->avatar_path;
            $this->assertStringStartsWith('avatars/' . $u->id . '-', $path);
            \Illuminate\Support\Facades\Storage::disk('public')->assertExists($path);
            $this->assertOnlyKeys($this->getJson('/api/me')->json(), self::SELF, 'GET /me');
            // replacing removes the old file; a non-image is refused
            $this->post('/api/me/avatar', ['photo' => \Illuminate\Http\UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')], ['Accept' => 'application/json'])->assertStatus(422);
            $this->post('/api/me/avatar', ['photo' => \Illuminate\Http\UploadedFile::fake()->image('b.jpg')], ['Accept' => 'application/json'])->assertOk();
            \Illuminate\Support\Facades\Storage::disk('public')->assertMissing($path);
            $this->deleteJson('/api/me/avatar')->assertOk()->assertJsonPath('user.avatar_url', null);
            $this->putJson('/api/me', ['bio' => str_repeat('x', 601)])->assertStatus(422);
        }
    }

    public function test_admin_user_list_and_detail_are_projected(): void
    {
        $this->makeUser();
        Sanctum::actingAs($this->admin());
        $row = $this->getJson('/api/users')->assertOk()->json('data.0');
        $this->assertOnlyKeys($row, ['id', 'name', 'email', 'phone', 'role', 'created_at', 'last_login_at'], 'GET /users');

        $u = $this->makeUser();
        $this->booking($u);
        $res = $this->getJson('/api/users/' . $u->id)->assertOk();
        $this->assertNoSecrets($res->json());
        $this->assertOnlyKeys($res->json(), ['id', 'name', 'email', 'phone', 'age', 'weight', 'role', 'created_at', 'updated_at', 'perms', 'last_login_at', 'bookings'], 'GET /users/{id}');
        $this->assertOnlyKeys($res->json('bookings.0'), ['id', 'booking_ref', 'therapy_session_id', 'appointment_date', 'appointment_start', 'appointment_end', 'status', 'created_at', 'therapy_session'], 'user.bookings');
    }

    public function test_booking_responses_embed_only_a_minimal_user(): void
    {
        $u = $this->makeUser();
        $b = $this->booking($u);
        Sanctum::actingAs($this->admin());
        $allowed = ['id', 'name', 'phone', 'email', 'age', 'weight'];
        $row = $this->getJson('/api/bookings')->assertOk()->json('data.0');
        $this->assertOnlyKeys($row['user'], $allowed, 'GET /bookings user');
        $this->assertOnlyKeys($this->getJson('/api/admin/bookings/' . $b->id)->assertOk()->json('user'), $allowed, 'GET /admin/bookings/{id} user');
        $this->assertNoSecrets($this->getJson('/api/bookings')->json());
    }

    public function test_customer_booking_endpoints_do_not_leak_other_columns(): void
    {
        $u = $this->makeUser();
        $this->booking($u);
        Sanctum::actingAs($u);
        $this->assertNoSecrets($this->getJson('/api/bookings')->assertOk()->json());
        $this->assertNoSecrets($this->getJson('/api/my-bookings')->assertOk()->json());
        $this->assertNoSecrets($this->getJson('/api/me/next-session')->assertOk()->json());
        $row = $this->getJson('/api/bookings')->json('data.0');
        $this->assertArrayNotHasKey('user', $row);
    }

    public function test_consultation_listing_is_projected(): void
    {
        $u = $this->makeUser();
        Sanctum::actingAs($u);
        $this->postJson('/api/consultations', ['type' => 'chat', 'name' => 'A', 'message' => 'hi'])->assertOk();
        $allowed = ['id', 'type', 'name', 'phone', 'message', 'doctor_reply', 'status', 'created_at'];
        $this->assertOnlyKeys($this->getJson('/api/consultations/my')->assertOk()->json('0'), $allowed, 'GET /consultations/my');
        Sanctum::actingAs($this->admin());
        $list = $this->getJson('/api/consultations')->assertOk()->json();
        $first = $list['data'][0] ?? $list[0];
        $this->assertOnlyKeys($first, array_merge($allowed, ['user_id', 'user']), 'GET /consultations');
        $this->assertNoSecrets($list);
    }

    public function test_public_session_listing_hides_admin_only_fields_and_inactive_rows(): void
    {
        $this->therapy();
        $this->therapy(['name' => 'Hidden', 'is_active' => false]);
        $res = $this->getJson('/api/sessions')->assertOk();
        $this->assertCount(1, $res->json());
        $this->assertOnlyKeys($res->json('0'), ['id', 'name', 'name_ar', 'description', 'duration_minutes', 'price', 'icon', 'icon_url', 'name_en', 'description_en', 'category', 'image_path', 'sort_order', 'image_url', 'is_active', 'created_at', 'updated_at'], 'GET /sessions');
    }

    public function test_public_slots_do_not_reveal_who_booked(): void
    {
        $this->openWeek();
        $this->booking($this->makeUser());
        $date = now()->addDays(3)->toDateString();
        $res = $this->getJson('/api/slots?date=' . $date)->assertOk();
        $this->assertSame([], array_values(array_diff($this->keysOf($res->json()), ['date', 'slots', 'available', 'booked', 'start_time', 'end_time', 'is_available'])));
    }

    public function test_reports_are_projected(): void
    {
        $this->booking($this->makeUser());
        Sanctum::actingAs($this->admin());
        $row = $this->getJson('/api/admin/reports/bookings?from=' . now()->toDateString() . '&to=' . now()->addDays(10)->toDateString())->assertOk()->json('data.0');
        $this->assertOnlyKeys($row['user'], ['id', 'name', 'phone'], 'reports user');
        $this->assertNoSecrets($this->getJson('/api/admin/reports/overview')->json());
    }
}
