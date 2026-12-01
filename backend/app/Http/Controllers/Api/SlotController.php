<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ScheduleService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class SlotController extends Controller
{
    public function __construct(
        private readonly ScheduleService $scheduleService
    ) {}

    /**
     * GET /api/slots?date=2025-06-25
     * يرجع كل المواعيد (متاح + محجوز) ليوم واحد
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'date' => 'required|date|after_or_equal:today',
            'specialist_id' => 'nullable|integer',
            'therapy_session_id' => 'nullable|integer',
        ]);

        $slots = $this->scheduleService->forSpecialist($this->specialist($request))->forDuration($this->duration($request))->getSlotsForDate($request->date);

        return response()->json([
            'date'      => $request->date,
            'slots'     => $slots,
            'available' => collect($slots)->where('is_available', true)->count(),
            'booked'    => collect($slots)->where('is_available', false)->count(),
        ]);
    }

    /**
     * POST /api/slots/batch
     * يرجع مواعيد أيام متعددة دفعة واحدة
     * body: { dates: ["2025-06-25", "2025-06-27", "2025-06-30"] }
     */
    public function batch(Request $request): JsonResponse
    {
        $request->validate([
            'dates'   => 'required|array|min:1|max:31',
            'dates.*' => 'date|after_or_equal:today',
            'specialist_id' => 'nullable|integer',
            'therapy_session_id' => 'nullable|integer',
        ]);

        $data = $this->scheduleService->forSpecialist($this->specialist($request))->forDuration($this->duration($request))->getSlotsForDates($request->dates);

        return response()->json($data);
    }

    /** The specialist whose calendar is asked for. Only an explicit, active one of this center's specialists counts; otherwise all specialists are merged. */
    private function specialist(Request $request): ?int
    {
        $ids = \App\Models\Specialist::active()->pluck('id');
        if ($request->filled('specialist_id') && $ids->contains((int) $request->specialist_id)) return (int) $request->specialist_id;
        return null;
    }

    /** Length of the service being booked (minutes), from this center's own services only. */
    private function duration(Request $request): ?int
    {
        if (! $request->filled('therapy_session_id')) return null;
        return \App\Models\TherapySession::whereKey((int) $request->therapy_session_id)->value('duration_minutes') ?: null;
    }
}
