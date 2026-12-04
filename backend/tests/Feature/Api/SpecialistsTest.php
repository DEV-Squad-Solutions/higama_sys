<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\Center;
use App\Models\Specialist;
use Laravel\Sanctum\Sanctum;

class SpecialistsTest extends ApiTestCase
{
    /** A specialist who works every day all day, unless the test says otherwise. */
    private function mk(array $a): Specialist
    {
        $all = [];
        foreach (range(0, 6) as $d) { $all[(string) $d] = ['start' => '00:00', 'end' => '23:59']; }
        return Specialist::create($a + ['hours' => $all]);
    }

    private function body(int $sid, array $x = []): array
    {
        return $x + ['therapy_session_id' => $sid, 'appointment_date' => now()->addDays(2)->toDateString(), 'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'male', 'blood_thinner' => false];
    }

    private function book(int $sid, array $x = [])
    {
        return $this->postJson('/api/bookings/guest', $this->body($sid, $x + ['guest_name' => 'Ali', 'guest_phone' => '01012345678']));
    }

    private function free(?int $spec): bool
    {
        $date = now()->addDays(2)->toDateString();
        $q = $spec ? "&specialist_id=$spec" : '';
        return collect($this->getJson("/api/slots?date=$date$q")->json('slots'))->contains(fn ($s) => $s['start_time'] === '10:00' && $s['is_available']);
    }

    public function test_with_no_specialists_nothing_changes(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $this->getJson('/api/specialists')->assertOk()->assertJsonPath('auto', null)->assertJsonCount(0, 'specialists');
        $r = $this->book($s->id)->assertCreated();
        $this->assertNull($r->json('specialist_id'));
    }

    public function test_a_single_specialist_is_selected_automatically(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $dr = $this->mk(['name' => 'د. منى']);
        $this->getJson('/api/specialists')->assertOk()->assertJsonPath('auto', $dr->id);
        $r = $this->book($s->id)->assertCreated();                    // no specialist sent
        $this->assertSame($dr->id, $r->json('specialist_id'));
        $this->assertSame('د. منى', $r->json('specialist.name'));
        $this->assertFalse($this->free(null));                        // slot list defaults to the only specialist
        $this->book($s->id)->assertStatus(422);
    }

    public function test_customer_picks_a_time_and_the_free_specialist_is_assigned(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $a = $this->mk(['name' => 'د. أحمد']);
        $b = $this->mk(['name' => 'د. منى']);
        $this->mk(['name' => 'متوقف', 'is_active' => false]);
        $this->getJson('/api/specialists')->assertOk()->assertJsonPath('auto', null)->assertJsonCount(2, 'specialists');
        $date = now()->addDays(2)->toDateString();
        $slot = fn () => collect($this->getJson("/api/slots?date=$date")->json('slots'))->firstWhere('start_time', '10:00');

        $this->assertSame($a->id, $slot()['specialist_id']);
        $r1 = $this->book($s->id)->assertCreated();                       // no choice sent: first free specialist
        $this->assertSame($a->id, $r1->json('specialist_id'));
        $this->assertTrue($slot()['is_available']);                       // Mona is still free at 10:00
        $this->assertSame($b->id, $slot()['specialist_id']);
        $r2 = $this->book($s->id, ['guest_name' => 'Omar', 'guest_phone' => '01088888888'])->assertCreated();
        $this->assertSame($b->id, $r2->json('specialist_id'));
        $this->assertFalse($slot()['is_available']);                      // both busy: time is full
        $this->book($s->id, ['guest_name' => 'Sara', 'guest_phone' => '01099999999'])->assertStatus(422)->assertJsonPath('error', 'TIME_SLOT_NOT_AVAILABLE');

        // cancelling frees that specialist's time again
        $this->deleteJson('/api/guest/bookings/' . $r1->json('id'), [], ['X-Guest-Token' => $r1->json('guest_token')])->assertOk();
        $this->assertTrue($slot()['is_available']);
        $this->assertSame($a->id, $slot()['specialist_id']);
    }

    public function test_both_free_doctors_are_offered_and_the_customers_pick_is_honoured(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $a = $this->mk(['name' => 'د. أحمد']);
        $b = $this->mk(['name' => 'د. منى']);
        $date = now()->addDays(2)->toDateString();
        $slot = fn () => collect($this->getJson("/api/slots?date=$date")->json('slots'))->firstWhere('start_time', '10:00');

        $this->assertSame([$a->id, $b->id], array_column($slot()['specialists'], 'id'));
        $r = $this->book($s->id, ['specialist_id' => $b->id])->assertCreated();   // picked the second doctor
        $this->assertSame($b->id, $r->json('specialist_id'));
        $this->assertSame([$a->id], array_column($slot()['specialists'], 'id'));   // only the free one is offered now
        $this->book($s->id, ['specialist_id' => $b->id, 'guest_name' => 'Omar', 'guest_phone' => '01088888888'])->assertStatus(422);   // his pick is taken: no silent swap
    }

    public function test_each_specialist_has_own_hours(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $dow = now()->addDays(2)->dayOfWeek;
        $a = $this->mk(['name' => 'A', 'hours' => [(string) $dow => ['start' => '10:00', 'end' => '12:00']]]);
        $b = $this->mk(['name' => 'B', 'hours' => [(string) $dow => ['start' => '15:00', 'end' => '18:00']]]);
        $c = Specialist::create(['name' => 'C']); // no working hours set: not bookable at all
        $this->assertTrue($this->free($a->id));
        $this->assertFalse($this->free($b->id));   // 10:00 is outside B's hours
        $date = now()->addDays(2)->toDateString();
        $at = fn ($t) => collect($this->getJson("/api/slots?date=$date")->json('slots'))->firstWhere('start_time', $t);
        $this->assertSame($a->id, $at('10:00')['specialist_id']);   // customer sees who is there at that time
        $this->assertSame($b->id, $at('15:00')['specialist_id']);
        $this->assertFalse($this->free($c->id));
        $this->assertCount(2, $this->getJson('/api/specialists')->json('specialists'));   // C is not offered
        $this->book($s->id, ['specialist_id' => $b->id])->assertStatus(422)->assertJsonPath('error', 'TIME_SLOT_NOT_AVAILABLE');
        $this->book($s->id, ['specialist_id' => $a->id])->assertCreated();
        // a day he does not work
        $other = $this->mk(['name' => 'D', 'hours' => [(string) (($dow + 1) % 7) => ['start' => '10:00', 'end' => '12:00']]]);
        $this->assertFalse($this->free($other->id));
        $this->getJson('/api/specialists')->assertJsonPath('specialists.0.hours.' . $dow . '.start', '10:00');
    }

    public function test_specialists_of_another_center_are_not_usable(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $other = Center::create(['slug' => 'other', 'name' => 'Other']);
        $foreign = (new Specialist(['name' => 'غريب']))->forceFill(['center_id' => $other->id]);
        $foreign->save();
        $this->mk(['name' => 'د. أحمد']);
        $this->mk(['name' => 'د. منى']);
        $r = $this->book($s->id, ['specialist_id' => $foreign->id])->assertCreated();   // foreign id is ignored, a local one is assigned
        $this->assertNotSame($foreign->id, $r->json('specialist_id'));
        $this->assertNotNull($r->json('specialist_id'));
        $this->assertSame(2, count($this->getJson('/api/specialists')->json('specialists')));
    }

    public function test_admin_manages_specialists_and_cannot_delete_one_with_upcoming_bookings(): void
    {
        $this->getJson('/api/admin/specialists')->assertUnauthorized();
        Sanctum::actingAs($this->makeUser('customer'));
        $this->getJson('/api/admin/specialists')->assertForbidden();
        Sanctum::actingAs($this->admin());
        $id = $this->postJson('/api/admin/specialists', ['name' => 'د. أحمد', 'title' => 'أخصائي حجامة', 'bio' => 'خبرة 10 سنين'])->assertCreated()->json('id');
        $this->putJson("/api/admin/specialists/$id", ['title' => 'استشاري'])->assertOk()->assertJsonPath('title', 'استشاري');
        $this->postJson('/api/admin/specialists', ['name' => 'x'])->assertStatus(422);
        $this->postJson('/api/admin/specialists', ['name' => 'صورة', 'photo_path' => '../../etc/passwd'])->assertStatus(422);
        $this->putJson("/api/admin/specialists/$id", ['is_active' => false])->assertOk();
        $this->getJson('/api/specialists')->assertJsonCount(0, 'specialists');           // stopped = hidden from customers
        $this->assertCount(1, $this->getJson('/api/admin/specialists')->json());          // but the admin still sees it

        $this->putJson("/api/admin/specialists/$id", ['is_active' => true])->assertOk();
        $this->openWeek();
        $this->book($this->therapy()->id)->assertStatus(422);   // no working hours set yet: nobody to book with
        Sanctum::actingAs($this->admin());
        $this->putJson("/api/admin/specialists/$id", ['hours' => array_fill(0, 7, ['start' => '00:00', 'end' => '23:59'])])->assertOk();
        $s = $this->therapy();
        $this->app['auth']->forgetGuards();
        $this->book($s->id)->assertCreated();
        Sanctum::actingAs($this->admin());
        $this->deleteJson("/api/admin/specialists/$id")->assertStatus(422)->assertJsonPath('error', 'HAS_UPCOMING_BOOKINGS');
        Booking::query()->update(['status' => 'cancelled']);
        $this->deleteJson("/api/admin/specialists/$id")->assertOk();
    }

    public function test_a_specialist_is_a_user_who_manages_bookings_like_the_admin_but_nothing_else(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $sp = $this->mk(['name' => 'د. أحمد']);
        $this->postJson("/api/admin/specialists/{$sp->id}/account", ['phone' => '01011112222', 'password' => 'weak'])->assertStatus(422);
        $this->postJson("/api/admin/specialists/{$sp->id}/account", ['phone' => '01011112222', 'password' => 'Passw0rd!x'])->assertCreated();
        $u = \App\Models\User::where('phone', '01011112222')->first();
        $this->assertSame('specialist', $u->role);
        $this->assertSame($admin->center_id, $u->center_id);

        $guest = $this->book($s->id)->assertCreated();                      // a client books as a guest
        app('auth')->forgetGuards();
        Sanctum::actingAs($u);
        $list = $this->getJson('/api/bookings')->assertOk();                // sees the center's bookings
        $this->assertSame($guest->json('id'), $list->json('data.0.id'));
        // adds a booking for a client
        $add = $this->postJson('/api/bookings', $this->body($s->id, ['appointment_start' => '11:00', 'guest_name' => 'Client', 'guest_phone' => '01077778888']))->assertCreated();
        $this->assertNull($add->json('user_id'));
        $this->assertSame('Client', $add->json('guest_name'));
        // cancels, but cannot delete: deletion is a soft delete reserved for the center admin
        $this->putJson('/api/bookings/' . $guest->json('id'), ['status' => 'cancelled'])->assertOk();
        $this->deleteJson('/api/bookings/' . $add->json('id'))->assertForbidden();
        $this->assertDatabaseHas('bookings', ['id' => $add->json('id'), 'deleted_at' => null]);
        // cancel it so the specialist has no upcoming bookings (deleting him is refused otherwise)
        $this->putJson('/api/bookings/' . $add->json('id'), ['status' => 'cancelled'])->assertOk();
        $this->getJson('/api/admin/bookings/' . $guest->json('id'))->assertOk();
        // but cannot run the center
        $this->getJson('/api/admin/specialists')->assertForbidden();
        $this->getJson('/api/admin/staff')->assertForbidden();
        $this->getJson('/api/users')->assertForbidden();

        // deleting the specialist removes his login
        app('auth')->forgetGuards();
        Sanctum::actingAs($admin);
        $this->deleteJson("/api/admin/specialists/{$sp->id}")->assertOk();
        $this->assertDatabaseMissing('users', ['id' => $u->id]);
    }

    public function test_the_center_admin_can_also_be_the_specialist(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $sp = $this->mk(['name' => 'Dr Admin']);
        $this->postJson("/api/admin/specialists/{$sp->id}/account", ['self' => true])->assertOk()->assertJsonPath('is_admin', true);
        $this->assertSame($admin->id, $sp->fresh()->user_id);
        $this->assertSame('admin', $admin->fresh()->role);                // still the admin
        $r = $this->book($s->id)->assertCreated();                        // the only specialist is assigned automatically
        $this->assertSame($sp->id, $r->json('specialist_id'));
        $this->deleteJson("/api/admin/specialists/{$sp->id}")->assertStatus(422);   // has a booking
        Booking::query()->update(['status' => 'cancelled']);
        $this->deleteJson("/api/admin/specialists/{$sp->id}")->assertOk();
        $this->assertDatabaseHas('users', ['id' => $admin->id]);          // deleting the specialist never deletes the admin
    }

    public function test_admin_sets_the_home_page_photo_only_from_his_own_center_folder(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $cid = $admin->center_id;
        $this->putJson('/api/admin/center', ['content' => ['hero_image' => "centers/$cid/photo.webp"]])->assertOk()
            ->assertJsonPath('content.hero_image', "centers/$cid/photo.webp");
        $this->assertNotEmpty($this->getJson('/api/admin/center')->json('content.hero_image_url'));
        $this->putJson('/api/admin/center', ['content' => ['hero_image' => 'centers/999/other.webp']])->assertStatus(422);
        $this->putJson('/api/admin/center', ['content' => ['hero_image' => 'https://evil.example/x.png']])->assertStatus(422);
        $this->putJson('/api/admin/center', ['content' => ['hero_image' => null]])->assertOk();
        $this->assertArrayNotHasKey('hero_image_url', (array) $this->getJson('/api/admin/center')->json('content'));
    }

    public function test_a_time_that_already_passed_is_not_offered_or_bookable(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $this->travelTo(\Carbon\Carbon::parse('2030-01-02 12:00:00', 'Africa/Cairo')->utc());
        $date = '2030-01-02';
        $slots = collect($this->getJson("/api/slots?date=$date")->json('slots'));
        $this->assertFalse($slots->contains(fn ($x) => $x['start_time'] === '10:00' && $x['is_available']));
        $this->postJson('/api/bookings/guest', ['therapy_session_id' => $s->id, 'appointment_date' => $date, 'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'male', 'blood_thinner' => false,
            'guest_name' => 'Ali', 'guest_phone' => '01012345678'])->assertStatus(422);
        $this->travelBack();
    }
}
