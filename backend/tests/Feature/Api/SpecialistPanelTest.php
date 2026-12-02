<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\Specialist;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

class SpecialistPanelTest extends ApiTestCase
{
    private function doctor(string $name, string $email): array
    {
        $u = new User(['name' => $name, 'email' => $email, 'password' => 'Passw0rd!x']);
        $u->forceFill(['role' => 'specialist', 'center_id' => \App\Models\Center::default()->id])->save();
        $all = [];
        foreach (range(0, 6) as $d) { $all[(string) $d] = ['start' => '09:00', 'end' => '17:00']; }
        $sp = Specialist::create(['name' => $name, 'hours' => $all, 'is_active' => true]);
        $sp->forceFill(['user_id' => $u->id])->save();
        return [$u, $sp];
    }

    public function test_specialist_sets_own_weekly_hours_and_days_off_and_customers_see_only_those(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        [$u, $sp] = $this->doctor('د. منى', 'd1@x.test');
        $day = now()->addDays(3);
        Sanctum::actingAs($u);
        // only that weekday, 10:00 to 12:00
        $this->putJson('/api/specialist/me', ['hours' => [(string) $day->dayOfWeek => ['start' => '10:00', 'end' => '12:00']]])->assertOk();
        $this->assertSame(['start' => '10:00', 'end' => '12:00'], $sp->fresh()->hours[(string) $day->dayOfWeek]);
        $this->assertCount(1, $sp->fresh()->hours);

        $this->app['auth']->forgetGuards();
        $slots = collect($this->getJson('/api/slots?date=' . $day->toDateString())->json('slots'))->where('is_available', true)->pluck('start_time')->all();
        $this->assertSame(['10:00', '11:00'], array_values($slots));
        $other = $day->copy()->addDay();
        $this->assertSame([], $this->getJson('/api/slots?date=' . $other->toDateString())->json('slots'));

        // day off
        Sanctum::actingAs($u);
        $this->putJson('/api/specialist/me', ['days_off' => [$day->toDateString()]])->assertOk()->assertJsonPath('days_off.0', $day->toDateString());
        $this->app['auth']->forgetGuards();
        $this->assertSame([], $this->getJson('/api/slots?date=' . $day->toDateString())->json('slots'));
    }

    public function test_hours_and_days_off_are_validated(): void
    {
        [$u] = $this->doctor('د. منى', 'd1@x.test');
        Sanctum::actingAs($u);
        $this->putJson('/api/specialist/me', ['hours' => ['1' => ['start' => '12:00', 'end' => '10:00']]])->assertStatus(422);
        $this->putJson('/api/specialist/me', ['hours' => ['1' => ['start' => 'x', 'end' => '10:00']]])->assertStatus(422);
        $this->putJson('/api/specialist/me', ['days_off' => ['yesterday']])->assertStatus(422);
        $this->putJson('/api/specialist/me', ['days_off' => [now()->subDay()->toDateString()]])->assertStatus(422);
    }

    public function test_specialist_sees_and_changes_only_his_own_bookings(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        [$a, $spA] = $this->doctor('د. أ', 'a@x.test');
        [$b, $spB] = $this->doctor('د. ب', 'b@x.test');
        $c = $this->makeUser('customer');
        $mine = $this->booking($c, $s, ['specialist_id' => $spA->id, 'appointment_date' => now()->addDay()->toDateString()]);
        $theirs = $this->booking($c, $s, ['specialist_id' => $spB->id, 'appointment_date' => now()->addDay()->toDateString()]);
        Sanctum::actingAs($a);
        $ids = collect($this->getJson('/api/bookings?scope=upcoming')->assertOk()->json('data'))->pluck('id')->all();
        $this->assertSame([$mine->id], $ids);
        $this->putJson("/api/bookings/{$mine->id}", ['status' => 'confirmed'])->assertOk();
        $this->putJson("/api/bookings/{$theirs->id}", ['status' => 'confirmed'])->assertForbidden();
        $this->getJson("/api/admin/bookings/{$theirs->id}")->assertForbidden();
        $this->deleteJson("/api/bookings/{$theirs->id}")->assertForbidden();
    }

    public function test_a_customer_has_no_specialist_panel(): void
    {
        Sanctum::actingAs($this->makeUser('customer'));
        $this->getJson('/api/specialist/me')->assertNotFound();
        $this->putJson('/api/specialist/me', ['days_off' => []])->assertNotFound();
    }

    public function test_an_admin_who_is_also_a_specialist_gets_both_views(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $admin = $this->makeUser('admin', ['center_id' => \App\Models\Center::default()->id]);
        $sp = Specialist::create(['name' => 'المدير الدكتور', 'is_active' => true]);
        $sp->forceFill(['user_id' => $admin->id])->save();
        [$other, $spO] = $this->doctor('د. تاني', 'o@x.test');
        $c = $this->makeUser('customer');
        $mine = $this->booking($c, $s, ['specialist_id' => $sp->id]);
        $theirs = $this->booking($c, $s, ['specialist_id' => $spO->id]);
        Sanctum::actingAs($admin);
        $this->getJson('/api/me')->assertOk();
        $this->assertCount(2, $this->getJson('/api/bookings')->json('data'));                       // admin view: the whole center
        $this->assertSame([$mine->id], collect($this->getJson('/api/bookings?mine=1')->json('data'))->pluck('id')->all());   // doctor view: his own
        $this->putJson('/api/specialist/me', ['hours' => ['1' => ['start' => '10:00', 'end' => '14:00']]])->assertOk();
        $this->assertTrue($admin->fresh()->toSelf()['is_specialist']);
        $this->assertFalse($c->fresh()->toSelf()['is_specialist']);
    }

    public function test_a_super_admin_can_also_be_a_specialist_and_admin_in_a_center(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $center = \App\Models\Center::default();
        $super = $this->makeUser('super_admin', ['center_id' => null]);
        $sp = Specialist::create(['name' => 'السوبر دكتور', 'is_active' => true]);
        Sanctum::actingAs($super);
        // links himself as this center's doctor (no second login)
        $this->postJson("/api/admin/specialists/{$sp->id}/account", ['self' => true], ['X-Center' => $center->slug])->assertOk();
        $this->assertTrue($super->fresh()->toSelf()['is_specialist']);
        $c = $this->makeUser('customer');
        $mine = $this->booking($c, $s, ['specialist_id' => $sp->id]);
        $this->booking($c, $s);
        $h = ['X-Center' => $center->slug];
        $this->assertSame([$mine->id], collect($this->getJson('/api/bookings?mine=1', $h)->json('data'))->pluck('id')->all());   // his doctor view
        $this->assertGreaterThan(1, count($this->getJson('/api/bookings', $h)->json('data')));                                  // his admin view
        $this->getJson('/api/platform/centers')->assertOk();                                                                    // his platform view
        $this->putJson('/api/specialist/me', ['hours' => ['2' => ['start' => '09:00', 'end' => '12:00']]], $h)->assertOk();
    }
}
