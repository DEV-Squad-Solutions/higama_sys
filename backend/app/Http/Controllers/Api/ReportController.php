<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Consultation;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    /**
     * الحالات اللي بتحسب في الإيراد المتوقع.
     * مفيش كيان مدفوعات في النظام حاليًا، فده "إيراد متوقع"
     * محسوب من سعر الخدمة × الحجوزات غير الملغاة، مش إيراد محصل.
     */
    private const ACTIVE_STATUSES = ['pending', 'confirmed', 'completed'];

    /**
     * قراءة فترة التقرير من الطلب مع افتراضي آخر 30 يوم وحد أقصى 366 يوم.
     *
     * @return array{0: string, 1: string}
     */
    private function range(Request $request): array
    {
        $data = $request->validate([
            'from' => 'nullable|date',
            'to'   => 'nullable|date|after_or_equal:from',
        ]);

        $to   = isset($data['to'])   ? Carbon::parse($data['to'])   : Carbon::today();
        $from = isset($data['from']) ? Carbon::parse($data['from']) : $to->copy()->subDays(29);

        if ($from->diffInDays($to) > 366) {
            abort(422, 'الحد الأقصى لفترة التقرير 366 يومًا.');
        }

        return [$from->toDateString(), $to->toDateString()];
    }

    // ── GET /api/admin/reports/overview ─────────────────────
    public function overview(Request $request): JsonResponse
    {
        [$from, $to] = $this->range($request);

        $base = Booking::query()->whereBetween('appointment_date', [$from, $to]);

        $byStatus = (clone $base)
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $expectedRevenue = (clone $base)
            ->join('therapy_sessions', 'therapy_sessions.id', '=', 'bookings.therapy_session_id')
            ->whereIn('bookings.status', self::ACTIVE_STATUSES)
            ->sum('therapy_sessions.price');

        $perDay = (clone $base)
            ->join('therapy_sessions', 'therapy_sessions.id', '=', 'bookings.therapy_session_id')
            ->whereIn('bookings.status', self::ACTIVE_STATUSES)
            ->groupBy('bookings.appointment_date')
            ->orderBy('bookings.appointment_date')
            ->get([
                DB::raw('DATE(bookings.appointment_date) as date'),
                DB::raw('COUNT(*) as bookings'),
                DB::raw('SUM(therapy_sessions.price) as revenue'),
            ])
            ->map(fn ($row) => [
                'date'     => (string) $row->date,
                'bookings' => (int) $row->bookings,
                'revenue'  => (float) $row->revenue,
            ]);

        $topServices = (clone $base)
            ->join('therapy_sessions', 'therapy_sessions.id', '=', 'bookings.therapy_session_id')
            ->whereIn('bookings.status', self::ACTIVE_STATUSES)
            ->groupBy('therapy_sessions.id', 'therapy_sessions.name', 'therapy_sessions.name_ar')
            ->orderByDesc('bookings_count')
            ->limit(5)
            ->get([
                'therapy_sessions.id',
                'therapy_sessions.name',
                'therapy_sessions.name_ar',
                DB::raw('COUNT(*) as bookings_count'),
                DB::raw('SUM(therapy_sessions.price) as revenue'),
            ])
            ->map(fn ($row) => [
                'id'       => (int) $row->id,
                'name'     => $row->name,
                'name_ar'  => $row->name_ar,
                'bookings' => (int) $row->bookings_count,
                'revenue'  => (float) $row->revenue,
            ]);

        $consultations = Consultation::query()
            ->whereBetween('created_at', [$from . ' 00:00:00', $to . ' 23:59:59'])
            ->select(
                DB::raw('COUNT(*) as total'),
                DB::raw("SUM(CASE WHEN status = 'ans' THEN 1 ELSE 0 END) as answered")
            )
            ->first();

        return response()->json([
            'range' => ['from' => $from, 'to' => $to],
            'totals' => [
                'bookings'         => (int) $byStatus->sum(),
                'by_status'        => $byStatus,
                // إيراد متوقع فقط - مفيش تتبع تحصيل في النظام بعد
                'expected_revenue' => (float) $expectedRevenue,
                'new_users'        => User::whereBetween('created_at', [$from . ' 00:00:00', $to . ' 23:59:59'])->count(),
                'consultations'    => [
                    'total'    => (int) ($consultations->total ?? 0),
                    'answered' => (int) ($consultations->answered ?? 0),
                ],
            ],
            'bookings_per_day' => $perDay,
            'top_services'     => $topServices,
        ]);
    }

    /**
     * استعلام الحجوزات التفصيلي المشترك بين التقرير والتصدير.
     */
    private function bookingsQuery(Request $request, array $range): Builder
    {
        [$from, $to] = $range;

        $filters = $request->validate([
            'status'             => 'nullable|in:pending,confirmed,cancelled,completed',
            'therapy_session_id' => 'nullable|exists:therapy_sessions,id',
        ]);

        return Booking::query()
            ->select([
                'id', 'booking_ref', 'user_id', 'therapy_session_id',
                'appointment_date', 'appointment_start', 'appointment_end',
                'status', 'created_at',
            ])
            ->with([
                'user:id,name,phone',
                'therapySession:id,name,name_ar,price',
            ])
            ->whereBetween('appointment_date', [$from, $to])
            ->when($filters['status'] ?? null, fn (Builder $q, string $s) => $q->where('status', $s))
            ->when($filters['therapy_session_id'] ?? null, fn (Builder $q, $id) => $q->where('therapy_session_id', $id))
            ->orderByDesc('appointment_date')
            ->orderByDesc('appointment_start');
    }

    // ── GET /api/admin/reports/bookings ─────────────────────
    public function bookings(Request $request): JsonResponse
    {
        $range = $this->range($request);

        $request->validate([
            'per_page' => 'nullable|integer|min:1|max:50',
        ]);

        $perPage = min((int) $request->input('per_page', 15), 50);

        return response()->json(
            $this->bookingsQuery($request, $range)->paginate($perPage)
        );
    }

    // ── GET /api/admin/reports/bookings/export ──────────────
    public function bookingsExport(Request $request): StreamedResponse
    {
        $range = $this->range($request);
        [$from, $to] = $range;

        $query = $this->bookingsQuery($request, $range);

        $filename = "bookings_{$from}_to_{$to}.csv";

        // CSV/formula injection: neutralise cells that a spreadsheet would execute
        $safe = fn ($v) => is_string($v) && $v !== '' && strpbrk($v[0], "=+-@\t\r") !== false ? "'" . $v : $v;
        return response()->streamDownload(function () use ($query, $safe) {
            $out = fopen('php://output', 'w');

            // BOM عشان Excel يقرأ العربي صح
            fwrite($out, "\xEF\xBB\xBF");

            fputcsv($out, ['Booking Ref', 'Customer', 'Phone', 'Service', 'Date', 'Start', 'End', 'Status', 'Price']);

            foreach ($query->cursor() as $booking) {
                fputcsv($out, array_map($safe, [
                    $booking->booking_ref,
                    $booking->user?->name,
                    $booking->user?->phone,
                    $booking->therapySession?->name_ar ?? $booking->therapySession?->name,
                    $booking->appointment_date?->toDateString(),
                    $booking->appointment_start,
                    $booking->appointment_end,
                    $booking->status,
                    $booking->therapySession?->price,
                ]));
            }

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    // ── GET /api/admin/reports/dashboard ────────────────────
    /**
     * أرقام لوحة الإحصائيات: عملاء، جلسات تمت، حجوزات حسب الحالة، أكثر الخدمات طلبًا، وآخر ٦ شهور.
     * كل رقم محسوب من الداتابيز للمركز اللي الأدمن فاتحه (نفس الـscope بتاع باقي النظام).
     */
    public function dashboard(): JsonResponse
    {
        $today = Carbon::today();

        $byStatus = Booking::query()
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');
        $status = fn (string $s): int => (int) ($byStatus[$s] ?? 0);

        // العملاء: أصحاب حسابات + ضيوف حجزوا برقم موبايل، من غير تكرار
        $withAccount = Booking::query()->whereNotNull('user_id')->distinct()->count('user_id');
        $guests = Booking::query()->whereNull('user_id')->whereNotNull('guest_phone')->distinct()->count('guest_phone');

        $monthStart = $today->copy()->startOfMonth();
        $monthRange = [$monthStart->toDateString(), $monthStart->copy()->endOfMonth()->toDateString()];
        $monthClients = Booking::query()->whereBetween('appointment_date', $monthRange)->distinct()->count('user_id')
            + Booking::query()->whereBetween('appointment_date', $monthRange)->whereNull('user_id')->whereNotNull('guest_phone')->distinct()->count('guest_phone');

        // آخر ٦ شهور: استعلام لكل شهر (خفيف على الفهرس وبيشتغل على أي داتابيز)
        $trend = [];
        for ($i = 5; $i >= 0; $i--) {
            $m = $today->copy()->startOfMonth()->subMonths($i);
            $range = [$m->toDateString(), $m->copy()->endOfMonth()->toDateString()];
            $trend[] = [
                'month' => $m->format('Y-m'),
                'total' => Booking::query()->whereBetween('appointment_date', $range)->count(),
                'completed' => Booking::query()->whereBetween('appointment_date', $range)->where('status', 'completed')->count(),
            ];
        }

        $topServices = Booking::query()
            ->join('therapy_sessions', 'therapy_sessions.id', '=', 'bookings.therapy_session_id')
            ->groupBy('therapy_sessions.id', 'therapy_sessions.name', 'therapy_sessions.name_ar')
            ->orderByDesc('bookings_count')
            ->limit(5)
            ->get([
                'therapy_sessions.id',
                'therapy_sessions.name',
                'therapy_sessions.name_ar',
                DB::raw('COUNT(*) as bookings_count'),
            ])
            ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name_ar ?: $r->name, 'bookings' => (int) $r->bookings_count]);

        return response()->json([
            'clients' => [
                'with_account' => (int) $withAccount,
                'guest' => (int) $guests,
                'total' => (int) $withAccount + (int) $guests,
            ],
            'bookings' => [
                'total' => (int) $byStatus->sum(),
                'pending' => $status('pending'),
                'confirmed' => $status('confirmed'),
                'completed' => $status('completed'),
                'cancelled' => $status('cancelled'),
            ],
            'upcoming' => Booking::query()->whereIn('status', ['pending', 'confirmed'])
                ->where('appointment_date', '>=', $today->toDateString())->count(),
            'today' => Booking::query()->where('appointment_date', $today->toDateString())->count(),
            'month' => ['bookings' => Booking::query()->whereBetween('appointment_date', $monthRange)->count(), 'clients' => (int) $monthClients],
            'top_services' => $topServices,
            'trend' => $trend,
        ]);
    }

    // ── GET /api/admin/reports/clients?q= ───────────────────
    /**
     * بحث عن عميل بالاسم أو الموبايل أو رقم الحجز، وكل عميل راجع معاه حجوزاته وسجل جلساته.
     * الضيوف بيتجمعوا على رقم الموبايل، وأصحاب الحسابات على حسابهم.
     */
    public function clients(Request $request): JsonResponse
    {
        $q = trim((string) $request->input('q', ''));

        $base = Booking::query()->leftJoin('users', 'users.id', '=', 'bookings.user_id');
        if ($q !== '') {
            $like = '%' . $q . '%';
            $base->where(function ($w) use ($like) {
                $w->where('users.name', 'like', $like)
                    ->orWhere('users.phone', 'like', $like)
                    ->orWhere('bookings.guest_name', 'like', $like)
                    ->orWhere('bookings.guest_phone', 'like', $like)
                    ->orWhere('bookings.booking_ref', 'like', $like);
            });
        }

        $groups = $base
            ->select([
                'bookings.user_id',
                'bookings.guest_phone',
                DB::raw('MAX(users.name) as user_name'),
                DB::raw('MAX(users.phone) as user_phone'),
                DB::raw('MAX(bookings.guest_name) as guest_name'),
                DB::raw('COUNT(*) as total'),
                DB::raw("SUM(CASE WHEN bookings.status = 'completed' THEN 1 ELSE 0 END) as completed"),
                DB::raw('MAX(bookings.appointment_date) as last_date'),
            ])
            ->groupBy('bookings.user_id', 'bookings.guest_phone')
            ->orderByDesc('total')
            ->limit(12)
            ->get();

        $clients = $groups->map(function ($g) {
            $bookings = Booking::query()
                ->when(
                    $g->user_id !== null,
                    fn ($w) => $w->where('user_id', $g->user_id),
                    fn ($w) => $w->whereNull('user_id')->where('guest_phone', $g->guest_phone)
                )
                ->with(['therapySession:id,name,name_ar', 'specialist:id,name'])
                ->orderByDesc('appointment_date')
                ->orderByDesc('appointment_start')
                ->limit(100)
                ->get()
                ->map(fn (Booking $b) => [
                    'id' => (int) $b->id,
                    'ref' => $b->booking_ref,
                    'date' => $b->appointment_date?->toDateString(),
                    'start' => substr((string) $b->appointment_start, 0, 5),
                    'status' => $b->status,
                    'service' => $b->therapySession?->name_ar ?: $b->therapySession?->name,
                    'specialist' => $b->specialist?->name,
                ]);

            return [
                'key' => $g->user_id !== null ? 'u' . $g->user_id : 'g' . $g->guest_phone,
                'name' => $g->user_name ?: ($g->guest_name ?: 'عميل'),
                'phone' => $g->user_phone ?: $g->guest_phone,
                'registered' => $g->user_id !== null,
                'total' => (int) $g->total,
                'completed' => (int) $g->completed,
                'last_date' => $g->last_date ? (string) $g->last_date : null,
                'bookings' => $bookings,
            ];
        });

        return response()->json(['q' => $q, 'clients' => $clients]);
    }
}
