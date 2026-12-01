<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\Center;
use App\Models\Specialist;
use Laravel\Sanctum\Sanctum;

class SpecialistsTest extends ApiTestCase
{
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
        $dr = Specialist::create(['name' => 'د. منى']);
        $this->getJson('/api/specialists')->assertOk()->assertJsonPath('auto', $dr->id);
        $r = $this->book($s->id)->assertCreated();                    // no specialist sent
        $this->assertSame($dr->id, $r->json('specialist_id'));
        $this->assertSame('د. منى', $r->json('specialist.name'));
        $this->assertFalse($this->free(null));                        // slot list defaults to the only specialist
        $this->book($s->id)->assertStatus(422);
    }

    public function test_with_several_specialists_the_customer_must_choose_and_each_has_own_calendar(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $a = Specialist::create(['name' => 'د. أحمد']);
        $b = Specialist::create(['name' => 'د. منى']);
        $off = Specialist::create(['name' => 'متوقف', 'is_active' => false]);
        $this->getJson('/api/specialists')->assertOk()->assertJsonPath('auto', null)->assertJsonCount(2, 'specialists');

        $this->book($s->id)->assertStatus(422)->assertJsonPath('error', 'SPECIALIST_REQUIRED');
        $this->book($s->id, ['specialist_id' => $off->id])->assertStatus(422)->assertJsonPath('error', 'SPECIALIST_REQUIRED');
        $this->book($s->id, ['specialist_id' => 99999])->assertStatus(422);

        $first = $this->book($s->id, ['specialist_id' => $a->id])->assertCreated();
        $this->assertFalse($this->free($a->id));
        $this->assertTrue($this->free($b->id));                       // the other doctor is still free at 10:00
        $this->book($s->id, ['specialist_id' => $a->id, 'guest_name' => 'Sara', 'guest_phone' => '01099999999'])->assertStatus(422);
        $this->book($s->id, ['specialist_id' => $b->id, 'guest_name' => 'Omar', 'guest_phone' => '01088888888'])->assertCreated();
        $this->assertFalse($this->free($b->id));

        // cancelling frees only that doctor's slot
        $this->deleteJson('/api/guest/bookings/' . $first->json('id'), [], ['X-Guest-Token' => $first->json('guest_token')])->assertOk();
        $this->assertTrue($this->free($a->id));
        $this->assertFalse($this->free($b->id));
    }

    public function test_specialists_of_another_center_are_not_usable(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $other = Center::create(['slug' => 'other', 'name' => 'Other']);
        $foreign = (new Specialist(['name' => 'غريب']))->forceFill(['center_id' => $other->id]);
        $foreign->save();
        Specialist::create(['name' => 'د. أحمد']);
        Specialist::create(['name' => 'د. منى']);
        $this->book($s->id, ['specialist_id' => $foreign->id])->assertStatus(422)->assertJsonPath('error', 'SPECIALIST_REQUIRED');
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
        $s = $this->therapy();
        $this->app['auth']->forgetGuards();
        $this->book($s->id)->assertCreated();
        Sanctum::actingAs($this->admin());
        $this->deleteJson("/api/admin/specialists/$id")->assertStatus(422)->assertJsonPath('error', 'HAS_UPCOMING_BOOKINGS');
        Booking::query()->update(['status' => 'cancelled']);
        $this->deleteJson("/api/admin/specialists/$id")->assertOk();
    }
}
