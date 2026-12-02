<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\WorkSchedule;
use Laravel\Sanctum\Sanctum;

class GenderDaysTest extends ApiTestCase
{
    private function body(string $date, string $gender, $s): array
    {
        return ['therapy_session_id' => $s->id, 'appointment_date' => $date, 'appointment_start' => '10:00', 'conditions' => ['none'], 'goals' => ['relax'],
            'gender' => $gender, 'blood_thinner' => false, 'guest_name' => 'Ali', 'guest_phone' => '01012345678'];
    }

    /** Next date that falls on this weekday (0=Sunday), at least 2 days ahead. */
    private function next(int $dow): string
    {
        $d = now()->addDays(2);
        while ($d->dayOfWeek !== $dow) $d->addDay();
        return $d->toDateString();
    }

    public function test_default_is_for_everyone_and_slots_carry_the_audience(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $date = $this->next(1);
        $this->getJson("/api/slots?date=$date")->assertOk()->assertJsonPath('slots.0.audience', 'all');
        $this->postJson('/api/bookings/guest', $this->body($date, 'male', $s))->assertCreated();
    }

    public function test_men_day_rejects_women_and_women_day_rejects_men(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        WorkSchedule::where('day_of_week', 1)->update(['audience' => 'men']);
        WorkSchedule::where('day_of_week', 2)->update(['audience' => 'women']);
        $mon = $this->next(1); $tue = $this->next(2);

        $this->getJson("/api/slots?date=$mon")->assertJsonPath('slots.0.audience', 'men');
        $this->postJson('/api/bookings/guest', $this->body($mon, 'female', $s))->assertStatus(422)->assertJsonPath('error', 'DAY_NOT_FOR_GENDER')->assertJsonPath('audience', 'men');
        $this->postJson('/api/bookings/guest', $this->body($mon, 'male', $s))->assertCreated();
        $this->postJson('/api/bookings/guest', $this->body($tue, 'male', $s))->assertStatus(422)->assertJsonPath('error', 'DAY_NOT_FOR_GENDER');
        $this->postJson('/api/bookings/guest', $this->body($tue, 'female', $s))->assertCreated();
        $this->assertSame(2, Booking::count());   // the rejected ones left nothing behind
    }

    public function test_logged_in_clients_are_held_to_the_same_rule(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        WorkSchedule::where('day_of_week', 3)->update(['audience' => 'women']);
        Sanctum::actingAs($this->makeUser('customer'));
        $b = $this->body($this->next(3), 'male', $s); unset($b['guest_name'], $b['guest_phone']);
        $this->postJson('/api/bookings', $b)->assertStatus(422)->assertJsonPath('error', 'DAY_NOT_FOR_GENDER');
    }

    public function test_admin_sets_audience_per_day_and_it_is_validated(): void
    {
        $this->openWeek();
        Sanctum::actingAs($this->admin());
        $row = ['day_of_week' => 4, 'start_time' => '09:00', 'end_time' => '18:00', 'slot_duration' => 60, 'is_active' => true];
        $this->putJson('/api/admin/work-schedule', ['schedules' => [$row + ['audience' => 'women']]])->assertOk();
        $this->assertSame('women', WorkSchedule::where('day_of_week', 4)->value('audience'));
        $this->putJson('/api/admin/work-schedule', ['schedules' => [$row + ['audience' => 'kids']]])->assertStatus(422);
        // an older client that does not send audience keeps what is set
        $this->putJson('/api/admin/work-schedule', ['schedules' => [$row]])->assertOk();
        $this->assertSame('women', WorkSchedule::where('day_of_week', 4)->value('audience'));
        $this->getJson('/api/admin/work-schedule')->assertOk()->assertJsonFragment(['audience' => 'women']);
    }
}
