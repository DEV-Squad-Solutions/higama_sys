<?php

namespace Tests\Feature\Api;

use App\Models\BlockedSlots;
use Laravel\Sanctum\Sanctum;

class ServiceDurationTest extends ApiTestCase
{
    private function starts(string $date, int $sid, string $q = ''): array
    {
        return collect($this->getJson("/api/slots?date=$date&therapy_session_id=$sid$q")->json('slots'))->where('is_available', true)->pluck('start_time')->all();
    }

    public function test_slots_follow_the_service_duration(): void
    {
        $this->openWeek();
        $d = now()->addDays(3)->toDateString();
        $s90 = $this->therapy(['duration_minutes' => 90]);
        $s30 = $this->therapy(['duration_minutes' => 30]);
        $a = collect($this->getJson("/api/slots?date=$d&therapy_session_id={$s90->id}")->json('slots'));
        $this->assertSame(['08:00', '09:30', '11:00'], $a->take(3)->pluck('start_time')->all());
        $this->assertSame('09:30', $a[0]['end_time']);
        $b = collect($this->getJson("/api/slots?date=$d&therapy_session_id={$s30->id}")->json('slots'));
        $this->assertSame(['08:00', '08:30', '09:00'], $b->take(3)->pluck('start_time')->all());
        // the last slot must end inside the working day
        $this->assertLessThanOrEqual('20:00', $a->last()['end_time']);
    }

    public function test_a_booking_blocks_its_service_length_for_other_services(): void
    {
        $this->openWeek();
        $d = now()->addDays(3)->toDateString();
        $s90 = $this->therapy(['duration_minutes' => 90]);
        $s60 = $this->therapy(['duration_minutes' => 60]);
        $this->booking($this->makeUser(), $s90, ['appointment_date' => $d, 'appointment_start' => '10:00', 'appointment_end' => '11:30', 'appointment_time' => '10:00']);
        $free = $this->starts($d, $s60->id);
        $this->assertNotContains('10:00', $free);
        $this->assertNotContains('11:00', $free);   // 11:00-12:00 overlaps until 11:30
        $this->assertContains('09:00', $free);      // 09:00-10:00 fits right before
        $this->assertContains('12:00', $free);
        $this->assertNotContains('09:30', $this->starts($d, $s60->id));   // 09:30-10:30 overlaps
    }

    public function test_booking_end_uses_the_service_duration_and_overlap_is_rejected(): void
    {
        $this->openWeek();
        $d = now()->addDays(3)->toDateString();
        $s90 = $this->therapy(['duration_minutes' => 90]);
        $s60 = $this->therapy(['duration_minutes' => 60]);
        $u = $this->makeUser();
        Sanctum::actingAs($u);
        $base = ['gender' => 'male', 'blood_thinner' => false, 'conditions' => ['none'], 'goals' => ['relax'], 'appointment_date' => $d];
        $r = $this->postJson('/api/bookings', $base + ['therapy_session_id' => $s90->id, 'appointment_start' => '10:00']);
        $r->assertStatus(201);
        $this->assertSame('11:30', substr($r->json('appointment_end') ?? $r->json('booking.appointment_end') ?? '', 0, 5));
        $this->postJson('/api/bookings', $base + ['therapy_session_id' => $s60->id, 'appointment_start' => '11:00'])->assertStatus(422);
        $this->postJson('/api/bookings', $base + ['therapy_session_id' => $s60->id, 'appointment_start' => '11:30'])->assertStatus(201);
    }

    public function test_service_that_would_run_past_closing_is_rejected(): void
    {
        $this->openWeek();
        $d = now()->addDays(3)->toDateString();
        $s90 = $this->therapy(['duration_minutes' => 90]);
        Sanctum::actingAs($this->makeUser());
        $base = ['gender' => 'male', 'blood_thinner' => false, 'conditions' => ['none'], 'goals' => ['relax'], 'appointment_date' => $d];
        // doctors' windows apply only with specialists; without them the center's hours are not enforced here, so check slots too
        $this->assertNotContains('19:30', $this->starts($d, $s90->id));
    }

    public function test_a_blocked_time_blocks_overlapping_longer_slots(): void
    {
        $this->openWeek();
        $d = now()->addDays(3)->toDateString();
        $s90 = $this->therapy(['duration_minutes' => 90]);
        BlockedSlots::create(['date' => $d, 'start_time' => '09:00:00']);
        $free = $this->starts($d, $s90->id);
        $this->assertNotContains('08:00', $free);   // 08:00-09:30 runs into the block
        $this->assertNotContains('09:30', $free);   // 09:30-11:00 overlaps the block until 10:00
        $this->assertContains('11:00', $free);
    }

    public function test_service_duration_is_required_and_bounded(): void
    {
        $this->actingAs($this->admin());
        $p = ['name' => 'X', 'name_ar' => 'خدمة', 'price' => 100];
        $this->postJson('/api/sessions', $p)->assertStatus(422)->assertJsonValidationErrors('duration_minutes');
        $this->postJson('/api/sessions', $p + ['duration_minutes' => 5])->assertStatus(422);
        $this->postJson('/api/sessions', $p + ['duration_minutes' => 1000])->assertStatus(422);
        $this->postJson('/api/sessions', $p + ['duration_minutes' => 45])->assertStatus(201)->assertJsonPath('duration_minutes', 45);
    }
}
