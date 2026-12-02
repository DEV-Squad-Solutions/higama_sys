<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\Center;
use App\Models\Specialist;
use App\Models\TherapySession;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

/** One person, two centers: a separate account, role, password and data in each. */
class CenterIsolationTest extends ApiTestCase
{
    private function center(string $name): Center
    {
        return Center::create(['name' => $name, 'slug' => Center::makeSlug($name)]);
    }

    /** Every real request starts clean; tests reuse one process, so reset what a request leaves behind. */
    private function fresh(): void
    {
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        app(\App\Support\CurrentCenter::class)->set(null);
    }

    private function tokenFor(Center $c, string $email, string $pw): ?string
    {
        $this->fresh();
        return $this->postJson('/api/auth/login', ['identifier' => $email, 'password' => $pw], ['X-Center' => $c->slug])->json('token');
    }

    private function as(string $token, string $method, string $url, array $body = [], array $h = [])
    {
        $this->fresh();
        return $this->withHeader('Authorization', 'Bearer ' . $token)->json($method, $url, $body, $h);
    }

    public function test_one_person_is_admin_in_center_a_and_customer_in_center_b(): void
    {
        $this->withoutMiddleware(\Illuminate\Routing\Middleware\ThrottleRequests::class);
        $a = $this->center('Alpha'); $b = $this->center('Beta');
        $inA = $this->makeUser('admin', ['center_id' => $a->id, 'email' => 'p@x.test', 'password' => 'AlphaPass123']);
        $inB = $this->makeUser('customer', ['center_id' => $b->id, 'email' => 'p@x.test', 'password' => 'BetaPass1234']);

        // each center knows only its own account and password
        $ta = $this->tokenFor($a, 'p@x.test', 'AlphaPass123');
        $tb = $this->tokenFor($b, 'p@x.test', 'BetaPass1234');
        $this->assertNotEmpty($ta); $this->assertNotEmpty($tb);
        $this->assertNull($this->tokenFor($a, 'p@x.test', 'BetaPass1234'));
        $this->assertNull($this->tokenFor($b, 'p@x.test', 'AlphaPass123'));
        $this->as($ta, 'GET', '/api/me')->assertOk()->assertJsonPath('role', 'admin')->assertJsonPath('center_id', $a->id);
        $this->as($tb, 'GET', '/api/me')->assertOk()->assertJsonPath('role', 'customer')->assertJsonPath('center_id', $b->id);

        // the role in A gives nothing in B: the B account is a client, even when the request names A
        $this->as($tb, 'GET', '/api/admin/specialists', [], ['X-Center' => $a->slug])->assertStatus(403);
        $this->as($tb, 'GET', '/api/users', [], ['X-Center' => $a->slug])->assertStatus(403);
        $this->as($ta, 'GET', '/api/users')->assertOk();

        // a token made in A, sent with B's header, still works only inside A
        $ids = collect($this->as($ta, 'GET', '/api/users', [], ['X-Center' => $b->slug])->json('data'))->pluck('id')->all();
        $this->assertContains($inA->id, $ids);
        $this->assertNotContains($inB->id, $ids);

        // changing the password in B leaves A untouched (password, sessions)
        $this->as($tb, 'POST', '/api/me/password', ['current_password' => 'BetaPass1234', 'password' => 'BetaNew98765', 'password_confirmation' => 'BetaNew98765'])->assertOk();
        $this->assertNotNull($this->tokenFor($a, 'p@x.test', 'AlphaPass123'));
        $this->as($ta, 'GET', '/api/me')->assertOk();
        $this->assertNull($this->tokenFor($b, 'p@x.test', 'BetaPass1234'));
        $this->assertNotNull($this->tokenFor($b, 'p@x.test', 'BetaNew98765'));
    }

    public function test_specialist_in_one_center_is_unaffected_by_the_other_center(): void
    {
        $this->withoutMiddleware(\Illuminate\Routing\Middleware\ThrottleRequests::class);
        $a = $this->center('Alpha'); $b = $this->center('Beta');
        $adminA = $this->makeUser('admin', ['center_id' => $a->id]);
        $docA = $this->makeUser('specialist', ['center_id' => $a->id, 'email' => 'dr@x.test', 'password' => 'DocPassA1234']);
        $docB = $this->makeUser('specialist', ['center_id' => $b->id, 'email' => 'dr@x.test', 'password' => 'DocPassB1234']);
        $hours = array_fill_keys(range(0, 6), ['start' => '10:00', 'end' => '18:00']);
        $spA = Specialist::withoutGlobalScopes()->forceCreate(['center_id' => $a->id, 'name' => 'Dr A', 'hours' => $hours, 'is_active' => true, 'user_id' => $docA->id]);
        $spB = Specialist::withoutGlobalScopes()->forceCreate(['center_id' => $b->id, 'name' => 'Dr B', 'hours' => $hours, 'is_active' => true, 'user_id' => $docB->id]);

        // public lists only show the center's own specialists
        $this->fresh(); $namesA = collect($this->getJson('/api/specialists', ['X-Center' => $a->slug])->json('specialists'))->pluck('name')->all();
        $this->fresh(); $namesB = collect($this->getJson('/api/specialists', ['X-Center' => $b->slug])->json('specialists'))->pluck('name')->all();
        $this->assertSame(['Dr A'], $namesA); $this->assertSame(['Dr B'], $namesB);

        // admin A cannot touch B's specialist, even by id
        Sanctum::actingAs($adminA);
        $this->putJson('/api/admin/specialists/' . $spB->id, ['is_active' => false])->assertNotFound();
        $this->assertTrue((bool) $spB->fresh()->is_active);

        // deactivating Dr A blocks only the A login
        $this->putJson('/api/admin/specialists/' . $spA->id, ['is_active' => false])->assertOk();
        $this->assertNull($this->tokenFor($a, 'dr@x.test', 'DocPassA1234'));
        $this->assertNotNull($this->tokenFor($b, 'dr@x.test', 'DocPassB1234'));
    }

    public function test_bookings_and_services_never_cross_centers(): void
    {
        $a = $this->center('Alpha'); $b = $this->center('Beta');
        $adminA = $this->makeUser('admin', ['center_id' => $a->id]);
        $custB = $this->makeUser('customer', ['center_id' => $b->id]);
        $sB = TherapySession::withoutGlobalScopes()->forceCreate(['center_id' => $b->id, 'name' => 'B svc', 'name_ar' => 'ب', 'duration_minutes' => 60, 'price' => 10, 'is_active' => true]);
        $bk = Booking::withoutGlobalScopes()->forceCreate(['center_id' => $b->id, 'user_id' => $custB->id, 'therapy_session_id' => $sB->id, 'appointment_date' => now()->addDays(3)->toDateString(), 'appointment_time' => '12:00:00', 'appointment_start' => '12:00:00', 'appointment_end' => '13:00:00', 'status' => 'pending']);
        Sanctum::actingAs($adminA);
        $this->getJson('/api/bookings/' . $bk->id)->assertStatus(404);
        $this->putJson('/api/bookings/' . $bk->id, ['status' => 'cancelled'])->assertStatus(404);
        $this->assertSame('pending', Booking::withoutGlobalScopes()->find($bk->id)->status);
        $this->getJson('/api/sessions', ['X-Center' => $b->slug])->assertOk();
        $this->assertSame([], collect($this->getJson('/api/all-sessions')->json())->pluck('name')->all());
    }
}
