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

        $scope = $request->query('scope');
        $search = trim((string) $request->query('q', ''));
        $bookings = $user->isBookingStaff()
            ? Booking::with(['user:id,name,phone,email,age,weight', 'therapySession', 'specialist:id,name,title'])
                     ->when($request->filled('date') && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $request->query('date')), fn ($q) => $q->whereDate('appointment_date', $request->query('date')))   // one picked day
                     ->when($request->filled('status') && in_array($request->query('status'), ['pending', 'confirmed', 'completed', 'cancelled'], true), fn ($q) => $q->where('status', $request->query('status')))
                     ->when($request->query('payment') === 'paid', fn ($q) => $q->where('payment_status', 'paid'))
                     ->when($request->query('payment') === 'center', fn ($q) => $q->where('payment_method', 'center'))
                     ->when($request->query('payment') === 'unpaid', fn ($q) => $q->where('payment_status', '!=', 'paid'))
                     ->when($search !== '', function ($q) use ($search) {   // client name, phone or booking ref
                         $like = '%' . str_replace(['%', '_'], ['\%', '\_'], $search) . '%';
                         $q->where(function ($w) use ($like) {
                             $w->where('booking_ref', 'like', $like)
                               ->orWhere('guest_name', 'like', $like)
                               ->orWhere('guest_phone', 'like', $like)
                               ->orWhereHas('user', fn ($u) => $u->where('name', 'like', $like)->orWhere('phone', 'like', $like));
                         });
                     })
                     ->when($user->role === 'specialist' || $request->boolean('mine'), fn ($q) => $q->where('specialist_id', $this->mySpecialistId($user) ?: 0))   // a specialist sees only his own bookings
                     ->when($user->role !== 'specialist' && $request->filled('specialist_id'), fn ($q) => $q->where('specialist_id', (int) $request->query('specialist_id')))   // admin / super admin looking at one doctor's list
                     ->when($scope === 'today', fn ($q) => $q->whereDate('appointment_date', now()->toDateString())->orderBy('appointment_start'))
                     ->when($scope === 'upcoming', fn ($q) => $q->whereIn('status', ['pending', 'confirmed'])->where(fn ($w) => $w->whereDate('appointment_date', '>', now()->toDateString())->orWhere(fn ($x) => $x->whereDate('appointment_date', now()->toDateString())->where('appointment_start', '>=', now()->format('H:i:s'))))->orderBy('appointment_date')->orderBy('appointment_start'))   // upcoming from this moment, nearest first
                     ->when($scope === 'past', fn ($q) => $q->whereDate('appointment_date', '<', now()->toDateString())->orderByDesc('appointment_date'))
                     ->when(! in_array($scope, ['today', 'upcoming', 'past'], true), fn ($q) => $q->latest())
                     ->paginate(20)
            : Booking::with(['therapySession'])
                     ->ownedBy($user)
                     ->latest()->paginate(20);

        return response()->json($bookings);
    }

    // ── GET /api/my-bookings ──────────────────────────────
    public function myBookings(Request $request): JsonResponse
    {
        Booking::sendDueConfirmReminders();
        $bookings = Booking::select([
                'id', 'booking_ref', 'therapy_session_id',
                'appointment_date', 'appointment_start', 'appointment_end',
                'appointment_time', 'status', 'notes', 'created_at', 'specialist_id', 'confirm_expires_at', 'email_confirmed_at', 'proof_uploaded_at',
            ])
            ->with(['therapySession:id,name,name_ar,price,duration_minutes', 'specialist:id,name,title', 'feedback:id,booking_id,rating,comment'])
            ->ownedBy($request->user())
            ->orderByDesc('appointment_date')
            ->orderByDesc('appointment_time')
            ->get();

        return response()->json($bookings);
    }

    // ── POST /api/bookings ────────────────────────────────
public function store(Request $request): JsonResponse
{
$user = auth('sanctum')->user();
$staffMade = $user && $user->isBookingStaff() && $request->filled('guest_phone');   // staff booking for a client at the desk: no deposit
// An admin or specialist adds a booking for a client by sending the client's name and phone: it is stored like a guest booking.
if ($user && $user->isBookingStaff() && $request->filled('guest_phone')) $user = null;
$request->merge([
    'blood_thinner' => filter_var(
        $request->blood_thinner,
        FILTER_VALIDATE_BOOLEAN
    )
]);
    if ($user && config('app.require_email_verification') && $user->email && ! $user->email_verified_at) {
        return response()->json(['message' => 'أكّد إيميلك الأول عشان تحجز. بعتنالك رابط التأكيد.', 'error' => 'EMAIL_NOT_VERIFIED'], 403);
    }
    $guest = ! $user;
    if ($guest) $request->merge(['guest_phone' => \App\Support\Phone::normalize($request->input('guest_phone'))]);
    $data = $request->validate([
        'guest_name'         => $guest ? 'required|string|min:2|max:255' : 'prohibited',
        'guest_phone'        => $guest ? ['required', 'string', 'max:20', new \App\Rules\EgyptianPhone()] : 'prohibited',
        'guest_email'        => $guest ? 'nullable|email|max:190' : 'prohibited',
        'therapy_session_id' => ['required', \Illuminate\Validation\Rule::exists('therapy_sessions', 'id')->where('center_id', app(\App\Support\CurrentCenter::class)->id() ?? \App\Models\Center::default()->id)],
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
        'payment_method'     => 'nullable|in:center,online',
        'return_base'        => 'nullable|string|max:300',
        'specialist_id'      => 'nullable|integer',
        'payment_channel'    => 'nullable|required_if:payment_method,online|in:card,wallet,instapay',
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


    \App\Models\Booking::releaseExpiredPayments();
    $session = \App\Models\TherapySession::findOrFail($data['therapy_session_id']);
    $online = ($data['payment_method'] ?? 'center') === 'online';
    $channel = $data['payment_channel'] ?? null;
    // A center with a booking deposit takes the deposit by wallet (Vodafone Cash) before the booking counts. Not skippable by API clients.
    $depositSet = \App\Models\CenterPaymentSetting::forCenter((app(\App\Support\CurrentCenter::class)->get() ?? \App\Models\Center::default())->id);
    $depAmt = $depositSet->depositFor($session);
    $isDeposit = ! $staffMade && $depositSet->depositActive() && $depAmt > 0;
    $payAmount = $session->price;
    if ($isDeposit) {
        $online = true; $channel = 'wallet';
        $payAmount = $depAmt;
    }
    $returnBase = $data['return_base'] ?? null;
    unset($data['payment_method'], $data['payment_channel'], $data['return_base']);
    $pay = null;
    if ($online) {
        $center = app(\App\Support\CurrentCenter::class)->get() ?? \App\Models\Center::default();
        $pay = \App\Models\CenterPaymentSetting::forCenter($center->id);
        if (! in_array($channel, $pay->onlineChannels(), true)) {
            return response()->json(['message' => 'طريقة الدفع دي مش متاحة في المركز ده.', 'error' => 'PAYMENT_METHOD_UNAVAILABLE'], 422);
        }
        if (! $isDeposit && (float) $session->price <= 0) {
            return response()->json(['message' => 'الخدمة دي سعرها مش محدد، ادفع في المركز.', 'error' => 'NO_PRICE'], 422);
        }
    } elseif (! \App\Models\CenterPaymentSetting::forCenter((app(\App\Support\CurrentCenter::class)->get() ?? \App\Models\Center::default())->id)->pay_at_center
        && \App\Models\CenterPaymentSetting::forCenter((app(\App\Support\CurrentCenter::class)->get() ?? \App\Models\Center::default())->id)->onlineChannels()) {
        return response()->json(['message' => 'المركز ده بيقبل الدفع الأونلاين بس.', 'error' => 'ONLINE_ONLY'], 422);
    }
    $audience = $this->scheduleService->audienceFor($data['appointment_date']);
    if (! $this->scheduleService->allowsGender($data['appointment_date'], $data['gender'])) {
        return response()->json([
            'message' => $audience === 'men' ? 'اليوم ده للرجال فقط. اختر يوم تاني.' : 'اليوم ده للسيدات فقط. اختر يوم تاني.',
            'error'   => 'DAY_NOT_FOR_GENDER', 'audience' => $audience,
        ], 422);
    }
    $duration = $session->duration_minutes;

    $start = Carbon::createFromFormat('H:i', $data['appointment_start']);
    $end   = $start->copy()->addMinutes($duration);

    $data['appointment_end'] = $end->format('H:i');
    $data['appointment_time'] = $data['appointment_start']; // NOT NULL column, mirrors the start time

    // The customer picks a time, not a person: the first specialist who works and is free then is assigned.
    // (An explicit specialist_id is still honoured for API clients.) No specialists in the center = as before.
    $active = \App\Models\Specialist::active()->orderBy('sort_order')->orderBy('id')->pluck('id');
    if ($active->isEmpty()) {
        $data['specialist_id'] = null;
    } else {
        $wanted = $active->contains((int) ($data['specialist_id'] ?? 0)) ? collect([(int) $data['specialist_id']]) : $active;
        $data['specialist_id'] = $wanted->first(fn ($id) => $this->scheduleService->forSpecialist($id)->isRangeAvailable(
            $data['appointment_date'], $data['appointment_start'], $data['appointment_end']
        ));
        if (! $data['specialist_id']) {
            return response()->json(['message' => 'الوقت المختار غير متاح، اختر وقت آخر.', 'error' => 'TIME_SLOT_NOT_AVAILABLE'], 422);
        }
    }

    if (!$this->scheduleService->forSpecialist($data['specialist_id'] ?? null)->isRangeAvailable(
        $data['appointment_date'],
        $data['appointment_start'],
        $data['appointment_end']
    )) {
        return response()->json([
            'message' => 'الوقت المختار غير متاح، اختر وقت آخر.',
            'error'   => 'TIME_SLOT_NOT_AVAILABLE'
        ], 422);
    }

    $guestToken = $guest ? \Illuminate\Support\Str::random(40) : null;
    // Email confirmation: the client must press the link we email before the booking counts. Only when the email is set up
    // and we have an address. Desk bookings and deposit-paid bookings are exempt (a person or a payment already vouches for them).
    $confirmTo = null; $confirmToken = null; $holdMin = (int) config('bookings.email_hold_minutes', 60);
    if (! $staffMade && \App\Support\MailSettings::configured()) {
        $confirmTo = $guest ? ($data['guest_email'] ?? null) : ($user->email ?? null);
        if ($online) $holdMin = min($holdMin, (int) config('payments.hold_minutes'));   // deposit bookings: email must come within the payment hold
    }
    $booking = DB::transaction(function () use (&$confirmToken, $confirmTo, $holdMin, $data, $request, $user, $guestToken, $online, $channel, $session, $payAmount, $isDeposit) {
        $exists = Booking::whereIn('status', ['pending', 'confirmed'])
            ->when($data['specialist_id'] ?? null, fn ($q, $sp) => $q->where(fn ($w) => $w->whereNull('specialist_id')->orWhere('specialist_id', $sp)))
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

        $b = new Booking([...$data, 'user_id' => $user?->id, 'status' => 'pending']);
        if ($confirmTo) {
            $confirmToken = \Illuminate\Support\Str::random(40);
            $b->forceFill(['confirm_token_hash' => hash('sha256', $confirmToken), 'confirm_expires_at' => now()->addMinutes($holdMin)]);
        }
        $b->save();
        if ($guestToken) {
            $b->forceFill(['guest_token_hash' => hash('sha256', $guestToken)]);
        }
        $b->forceFill(['payment_method' => 'center', 'payment_status' => 'unpaid']);
        if ($online) {
            $b->forceFill(['payment_method' => 'online', 'payment_channel' => $channel, 'payment_status' => 'pending', 'payment_amount' => $payAmount, 'is_deposit' => $isDeposit,
                'payment_session' => \Illuminate\Support\Str::random(40), 'payment_expires_at' => now()->addMinutes(config('payments.hold_minutes'))]);
        }
        $b->save();
        return $b;
    });

    if ($booking instanceof JsonResponse) {
        return $booking;
    }

    $extra = [];
    $center = app(\App\Support\CurrentCenter::class)->get() ?? \App\Models\Center::default();
    if ($confirmTo) {
        try {
            if (! \App\Support\MailSettings::delivers()) throw new \RuntimeException('mail cannot be delivered');
            \App\Support\MailSettings::send($confirmTo, new \App\Mail\BookingConfirmMail($booking, $confirmToken, $center->slug ?? null, $holdMin));
            $extra['confirm_email_sent'] = true;
            $booking->notifyClientConfirm();   // their own devices get a generic nudge; the email carries the details
        } catch (\Throwable $e) {
            // No email, no hold: the booking falls back to the old flow (the center confirms it) and the admins are told now.
            report($e);
            $booking->forceFill(['confirm_token_hash' => null, 'confirm_expires_at' => null])->save();
            $booking->notifyAdmins();
            $extra['confirm_email_failed'] = true;   // the page tells the client plainly that no email went; the booking itself stands
        }
    }
    if ($online) {
        $front = rtrim(config('app.frontend_url'), '/') . ($center->slug ? '/c/' . rawurlencode($center->slug) : '');
        // Send the customer back to the page they came from (guest tokens are kept per page base). Only our own site is accepted.
        if ($returnBase && str_starts_with($returnBase, rtrim(config('app.frontend_url'), '/')) && ! str_contains($returnBase, '@')) {
            $front = rtrim($returnBase, '/');
        }
        try {
            $extra['payment_url'] = app(\App\Services\KashierGateway::class)->createCheckout($booking, $pay, $channel, $front . '/bookings', $front);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Payment checkout failed: ' . $e->getMessage());
            $booking->forceFill(['status' => 'cancelled', 'payment_status' => 'failed'])->save();
            return response()->json(['message' => 'تعذر فتح صفحة الدفع. جرّب تاني أو ادفع في المركز.', 'error' => 'PAYMENT_UNAVAILABLE'], 502);
        }
    }

    return response()->json(
        $booking->load(['therapySession', 'specialist:id,name,title'])->toArray() + ($guestToken ? ['guest_token' => $guestToken] : []) + $extra,
        201
    );
}

    // ── POST /api/bookings/confirm-email (public: the link in the email) ──
    public function confirmEmail(Request $request): JsonResponse
    {
        $d = $request->validate(['b' => 'required|integer', 't' => 'required|string|max:80']);
        Booking::releaseExpiredPayments();
        $b = Booking::withoutGlobalScopes()->find($d['b']);
        if (! $b || ! $b->confirm_token_hash || ! hash_equals($b->confirm_token_hash, hash('sha256', $d['t']))) {
            return response()->json(['message' => 'الرابط غلط أو اتستخدم قبل كده.', 'error' => 'BAD_LINK'], 404);
        }
        if ($b->email_confirmed_at) return response()->json(['ok' => true, 'already' => true, 'booking_ref' => $b->booking_ref, 'confirmed' => $b->status === 'confirmed']);
        if ($b->status !== 'pending') {
            return response()->json(['message' => 'الحجز ده اتلغى لأن مدة التأكيد خلصت. احجز موعد جديد.', 'error' => 'EXPIRED'], 410);
        }
        // The email alone only proves the client's address. A deposit booking also needs the payment before it is confirmed.
        $b->forceFill(['email_confirmed_at' => now(), 'confirm_expires_at' => null])->save();
        $done = $b->settle();
        return response()->json(['ok' => true, 'booking_ref' => $b->booking_ref, 'confirmed' => $done, 'needs_payment' => ! $done && $b->payment_method === 'online' && $b->payment_status !== 'paid']);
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
        if (!$request->user()->isBookingStaff() && isset($data['status'])) {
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
        if (!$request->user()->isBookingStaff()) {
            if (!in_array($booking->status, ['pending', 'confirmed'])) {
                return response()->json(['message' => 'لا يمكن إلغاء هذا الحجز'], 422);
            }
            $booking->update(['status' => 'cancelled']);
        } else {
            abort_unless(in_array($request->user()->role, ['admin', 'super_admin'], true), 403, 'غير مصرح بالحذف');   // soft delete: center/super admin only, hidden and recoverable, audit-logged
            $booking->delete();
        }

        return response()->json(['message' => 'تم بنجاح']);
    }

    // ─────────────────────────────────────────────────────
    private function mySpecialistId($user): ?int
    {
        return \App\Models\Specialist::where('user_id', $user->id)->value('id');
    }

    private function authorize($user, Booking $booking): void
    {
        if (!$user->isBookingStaff() && ! $booking->isOwnedBy($user)) {
            abort(403, 'غير مصرح');
        }
        if ($user->role === 'specialist' && (! $booking->specialist_id || $booking->specialist_id !== $this->mySpecialistId($user))) {
            abort(403, 'غير مصرح');   // a specialist only handles his own bookings
        }
    }

    // ── guests: a random token returned at booking time is the only key ──
    private function guestBooking(Request $request, ?int $id = null)
    {
        $t = (string) $request->header('X-Guest-Token');
        abort_if(strlen($t) < 20, 401, 'غير مصرح');
        $q = Booking::where('guest_token_hash', hash('sha256', $t))->whereNull('user_id');
        return $id ? $q->where('id', $id)->firstOrFail() : $q;
    }

    public function guestBookings(Request $request): JsonResponse
    {
        Booking::sendDueConfirmReminders();
        return response()->json($this->guestBooking($request)
            ->with(['therapySession:id,name,name_ar,price,duration_minutes', 'specialist:id,name,title', 'feedback:id,booking_id,rating,comment'])
            ->orderByDesc('appointment_date')->orderByDesc('appointment_time')->get());
    }

    public function guestCancel(Request $request, int $booking): JsonResponse
    {
        $b = $this->guestBooking($request, $booking);
        abort_unless(in_array($b->status, ['pending', 'confirmed']), 422, 'لا يمكن إلغاء هذا الحجز');
        $b->update(['status' => 'cancelled']);
        return response()->json(['message' => 'تم بنجاح']);
    }

    // ── a client's own booking: details + the few fields a client may change ──
    private const CLIENT_EDITABLE = ['notes', 'complaints', 'conditions', 'goals', 'pain_level', 'injury_location', 'blood_thinner', 'rehab_timing'];

    private function detail(Booking $b): array
    {
        $b->load(['therapySession:id,name,name_ar,price,duration_minutes', 'specialist:id,name,title', 'feedback:id,booking_id,rating,comment']);
        $start = Carbon::parse($b->appointment_date->format('Y-m-d') . ' ' . ($b->appointment_start ?? $b->appointment_time));
        $live = in_array($b->status, ['pending', 'confirmed'], true) && $start->isFuture();
        return $b->only(['id', 'booking_ref', 'status', 'proof_uploaded_at', 'awaiting_email', 'confirm_expires_at', 'appointment_date', 'appointment_start', 'appointment_end', 'notes', 'complaints', 'conditions', 'goals', 'pain_level', 'injury_location', 'rehab_timing', 'blood_thinner', 'gender', 'guest_name', 'guest_phone', 'payment_method', 'payment_status', 'payment_amount', 'is_deposit', 'created_at'])
            + ['therapy_session' => $b->therapySession, 'specialist' => $b->specialist, 'feedback' => $b->feedback, 'editable' => $live, 'cancellable' => $live];
    }

    private function clientUpdate(Request $request, Booking $b): JsonResponse
    {
        $this->abortUnlessLive($b, 'لا يمكن تعديل هذا الحجز');
        if ($request->has('blood_thinner')) $request->merge(['blood_thinner' => filter_var($request->blood_thinner, FILTER_VALIDATE_BOOLEAN)]);
        $d = $request->validate([
            'notes' => 'sometimes|nullable|string|max:500',
            'complaints' => 'sometimes|nullable|array|max:30', 'complaints.*' => 'string|max:100',
            'conditions' => 'sometimes|array|max:30', 'conditions.*' => 'string|max:100',
            'goals' => 'sometimes|array|max:30', 'goals.*' => 'string|max:100',
            'pain_level' => 'sometimes|nullable|string|max:50',
            'injury_location' => 'sometimes|nullable|string|max:255',
            'rehab_timing' => 'sometimes|nullable|in:before,after',
            'blood_thinner' => 'sometimes|boolean',
        ]);
        $b->update(collect($d)->only(self::CLIENT_EDITABLE)->all());
        return response()->json($this->detail($b->fresh()));
    }

    private function abortUnlessLive(Booking $b, string $msg): void
    {
        $start = Carbon::parse($b->appointment_date->format('Y-m-d') . ' ' . ($b->appointment_start ?? $b->appointment_time));
        abort_unless(in_array($b->status, ['pending', 'confirmed'], true) && $start->isFuture(), 422, $msg);
    }

    private function mine(Request $request, int $id): Booking
    {
        return Booking::ownedBy($request->user())->where('id', $id)->firstOrFail();
    }

    public function mineShow(Request $request, int $booking): JsonResponse { return response()->json($this->detail($this->mine($request, $booking))); }

    // ── the client's own "أكّد حجزك" button: the same effect as the link in the email ──
    // A signed-in owner, or the browser that made the booking (its guest token), already proves it is the client.
    public function mineConfirm(Request $request, int $booking): JsonResponse { return $this->confirmAs($this->mine($request, $booking)); }
    public function guestConfirm(Request $request, int $booking): JsonResponse { return $this->confirmAs($this->guestBooking($request, $booking)); }
    // ── Vodafone Cash screenshot: the customer uploads it, the admin looks at it and confirms ──
    public function mineProof(Request $request, int $booking): JsonResponse { return $this->storeProof($request, $this->mine($request, $booking)); }
    public function guestProof(Request $request, int $booking): JsonResponse { return $this->storeProof($request, $this->guestBooking($request, $booking)); }

    private function storeProof(Request $request, Booking $b): JsonResponse
    {
        abort_unless(in_array($b->status, ['pending', 'confirmed'], true), 422, 'الحجز ده مش شغّال.');
        $request->validate(['proof' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:6144']], [
            'proof.required' => 'اختار صورة التحويل.', 'proof.image' => 'لازم تكون صورة.', 'proof.mimes' => 'الصورة لازم تكون JPG أو PNG أو WEBP.', 'proof.max' => 'الصورة أكبر من 6 ميجا. صغّرها وجرّب تاني.', 'proof.uploaded' => 'الصورة ما اترفعتش. جرّب تاني.',
        ]);
        $f = $request->file('proof');
        $path = $f->storeAs('proofs', \Illuminate\Support\Str::random(40) . '.' . ($f->guessExtension() ?: 'jpg'), 'local');
        abort_unless($path, 500, 'تعذر حفظ الصورة.');
        $old = $b->proof_path;
        $b->forceFill(['proof_path' => $path, 'proof_uploaded_at' => now()])->save();
        if ($old) \Illuminate\Support\Facades\Storage::disk('local')->delete($old);
        try { $b->notifyAdmins(); } catch (\Throwable $e) { report($e); }
        return response()->json(['ok' => true, 'proof_uploaded_at' => $b->proof_uploaded_at, 'status' => $b->status]);
    }

    /** Admin only: streams the screenshot. The file is never reachable by a public URL. */
    public function proof(int $booking)
    {
        $b = Booking::findOrFail($booking);
        abort_unless($b->proof_path && \Illuminate\Support\Facades\Storage::disk('local')->exists($b->proof_path), 404, 'مفيش صورة.');
        return \Illuminate\Support\Facades\Storage::disk('local')->response($b->proof_path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function mineResend(Request $request, int $booking): JsonResponse { return $this->resendAs($this->mine($request, $booking)); }
    public function guestResend(Request $request, int $booking): JsonResponse { return $this->resendAs($this->guestBooking($request, $booking)); }

    private function confirmAs(Booking $b): JsonResponse
    {
        Booking::releaseExpiredPayments();
        $b->refresh();
        if ($b->email_confirmed_at) {
            return response()->json(['ok' => true, 'already' => true, 'booking_ref' => $b->booking_ref, 'confirmed' => $b->status === 'confirmed']);
        }
        if ($b->status !== 'pending' || ! $b->awaiting_email) {
            return response()->json(['message' => 'الحجز ده مش بانتظار تأكيد. لو المدة خلصت احجز موعد جديد.', 'error' => 'EXPIRED'], 410);
        }
        $b->forceFill(['email_confirmed_at' => now(), 'confirm_expires_at' => null])->save();
        $done = $b->settle();
        return response()->json([
            'ok' => true, 'booking_ref' => $b->booking_ref, 'confirmed' => $done,
            'needs_payment' => ! $done && $b->payment_method === 'online' && $b->payment_status !== 'paid',
        ]);
    }

    /** Send the confirmation email again and restart the hold, so an expired link is never a dead end. */
    private function resendAs(Booking $b): JsonResponse
    {
        Booking::releaseExpiredPayments();
        $b->refresh();
        if (! $b->awaiting_email) {
            return response()->json(['message' => 'الحجز مش محتاج تأكيد دلوقتي.', 'error' => 'NOT_AWAITING'], 422);
        }
        if (! \App\Support\MailSettings::delivers()) {
            return response()->json(['message' => 'إرسال الإيميل مش متظبط في المركز ده. كلّم المركز على واتساب.', 'error' => 'MAIL_OFF'], 422);
        }
        $to = $b->user_id ? ($b->user?->email) : $b->guest_email;
        if (! $to) {
            return response()->json(['message' => 'مفيش إيميل محفوظ للحجز ده.', 'error' => 'NO_EMAIL'], 422);
        }
        $hold = (int) config('bookings.email_hold_minutes', 60);
        if ($b->payment_method === 'online') $hold = min($hold, (int) config('payments.hold_minutes'));
        $token = \Illuminate\Support\Str::random(40);
        $b->forceFill(['confirm_token_hash' => hash('sha256', $token), 'confirm_expires_at' => now()->addMinutes($hold)])->save();
        $slug = \App\Models\Center::withoutGlobalScopes()->whereKey($b->center_id)->value('slug');
        try {
            \App\Support\MailSettings::send($to, new \App\Mail\BookingConfirmMail($b, $token, $slug, $hold));
        } catch (\Throwable $e) {
            report($e);
            return response()->json(['message' => 'الإيميل مخرجش. جرّب تاني بعد شوية أو كلّم المركز على واتساب.', 'error' => 'MAIL_FAILED'], 502);
        }
        return response()->json([
            'ok' => true, 'sent_to' => $this->maskEmail($to), 'expires_at' => $b->confirm_expires_at?->toIso8601String(), 'minutes' => $hold,
        ]);
    }

    private function maskEmail(string $e): string
    {
        [$name, $domain] = array_pad(explode('@', $e, 2), 2, '');
        $keep = mb_substr($name, 0, 2);
        return $keep . str_repeat('•', max(2, mb_strlen($name) - 2)) . ($domain ? '@' . $domain : '');
    }
    public function mineUpdate(Request $request, int $booking): JsonResponse { return $this->clientUpdate($request, $this->mine($request, $booking)); }
    public function guestShow(Request $request, int $booking): JsonResponse { return response()->json($this->detail($this->guestBooking($request, $booking))); }
    public function guestUpdate(Request $request, int $booking): JsonResponse { return $this->clientUpdate($request, $this->guestBooking($request, $booking)); }

    public function guestFeedback(Request $request, int $booking): JsonResponse
    {
        return $this->saveFeedback($request, $this->guestBooking($request, $booking));
    }

    public function feedback(Request $request, Booking $booking): JsonResponse
    {
        abort_unless($booking->isOwnedBy($request->user()), 403, 'غير مصرح');
        return $this->saveFeedback($request, $booking);
    }

    /** 1-5 stars + optional comment, only for a finished (past, not cancelled) session; one per booking, editable. */
    private function saveFeedback(Request $request, Booking $booking): JsonResponse
    {
        $d = $request->validate(['rating' => 'required|integer|between:1,5', 'comment' => 'nullable|string|max:500']);
        abort_if($booking->status === 'cancelled', 422, 'لا يمكن تقييم حجز ملغي');
        $ends = Carbon::parse($booking->appointment_date->format('Y-m-d') . ' ' . ($booking->appointment_start ?? $booking->appointment_time));
        abort_if($booking->status !== 'completed' && $ends->isFuture(), 422, 'التقييم بعد الجلسة');
        $f = \App\Models\BookingFeedback::updateOrCreate(['booking_id' => $booking->id], $d);
        return response()->json($f->only(['id', 'booking_id', 'rating', 'comment']));
    }
}
