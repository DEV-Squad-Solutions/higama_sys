<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\Center;
use App\Models\TherapySession;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

class CentersTest extends ApiTestCase
{
    private function center(string $name): Center
    {
        return Center::create(['name' => $name, 'slug' => Center::makeSlug($name)]);
    }

    private function adminOf(Center $c, array $extra = []): User
    {
        return $this->makeUser('admin', $extra + ['center_id' => $c->id]);
    }

    public function test_slug_is_readable_and_unique(): void
    {
        $a = $this->center('Elsharawy Recovery');
        $b = $this->center('Nile Cupping');
        $c = $this->center('Nile Cupping');
        $this->assertSame('nile-cupping', $b->slug);
        $this->assertSame('nile-cupping-2', $c->slug);
        $this->getJson('/api/centers/' . $b->slug)->assertOk()->assertJsonPath('name', 'Nile Cupping');
        $this->getJson('/api/centers/nope')->assertNotFound();
    }

    public function test_login_by_email_or_phone_and_wrong_password(): void
    {
        $c = $this->center('A');
        $u = $this->makeUser('customer', ['center_id' => $c->id, 'phone' => '01012345678', 'email' => 'x@a.test']);
        $h = ['X-Center' => $c->slug];
        $this->postJson('/api/auth/login', ['identifier' => 'x@a.test', 'password' => 'Password123!'], $h)->assertOk()->assertJsonPath('user.id', $u->id);
        $this->postJson('/api/auth/login', ['identifier' => '+20 101 234 5678', 'password' => 'Password123!'], $h)->assertOk()->assertJsonPath('user.id', $u->id);
        $this->postJson('/api/auth/login', ['identifier' => '01012345678', 'password' => 'nope'], $h)->assertStatus(401);
    }

    public function test_account_signs_in_only_in_its_own_center_but_super_admin_anywhere(): void
    {
        $a = $this->center('A'); $b = $this->center('B');
        $this->adminOf($a, ['email' => 'adm@a.test']);
        $this->postJson('/api/auth/login', ['identifier' => 'adm@a.test', 'password' => 'Password123!'], ['X-Center' => $b->slug])->assertStatus(401);
        $this->postJson('/api/auth/login', ['identifier' => 'adm@a.test', 'password' => 'Password123!'], ['X-Center' => $a->slug])->assertOk();

        $s = $this->makeUser('super_admin', ['email' => 'root@x.test', 'center_id' => null]);
        $this->postJson('/api/auth/login', ['identifier' => 'root@x.test', 'password' => 'Password123!'], ['X-Center' => $b->slug])->assertOk()->assertJsonPath('user.role', 'super_admin');
    }

    public function test_same_email_can_be_a_customer_in_another_center(): void
    {
        $a = $this->center('A'); $b = $this->center('B');
        $this->adminOf($a, ['email' => 'same@x.test']);
        $this->signupConfirmed(['name' => 'Same', 'email' => 'same@x.test', 'password' => 'Password123!', 'password_confirmation' => 'Password123!'], ['X-Center' => $b->slug])
            ->assertOk()->assertJsonPath('user.role', 'customer')->assertJsonPath('user.center_id', $b->id);
        // but not twice in the same center
        $this->postJson('/api/auth/register', ['name' => 'Same', 'email' => 'same@x.test', 'password' => 'Password123!', 'password_confirmation' => 'Password123!'], ['X-Center' => $b->slug])->assertStatus(422);
    }

    public function test_signup_with_phone_only_and_role_is_never_chosen(): void
    {
        $a = $this->center('A');
        $r = $this->signupConfirmed(['name' => 'P', 'email' => 'p@x.test', 'phone' => '01111111111', 'password' => 'Password123!', 'password_confirmation' => 'Password123!', 'role' => 'admin', 'center_id' => 999], ['X-Center' => $a->slug])->assertOk();
        $this->assertSame('customer', $r->json('user.role'));
        $this->assertSame($a->id, $r->json('user.center_id'));
    }

    public function test_center_admin_cannot_reach_another_center_even_with_header(): void
    {
        $a = $this->center('A'); $b = $this->center('B');
        $adm = $this->adminOf($a);
        $bUser = $this->makeUser('customer', ['center_id' => $b->id]);
        TherapySession::withoutGlobalScopes()->forceCreate(['name' => 'X', 'name_ar' => 'س', 'duration_minutes' => 60, 'price' => 1, 'is_active' => true, 'center_id' => $b->id]);
        TherapySession::withoutGlobalScopes()->forceCreate(['name' => 'Y', 'name_ar' => 'ص', 'duration_minutes' => 60, 'price' => 1, 'is_active' => true, 'center_id' => $a->id]);
        Sanctum::actingAs($adm);
        $h = ['X-Center' => $b->slug];
        $names = collect($this->getJson('/api/all-sessions', $h)->assertOk()->json())->pluck('name')->all();
        $this->assertSame(['Y'], $names);
        $this->getJson('/api/users/' . $bUser->id, $h)->assertNotFound();
        $this->deleteJson('/api/users/' . $bUser->id, [], $h)->assertNotFound();
        $ids = collect($this->getJson('/api/users', $h)->assertOk()->json('data'))->pluck('id')->all();
        $this->assertNotContains($bUser->id, $ids);
        $this->assertDatabaseHas('users', ['id' => $bUser->id]);
    }

    public function test_bookings_are_isolated_per_center(): void
    {
        $a = $this->center('A'); $b = $this->center('B');
        $ua = $this->makeUser('customer', ['center_id' => $a->id]);
        $s = TherapySession::withoutGlobalScopes()->forceCreate(['name' => 'X', 'name_ar' => 'س', 'duration_minutes' => 60, 'price' => 1, 'is_active' => true, 'center_id' => $a->id]);
        $this->openWeek();
        Sanctum::actingAs($ua);
        $this->assertSame(0, Booking::withoutGlobalScopes()->where('center_id', $b->id)->count());
        $this->getJson('/api/my-bookings')->assertOk();
    }

    public function test_only_super_admin_manages_the_platform(): void
    {
        $a = $this->center('A');
        Sanctum::actingAs($this->adminOf($a));
        $this->getJson('/api/platform/centers')->assertForbidden();
        $this->postJson('/api/platform/centers', [])->assertForbidden();
        Sanctum::actingAs($this->makeUser('customer', ['center_id' => $a->id]));
        $this->getJson('/api/platform/users')->assertForbidden();
    }

    public function test_super_admin_creates_center_with_its_admin(): void
    {
        $a = $this->center('A');
        Sanctum::actingAs($this->makeUser('super_admin', ['center_id' => null]));
        $res = $this->postJson('/api/platform/centers', [
            'name' => 'Cairo Cupping', 'admin_name' => 'Dr X', 'admin_email' => 'dr@cairo.test', 'admin_password' => 'Str0ngPass1',
        ])->assertCreated();
        $this->assertSame('cairo-cupping', $res->json('slug'));
        $adm = User::withoutGlobalScopes()->where('email', 'dr@cairo.test')->first();
        $this->assertSame('admin', $adm->role);
        $this->assertSame($res->json('id'), $adm->center_id);
        $this->postJson('/api/platform/centers', ['name' => 'W', 'admin_name' => 'x', 'admin_email' => 'w@x.test', 'admin_password' => 'weak'])->assertStatus(422);

        $list = $this->getJson('/api/platform/centers')->assertOk()->json();
        $this->assertCount(3, $list);
        $this->getJson('/api/platform/users')->assertOk()->assertJsonStructure(['data' => [['id', 'role', 'center_name']]]);
        $this->putJson('/api/platform/centers/' . $res->json('id'), ['is_active' => false])->assertOk();
        $this->getJson('/api/centers/cairo-cupping')->assertNotFound();
    }

    public function test_super_admin_deactivates_reactivates_and_deletes_a_center(): void
    {
        $a = $this->center('A'); $b = $this->center('B');
        $adminB = $this->adminOf($b);
        TherapySession::withoutGlobalScopes()->forceCreate(['name' => 'Y', 'name_ar' => 'ص', 'duration_minutes' => 60, 'price' => 1, 'is_active' => true, 'center_id' => $b->id]);
        Sanctum::actingAs($adminB);
        $this->deleteJson('/api/platform/centers/' . $b->id, ['confirm' => $b->slug])->assertForbidden();

        Sanctum::actingAs($this->makeUser('super_admin', ['center_id' => null]));
        $this->putJson('/api/platform/centers/' . $b->id, ['is_active' => false])->assertOk();
        $this->getJson('/api/centers/' . $b->slug)->assertNotFound();
        $this->putJson('/api/platform/centers/' . $b->id, ['is_active' => true])->assertOk();
        $this->getJson('/api/centers/' . $b->slug)->assertOk();

        $this->deleteJson('/api/platform/centers/' . $b->id)->assertStatus(422);
        $this->deleteJson('/api/platform/centers/' . $b->id, ['confirm' => 'wrong'])->assertStatus(422);
        $this->assertNotNull(Center::find($b->id));
        $this->deleteJson('/api/platform/centers/' . $b->id, ['confirm' => $b->slug])->assertOk();
        $this->assertNull(Center::find($b->id));
        $this->assertSame(0, User::withoutGlobalScopes()->where('center_id', $b->id)->count());
        $this->assertSame(0, TherapySession::withoutGlobalScopes()->where('center_id', $b->id)->count());
        $this->assertNotNull(Center::find($a->id));
        Center::where('id', '!=', $a->id)->delete();
        $this->deleteJson('/api/platform/centers/' . $a->id, ['confirm' => $a->slug])->assertStatus(422); // last center stays
    }

    public function test_center_admin_edits_only_own_profile(): void
    {
        $a = $this->center('A'); $b = $this->center('B');
        Sanctum::actingAs($this->adminOf($a));
        $this->putJson('/api/admin/center', ['tagline' => 'Hello', 'phone' => '0100', 'socials' => [['type' => 'facebook', 'url' => 'https://fb.com/a']]], ['X-Center' => $b->slug])->assertOk();
        $this->assertSame('Hello', $a->fresh()->tagline);
        $this->assertNull($b->fresh()->tagline);
        $this->putJson('/api/admin/center', ['map_url' => 'javascript:alert(1)'])->assertStatus(422);
    }

    public function test_center_admin_sets_social_links_with_custom_label(): void
    {
        $a = $this->center('A');
        Sanctum::actingAs($this->adminOf($a));
        $r = $this->putJson('/api/admin/center', ['socials' => [
            ['type' => 'facebook', 'url' => 'https://facebook.com/x'],
            ['type' => 'other', 'url' => 'https://example.com/shop', 'label' => 'متجرنا'],
        ]])->assertOk();
        $this->assertSame('متجرنا', $a->fresh()->socials[1]['label']);
        $this->assertCount(2, $r->json('socials'));
        $this->putJson('/api/admin/center', ['socials' => [['type' => 'other', 'url' => 'javascript:alert(1)']]])->assertStatus(422);
        $this->putJson('/api/admin/center', ['socials' => []])->assertOk();
        $this->assertSame([], $a->fresh()->socials);
    }

    public function test_unknown_center_header_is_404_for_visitors(): void
    {
        $this->center('A');
        $this->getJson('/api/sessions', ['X-Center' => 'ghost'])->assertNotFound();
    }
}
