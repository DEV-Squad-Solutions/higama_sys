<?php

namespace Tests\Feature\Api;

use Carbon\Carbon;

class BatchSlotsTest extends ApiTestCase
{
    public function test_batch_and_single_day_slots_agree_when_a_booking_exists(): void
    {
        $this->openWeek();
        $date = Carbon::now()->addDays(3)->toDateString();
        $svc = $this->therapy();
        $this->booking($this->admin(), $svc, ['status' => 'confirmed']); // 10:00-11:00 on $date

        $one = $this->getJson("/api/slots?date=$date&therapy_session_id={$svc->id}")->json('slots');
        $batch = $this->postJson('/api/slots/batch', ['dates' => [$date], 'therapy_session_id' => $svc->id])->json($date);

        $free = fn ($l) => collect($l)->where('is_available', true)->pluck('start_time')->values()->all();
        $this->assertNotContains('10:00', $free($one));
        $this->assertNotContains('10:00', $free($batch));
        $this->assertSame($free($one), $free($batch));
    }
}
