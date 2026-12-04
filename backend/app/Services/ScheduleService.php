<?php

namespace App\Services;

use App\Models\WorkSchedule;
use App\Models\BlockedSlots;
use App\Models\Booking;
use Carbon\Carbon;

class ScheduleService
{
    /** When set, only this specialist's bookings (and bookings with no specialist) block a slot. */
    private ?int $specialist = null;

    /** The booked service's length in minutes. When set it replaces the weekly slot length: slots are this long and block this much of the doctor's time. */
    private ?int $duration = null;

    public function __construct()
    {
    }

    public function forSpecialist(?int $id): static
    {
        $c = clone $this;
        $c->specialist = $id;
        return $c;
    }

    public function forDuration(?int $minutes): static
    {
        $c = clone $this;
        $c->duration = $minutes && $minutes > 0 ? $minutes : null;
        return $c;
    }

    /** The specialist's window for a weekday inside the center window. A specialist with no working hours set is not bookable. */
    private function window(int $dow, string $start, string $end, ?string $date = null): ?array
    {
        if (! $this->specialist) {
            return [$start, $end];
        }
        $sp = \App\Models\Specialist::find($this->specialist);
        if ($date && in_array(substr($date, 0, 10), $sp?->days_off ?? [], true)) {
            return null;   // a day off
        }
        $h = ($sp?->hours ?? [])[(string) $dow] ?? null;
        if (! $h) {
            return null;
        }
        $s = max(substr($start, 0, 5), $h['start']);
        $e = min(substr($end, 0, 5), $h['end']);
        return $s < $e ? [$s, $e] : null;
    }

    /** Who the weekday of this date is for: 'all', 'men' or 'women'. */
    public function audienceFor(string $date): string
    {
        return WorkSchedule::where('day_of_week', Carbon::parse($date)->dayOfWeek)->where('is_active', true)->value('audience') ?: 'all';
    }

    /** Can a client of this gender ('male'|'female') book on this date? */
    public function allowsGender(string $date, ?string $gender): bool
    {
        $a = $this->audienceFor($date);
        return $a === 'all' || ($a === 'men' && $gender === 'male') || ($a === 'women' && $gender === 'female');
    }

    private function activeSpecialists()
    {
        return \App\Models\Specialist::active()->orderBy('sort_order')->orderBy('id')->get(['id', 'name', 'hours']);
    }

    /** A time is free when at least one specialist works and is free then; it carries who will be there. */
    private function merge($specialists, callable $get): array
    {
        $out = [];
        $opts = [];
        foreach ($specialists as $sp) {
            foreach ($get($this->forSpecialist($sp->id)) as $date => $slots) {
                foreach ($slots as $slot) {
                    $k = $slot['start_time'];
                    if ($slot['is_available']) { $opts[$date][$k][] = ['id' => $sp->id, 'name' => $sp->name]; }   // everyone free at this time, so the customer may choose
                    $cur = $out[$date][$k] ?? null;
                    if (! $cur) {
                        $out[$date][$k] = $slot + ['specialist_id' => $slot['is_available'] ? $sp->id : null, 'specialist_name' => $slot['is_available'] ? $sp->name : null];
                    } elseif (! $cur['is_available'] && $slot['is_available']) {
                        $out[$date][$k] = $slot + ['specialist_id' => $sp->id, 'specialist_name' => $sp->name];
                    }
                }
            }
        }
        foreach ($out as $date => $m) {
            foreach ($m as $k => $slot) { $out[$date][$k]['specialists'] = $opts[$date][$k] ?? []; }
            $m = $out[$date];
            ksort($m);
            $out[$date] = array_values($m);
        }
        return $out;
    }

    private function activeBookings()
    {
        $q = Booking::whereIn('status', ['pending', 'confirmed']);
        if ($this->specialist) {
            $q->where(fn ($w) => $w->whereNull('specialist_id')->orWhere('specialist_id', $this->specialist));
        }
        return $q;
    }

    /**
     * جميع المواعيد ليوم محدد
     */
    public function getSlotsForDate(string $date): array
    {
        if ($this->specialist === null && ($ids = $this->activeSpecialists())->isNotEmpty()) {
            return $this->merge($ids, fn ($svc) => [$date => $svc->getSlotsForDate($date)])[$date] ?? [];
        }
        $carbon = Carbon::parse($date);

        $schedule = WorkSchedule::where('day_of_week', $carbon->dayOfWeek)
            ->where('is_active', true)
            ->first();

        if (!$schedule) {
            return [];
        }

        $win = $this->window($carbon->dayOfWeek, $schedule->start_time, $schedule->end_time, $date);
        if (! $win) {
            return [];
        }
        $schedule = (object) ['start_time' => $win[0], 'end_time' => $win[1], 'slot_duration' => $this->duration ?? $schedule->slot_duration, 'block_len' => $schedule->slot_duration, 'audience' => $schedule->audience ?? 'all'];

        $blocked = BlockedSlots::where('date', $date)->get();
        $bookings = $this->activeBookings()
            ->whereDate('appointment_date', $date)
            ->get(['appointment_start', 'appointment_end']);

        return $this->buildSlotsForDate($date, $schedule, $blocked, $bookings);
    }

    /**
     * بناء المواعيد من بيانات مجلوبة مسبقاً (بدون queries إضافية)
     */
    private function buildSlotsForDate(string $date, $schedule, $blocked, $bookings): array
    {
        if ($blocked->contains(fn($b) => $b->start_time === null)) {
            return [];
        }

        // A block names a start time; it holds one weekly slot length from there.
        $blockLen = (int) ($schedule->block_len ?? $schedule->slot_duration);
        $blockedTimes = $blocked
            ->filter(fn($b) => $b->start_time !== null)
            ->map(fn($b) => [substr($b->start_time, 0, 5), date('H:i', strtotime(substr($b->start_time, 0, 5)) + $blockLen * 60)])
            ->values()
            ->toArray();

        $slots = $this->generateTimeSlots(
            $schedule->start_time,
            $schedule->end_time,
            $schedule->slot_duration
        );

        return collect($slots)
            ->map(function ($slot) use ($date, $blockedTimes, $bookings, $schedule) {
                return [
                    'date' => $date,
                    'audience' => $schedule->audience ?? 'all',
                    'start_time' => $slot['start'],
                    'end_time' => $slot['end'],
                    'is_available' => !$this->isPast($date, $slot['start']) && !$this->isOverlapping(
                        $slot['start'],
                        $slot['end'],
                        $blockedTimes,
                        $bookings
                    ),
                ];
            })
            ->values()
            ->toArray();
    }

    /**
     * المواعيد المتاحة فقط
     */
    public function getAvailableSlotsForDate(string $date): array
    {
        return array_values(
            array_filter(
                $this->getSlotsForDate($date),
                fn($slot) => $slot['is_available']
            )
        );
    }

    /**
     * التحقق من توفر Slot محدد
     */
    public function isSlotAvailable(
        string $date,
        string $startTime
    ): bool {
        return collect($this->getSlotsForDate($date))
            ->contains(function ($slot) use ($startTime) {
                return $slot['start_time'] === $startTime
                    && $slot['is_available'];
            });
    }

    /**
     * جلب Slots لعدة أيام
     */
    public function getSlotsForDates(array $dates): array
    {
        if (empty($dates)) {
            return [];
        }
        if ($this->specialist === null && ($ids = $this->activeSpecialists())->isNotEmpty()) {
            return $this->merge($ids, fn ($svc) => $svc->getSlotsForDates($dates));
        }

        // ── جلب كل البيانات بثلاث استعلامات فقط بدل N+1 ───
        $schedules = WorkSchedule::where('is_active', true)
            ->get()
            ->keyBy('day_of_week');

        $blockedByDate = BlockedSlots::whereIn('date', $dates)
            ->get()
            ->groupBy('date');

        $bookingsByDate = $this->activeBookings()
            // whereDate per day: on SQLite the column holds "YYYY-MM-DD 00:00:00", so a plain whereIn on date strings would miss every booking.
            ->where(function ($w) use ($dates) { foreach ($dates as $d) { $w->orWhereDate('appointment_date', $d); } })
            ->get(['appointment_date', 'appointment_start', 'appointment_end'])
            ->groupBy(fn($b) => $b->appointment_date instanceof \Carbon\Carbon
                ? $b->appointment_date->toDateString()
                : (string) $b->appointment_date);

        $result = [];

        foreach ($dates as $date) {
            $dayOfWeek = Carbon::parse($date)->dayOfWeek;
            $schedule = $schedules->get($dayOfWeek);

            if (!$schedule) {
                continue;
            }
            $win = $this->window($dayOfWeek, $schedule->start_time, $schedule->end_time, $date);
            if (! $win) {
                continue;
            }
            $schedule = (object) ['start_time' => $win[0], 'end_time' => $win[1], 'slot_duration' => $this->duration ?? $schedule->slot_duration, 'block_len' => $schedule->slot_duration, 'audience' => $schedule->audience ?? 'all'];

            $slots = $this->buildSlotsForDate(
                $date,
                $schedule,
                $blockedByDate->get($date, collect()),
                $bookingsByDate->get($date, collect())
            );

            if (!empty($slots)) {
                $result[$date] = $slots;
            }
        }

        return $result;
    }

    /**
     * إنشاء Slots حسب مدة الجلسة
     */
    private function generateTimeSlots(
        string $start,
        string $end,
        int $duration = 60
    ): array {
        $slots = [];

        $current = strtotime($start);
        $endTime = strtotime($end);

        while ($current < $endTime) {
            $next = strtotime("+{$duration} minutes", $current);

            if ($next > $endTime) {
                break;
            }

            $slots[] = [
                'start' => date('H:i', $current),
                'end' => date('H:i', $next),
            ];

            $current = $next;
        }

        return $slots;
    }

    /**
     * التحقق من وجود تداخل
     */
    private function isOverlapping(
        string $slotStart,
        string $slotEnd,
        array $blockedTimes,
        $bookings
    ): bool {

        foreach ($blockedTimes as [$bs, $be]) {
            if ($slotStart < $be && $slotEnd > $bs) {
                return true;
            }
        }

        $slotStartTs = strtotime($slotStart);
        $slotEndTs = strtotime($slotEnd);

        foreach ($bookings as $booking) {

            $bookingStartTs = strtotime($booking->appointment_start);
            $bookingEndTs = strtotime($booking->appointment_end);

            if (
                $slotStartTs < $bookingEndTs &&
                $slotEndTs > $bookingStartTs
            ) {
                return true;
            }
        }

        return false;
    }

    /**
     * التحقق من توفر فترة زمنية كاملة
     */
    /** A time that has already started (center local time) can't be booked. */
    private function isPast(string $date, string $start): bool
    {
        $tz = config('app.business_timezone', 'Africa/Cairo');
        return Carbon::parse($date.' '.substr($start, 0, 5), $tz)->isPast();
    }

    public function isRangeAvailable(
        string $date,
        string $start,
        string $end
    ): bool {

        $startTs = strtotime($start);
        $endTs = strtotime($end);

        if ($this->isPast($date, $start)) {
            return false;
        }

        if ($this->specialist) {
            $sched = WorkSchedule::where('day_of_week', Carbon::parse($date)->dayOfWeek)->where('is_active', true)->first();
            $win = $sched ? $this->window(Carbon::parse($date)->dayOfWeek, $sched->start_time, $sched->end_time, $date) : null;
            if (! $win || substr($start, 0, 5) < $win[0] || substr($end, 0, 5) > $win[1]) {
                return false;
            }
        }

        $blocked = BlockedSlots::where('date', $date)->get();
        if ($blocked->contains(fn($b) => $b->start_time === null)) {
            return false;
        }
        $base = (int) (WorkSchedule::where('day_of_week', Carbon::parse($date)->dayOfWeek)->where('is_active', true)->value('slot_duration') ?: 60);
        foreach ($blocked as $b) {
            $bs = substr($b->start_time, 0, 5);
            $be = date('H:i', strtotime($bs) + $base * 60);
            if (substr($start, 0, 5) < $be && substr($end, 0, 5) > $bs) {
                return false;
            }
        }

        $bookings = $this->activeBookings()
            ->whereDate('appointment_date', $date)
            ->get([
                'appointment_start',
                'appointment_end'
            ]);

        foreach ($bookings as $booking) {

            $bookingStartTs = strtotime($booking->appointment_start);
            $bookingEndTs = strtotime($booking->appointment_end);

            if (
                $startTs < $bookingEndTs &&
                $endTs > $bookingStartTs
            ) {
                return false;
            }
        }

        return true;
    }
}
