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

    public function __construct()
    {
        Booking::releaseExpiredPayments();
    }

    public function forSpecialist(?int $id): static
    {
        $c = clone $this;
        $c->specialist = $id;
        return $c;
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
        $carbon = Carbon::parse($date);

        $schedule = WorkSchedule::where('day_of_week', $carbon->dayOfWeek)
            ->where('is_active', true)
            ->first();

        if (!$schedule) {
            return [];
        }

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

        $blockedTimes = $blocked
            ->filter(fn($b) => $b->start_time !== null)
            ->pluck('start_time')
            ->map(fn($time) => substr($time, 0, 5))
            ->toArray();

        $slots = $this->generateTimeSlots(
            $schedule->start_time,
            $schedule->end_time,
            $schedule->slot_duration
        );

        return collect($slots)
            ->map(function ($slot) use ($date, $blockedTimes, $bookings) {
                return [
                    'date' => $date,
                    'start_time' => $slot['start'],
                    'end_time' => $slot['end'],
                    'is_available' => !$this->isOverlapping(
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

        // ── جلب كل البيانات بثلاث استعلامات فقط بدل N+1 ───
        $schedules = WorkSchedule::where('is_active', true)
            ->get()
            ->keyBy('day_of_week');

        $blockedByDate = BlockedSlots::whereIn('date', $dates)
            ->get()
            ->groupBy('date');

        $bookingsByDate = $this->activeBookings()
            ->whereIn('appointment_date', $dates)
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

        if (in_array($slotStart, $blockedTimes)) {
            return true;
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
    public function isRangeAvailable(
        string $date,
        string $start,
        string $end
    ): bool {

        $startTs = strtotime($start);
        $endTs = strtotime($end);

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
