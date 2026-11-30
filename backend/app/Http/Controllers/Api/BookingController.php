<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Services\ScheduleService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class BookingController extends Controller
{
    public function __construct(
        private readonly ScheduleService $scheduleService
    ) {}

    // ── GET /api/bookings ─────────────────────────────────
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $bookings = $user->isAdmin()
            ? Booking::with(['user:id,name,phone,email,age,weight', 'therapySession'])
                     ->latest()->paginate(20)
            : Booking::with(['therapySession'])
                     ->where('user_id', $user->id)
                     ->latest()->paginate(20);

        return response()->json($bookings);
    }

    // ── GET /api/my-bookings ──────────────────────────────
    public function myBookings(Request $request): JsonResponse
    {
        $bookings = Booking::select([
                'id', 'booking_ref', 'therapy_session_id',
                'appointment_date', 'appointment_start', 'appointment_end',
                'appointment_time', 'status', 'notes', 'created_at',
            ])
            ->with(['therapySession:id,name,name_ar,price,duration_minutes'])
            ->where('user_id', $request->user()->id)
            ->orderByDesc('appointment_date')
            ->orderByDesc('appointment_time')
            ->get();

        return response()->json($bookings);
    }

    // ── POST /api/bookings ────────────────────────────────
public function store(Request $request): JsonResponse
{
$request->merge([
    'blood_thinner' => filter_var(
        $request->blood_thinner,
        FILTER_VALIDATE_BOOLEAN
    )
]);
    $data = $request->validate([
        'therapy_session_id' => 'required|exists:therapy_sessions,id',
        'appointment_date'   => 'required|date|after_or_equal:today',
        'appointment_start'  => 'required|date_format:H:i',
        'notes'              => 'nullable|string|max:500',
        'complaints'         => 'nullable|array|max:30',
        'complaints.*'       => 'string|max:100',
        'conditions'         => 'required|array|max:30',
        'conditions.*'       => 'string|max:100',
        'goals'              => 'required|array|max:30',
        'goals.*'            => 'string|max:100',
        'pain_level'         => 'nullable|string|max:50',
        'injury_location'    => 'nullable|string|max:255',
        'gender'             => 'required|in:male,female',
        'rehab_timing'       => 'nullable|in:before,after',
        'blood_thinner'      => 'required|boolean',
    ], [
        'therapy_session_id.required' => 'جلسة العلاج مطلوبة.',
        'therapy_session_id.exists'   => 'جلسة العلاج غير موجودة.',

        'appointment_date.required'   => 'تاريخ الموعد مطلوب.',
        'appointment_date.date'       => 'تاريخ الموعد غير صالح.',
        'appointment_date.after_or_equal' => 'لا يمكن اختيار تاريخ في الماضي.',

        'appointment_start.required'  => 'وقت بدء الموعد مطلوب.',
        'appointment_start.date_format' => 'صيغة الوقت غير صحيحة.',

        'complaints.required' => 'يجب إدخال الشكاوى.',
        'conditions.required' => 'يجب إدخال الحالات.',
        'goals.required'      => 'يجب إدخال الأهداف.',

        'gender.required'     => 'الجنس مطلوب.',
        'gender.in'           => 'قيمة الجنس غير صحيحة.',

        'rehab_timing.required' => 'وقت التأهيل مطلوب.',
        'rehab_timing.in'       => 'قيمة وقت التأهيل غير صحيحة.',
        'blood_thinner.required' => 'حقل مميعات الدم مطلوب.',
    ]);


    $session = \App\Models\TherapySession::findOrFail($data['therapy_session_id']);
    $duration = $session->duration_minutes;

    $start = Carbon::createFromFormat('H:i', $data['appointment_start']);
    $end   = $start->copy()->addMinutes($duration);

    $data['appointment_end'] = $end->format('H:i');
    $data['appointment_time'] = $data['appointment_start']; // NOT NULL column, mirrors the start time

    if (!$this->scheduleService->isRangeAvailable(
        $data['appointment_date'],
        $data['appointment_start'],
        $data['appointment_end']
    )) {
        return response()->json([
            'message' => 'الوقت المختار غير متاح، اختر وقت آخر.',
            'error'   => 'TIME_SLOT_NOT_AVAILABLE'
        ], 422);
    }

    $booking = DB::transaction(function () use ($data, $request) {
        $exists = Booking::whereIn('status', ['pending', 'confirmed'])
            ->whereDate('appointment_date', $data['appointment_date'])
            ->where(function ($q) use ($data) {
                $q->where('appointment_start', '<', $data['appointment_end'])
                  ->where('appointment_end',   '>', $data['appointment_start']);
            })
            ->lockForUpdate()
            ->exists();
        if ($exists) {
            return response()->json([
                'message' => 'هذا الموعد محجوز بالفعل.',
                'error'   => 'APPOINTMENT_CONFLICT'
            ], 409);
        }

        return Booking::create([
            ...$data,
            'user_id' => $request->user()->id,
            'status'  => 'pending',
        ]);
    });

    if ($booking instanceof JsonResponse) {
        return $booking;
    }

    return response()->json(
        $booking->load('therapySession'),
        201
    );
}

    // ── GET /api/bookings/{id} ────────────────────────────
    public function show(Request $request, Booking $booking): JsonResponse
    {
        $this->authorize($request->user(), $booking);
        return response()->json($booking->load(['user:id,name,phone,email,age,weight', 'therapySession']));
    }

    // ── PUT /api/bookings/{id} ────────────────────────────
    public function update(Request $request, Booking $booking): JsonResponse
    {
        $this->authorize($request->user(), $booking);

        $data = $request->validate([
            'status' => 'sometimes|in:pending,confirmed,cancelled,completed',
            'notes'  => 'nullable|string|max:500',
        ]);

        // العميل يقدر يلغي حجزه فقط - تغيير الحالة لأي قيمة تانية للأدمن بس
        if (!$request->user()->isAdmin() && isset($data['status'])) {
            if ($data['status'] !== 'cancelled') {
                return response()->json(['message' => 'غير مصرح بتغيير حالة الحجز'], 403);
            }
            if (!in_array($booking->status, ['pending', 'confirmed'])) {
                return response()->json(['message' => 'لا يمكن إلغاء هذا الحجز'], 422);
            }
        }

        $booking->update($data);
        return response()->json($booking->load('therapySession'));
    }

    // ── DELETE /api/bookings/{id} ─────────────────────────
    public function destroy(Request $request, Booking $booking): JsonResponse
    {
        $this->authorize($request->user(), $booking);

        // العميل يقدر يلغي فقط لو pending أو confirmed
        if (!$request->user()->isAdmin()) {
            if (!in_array($booking->status, ['pending', 'confirmed'])) {
                return response()->json(['message' => 'لا يمكن إلغاء هذا الحجز'], 422);
            }
            $booking->update(['status' => 'cancelled']);
        } else {
            $booking->delete();  // الأدمن يحذف نهائياً
        }

        return response()->json(['message' => 'تم بنجاح']);
    }

    // ─────────────────────────────────────────────────────
    private function authorize($user, Booking $booking): void
    {
        if (!$user->isAdmin() && $booking->user_id !== $user->id) {
            abort(403, 'غير مصرح');
        }
    }
}
