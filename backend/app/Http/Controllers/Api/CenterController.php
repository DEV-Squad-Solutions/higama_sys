<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Center;
use App\Models\TherapySession;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;

class CenterController extends Controller
{
    // ---- public -------------------------------------------------------
    public function index()
    {
        return response()->json(Center::where('is_active', true)->orderBy('id')->get()
            ->map(fn ($c) => $c->only(['id', 'slug', 'name', 'name_ar', 'logo_path']))->values());
    }

    /** The center this request works in (header, own center, or the first center). */
    public function current()
    {
        $c = app(\App\Support\CurrentCenter::class)->get() ?? Center::default();
        return response()->json($c->toPublic());
    }

    public function show(string $slug)
    {
        $c = Center::where('slug', $slug)->where('is_active', true)->firstOrFail();
        return response()->json($c->toPublic());
    }

    // ---- center admin: own profile -----------------------------------
    private const PROFILE = [
        'name' => 'sometimes|string|min:2|max:255',   // uniqueness added in updateMine/platformUpdate
        'name_ar' => 'nullable|string|max:255',
        'tagline' => 'nullable|string|max:255',
        'description' => 'nullable|string|max:5000',
        'phone' => 'nullable|string|max:30',
        'whatsapp' => 'nullable|string|max:30',
        'email' => 'nullable|email|max:255',
        'vodafone_number' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+\s-]{8,30}$/'],
        'payment_note' => 'nullable|string|max:500',
        'pay_mode' => 'nullable|in:full,fixed',
        'pay_deposit' => 'nullable|numeric|min:1|max:100000',
        'address' => 'nullable|string|max:255',
        'city' => 'nullable|string|max:120',
        'lat' => 'nullable|numeric|between:-90,90',
        'lng' => 'nullable|numeric|between:-180,180',
        'map_url' => 'nullable|url|max:500',
        'theme' => 'nullable|array',
        'content' => 'nullable|array',
        'socials' => 'nullable|array|max:12',
        'socials.*.type' => 'required_with:socials|string|max:30',
        'socials.*.url' => ['required_with:socials', 'url:http,https', 'max:500'],
        'socials.*.label' => 'nullable|string|max:60',
    ];

    public function mine(Request $request)
    {
        $c = app(\App\Support\CurrentCenter::class)->get();
        abort_if(! $c, 400, 'Pick a center with the X-Center header.');
        return response()->json($c->toPublic());
    }

    public function updateMine(Request $request)
    {
        $c = app(\App\Support\CurrentCenter::class)->get();
        abort_if(! $c, 400, 'Pick a center with the X-Center header.');
        $data = $request->validate(array_merge(self::PROFILE, [
            'name' => ['sometimes', 'string', 'min:2', 'max:255', new \App\Rules\UniqueCenterName($c->id)],
            'name_ar' => ['nullable', 'string', 'max:255', new \App\Rules\UniqueCenterName($c->id)],
            // the home page photo must be a file uploaded to this center's own folder
            // client instructions: sections > groups > items, plain text only
            'content.instructions' => ['nullable', 'array'],
            'content.instructions.sections' => ['nullable', 'array', 'max:12'],
            'content.instructions.sections.*.title' => ['required', 'string', 'max:120'],
            'content.instructions.sections.*.subtitle' => ['nullable', 'string', 'max:200'],
            'content.instructions.sections.*.match' => ['nullable', 'string', 'max:60'],
            'content.instructions.sections.*.groups' => ['nullable', 'array', 'max:8'],
            'content.instructions.sections.*.groups.*.title' => ['nullable', 'string', 'max:120'],
            'content.instructions.sections.*.groups.*.items' => ['nullable', 'array', 'max:30'],
            'content.instructions.sections.*.groups.*.items.*.text' => ['required', 'string', 'max:700'],
            'content.instructions.sections.*.groups.*.items.*.notes' => ['nullable', 'array', 'max:6'],
            'content.instructions.sections.*.groups.*.items.*.notes.*' => ['string', 'max:500'],
            'content.instructions.notice' => ['nullable', 'string', 'max:500'],
            'content.instructions.footer' => ['nullable', 'string', 'max:600'],
            'content.home' => ['nullable', 'array', 'max:16'],
            'content.home.hidden' => ['nullable', 'array', 'max:12'],
            'content.home.hidden.*' => ['string', 'in:services,why,how,team,gallery,works,reviews,about,faq,cta,consults'],
            'content.home.*.title' => ['nullable', 'string', 'max:160'],
            'content.home.*.sub' => ['nullable', 'string', 'max:300'],
            'content.home.*.items' => ['nullable', 'array', 'max:12'],
            'content.home.*.items.*.t' => ['nullable', 'string', 'max:160'],
            'content.home.*.items.*.d' => ['nullable', 'string', 'max:600'],
            'content.home.*.items.*.q' => ['nullable', 'string', 'max:300'],
            'content.home.*.items.*.a' => ['nullable', 'string', 'max:900'],
            'content.home.*.items.*.i' => ['nullable', 'string', 'max:40', 'regex:/^[a-z0-9-]+$/'],
            'content.hero_image' => ['nullable', 'string', 'max:255', 'regex:#^centers/' . (int) $c->id . '/[A-Za-z0-9._-]+$#'],
            'content.hero_bg' => ['nullable', 'string', 'max:255', 'regex:#^centers/' . (int) $c->id . '/[A-Za-z0-9._-]+$#'],
            'content.hero_style' => ['nullable', 'string', 'in:arch,full,cover'],
            'content.texts' => ['nullable', 'array', 'max:60'],
            'content.texts.*' => ['nullable', 'string', 'max:600'],
        ]));
        unset($data['content']['hero_image_url'], $data['content']['hero_bg_url']);   // computed, never stored
        // "show everything again" sends hidden: []; validated() drops an empty array, so put it back or the section stays hidden
        if (is_array($request->input('content.home.hidden')) && ! $request->input('content.home.hidden')) $data['content']['home']['hidden'] = [];
        if (isset($data['content'])) $data['content'] = array_merge($c->content ?? [], $data['content']);   // keys not sent (e.g. a demo hero image path) stay as they are
        unset($data['theme']);                        // the look is chosen by the super admin only (platformUpdate)
        $c->update($data);
        return response()->json($c->fresh()->toPublic());
    }

    // ---- super admin: platform ---------------------------------------
    /** GET /platform/themes: the presets the super admin can choose from. */
    public function themes()
    {
        return response()->json(\App\Support\Themes::all());
    }

    public function platformIndex()
    {
        $rows = Center::orderBy('id')->get()->map(function ($c) {
            return $c->toPublic() + [
                'is_active' => $c->is_active,
                'customers' => User::withoutGlobalScopes()->where('center_id', $c->id)->where('role', 'customer')->count(),
                'admins' => User::withoutGlobalScopes()->where('center_id', $c->id)->where('role', 'admin')->count(),
                'bookings' => Booking::withoutGlobalScopes()->where('center_id', $c->id)->count(),
                'services' => TherapySession::withoutGlobalScopes()->where('center_id', $c->id)->count(),
            ];
        });
        return response()->json($rows->values());
    }

    public function platformStore(Request $request)
    {
        $request->merge(['slug' => $request->filled('slug') ? mb_strtolower(trim($request->input('slug'))) : null, 'admin_phone' => \App\Support\Phone::normalize($request->input('admin_phone'))]);
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:255', new \App\Rules\UniqueCenterName()],
            'name_ar' => ['nullable', 'string', 'max:255', new \App\Rules\UniqueCenterName()],
            'slug' => ['nullable', 'string', 'max:60', new \App\Rules\CenterSlug()],
            'admin_name' => 'required|string|min:2|max:255',
            'admin_email' => 'nullable|required_without:admin_phone|email|max:255',
            'admin_phone' => ['nullable', 'required_without:admin_email', 'string', 'max:20', new \App\Rules\EgyptianPhone()],
            'admin_password' => ['required', 'string', 'max:128', Password::min(8)->mixedCase()->numbers()],
        ]);

        $center = DB::transaction(function () use ($data) {
            $c = Center::create([
                'name' => $data['name'], 'name_ar' => $data['name_ar'] ?? null,
                'slug' => $data['slug'] ?? Center::makeSlug($data['name']),
            ]);
            $a = new User([
                'name' => $data['admin_name'], 'email' => $data['admin_email'] ?? null,
                'phone' => \App\Support\Phone::normalize($data['admin_phone'] ?? null),
                'password' => $data['admin_password'],
            ]);
            $a->forceFill(['role' => 'admin', 'center_id' => $c->id])->save();
            return $c;
        });

        return response()->json($center->toPublic(), 201);
    }

    public function platformUpdate(Request $request, int $id)
    {
        $c = Center::findOrFail($id);
        if ($request->filled('slug')) $request->merge(['slug' => mb_strtolower(trim($request->input('slug')))]);
        $rules = array_merge(self::PROFILE, [
            'name' => ['sometimes', 'string', 'min:2', 'max:255', new \App\Rules\UniqueCenterName($c->id)],
            'name_ar' => ['nullable', 'string', 'max:255', new \App\Rules\UniqueCenterName($c->id)],
            'slug' => ['sometimes', 'string', 'max:60', new \App\Rules\CenterSlug($c->id)],
            'is_active' => 'sometimes|boolean',
            'theme_preset' => ['sometimes', 'string', \Illuminate\Validation\Rule::in(\App\Support\Themes::ids())],
        ]);
        $data = $request->validate($rules);
        unset($data['theme']);
        if (isset($data['theme_preset'])) {
            $t = \App\Support\Themes::find($data['theme_preset']);
            $data['theme'] = ['preset' => $t['id'], 'color' => $t['primary']];
        }
        unset($data['theme_preset']);
        $c->update($data);
        return response()->json($c->fresh()->toPublic() + ['is_active' => $c->is_active]);
    }

    /** Deletes a center with everything in it (users, bookings, services, content). The caller must type the slug. */
    public function platformDestroy(Request $request, int $id)
    {
        $c = Center::findOrFail($id);
        $request->validate(['confirm' => ['required', 'string', \Illuminate\Validation\Rule::in([$c->slug])]], ['confirm.in' => 'اكتب رابط المركز بالظبط عشان تأكد الحذف.']);
        abort_if(Center::count() <= 1, 422, 'مينفعش تحذف آخر مركز.');
        DB::transaction(fn () => $c->delete());
        \Illuminate\Support\Facades\Storage::disk('public')->deleteDirectory('centers/' . $c->id);
        \App\Models\Media::where('center_id', $c->id)->delete();
        return response()->json(['message' => 'ok']);
    }

    /** Super admin adds one more admin account inside a center (for himself or anyone). Email/phone only need to be unique inside that center. */
    public function platformAddAdmin(Request $request, int $id)
    {
        $c = Center::findOrFail($id);
        $request->merge(['phone' => \App\Support\Phone::normalize($request->input('phone'))]);
        $d = $request->validate([
            'name' => 'required|string|min:2|max:255',
            'email' => ['nullable', 'required_without:phone', 'email', 'max:255', \Illuminate\Validation\Rule::unique('users', 'email')->where('center_id', $c->id)],
            'phone' => ['nullable', 'required_without:email', 'string', 'max:20', new \App\Rules\EgyptianPhone(), \Illuminate\Validation\Rule::unique('users', 'phone')->where('center_id', $c->id)],
            'password' => ['required', 'string', 'max:128', Password::min(8)->mixedCase()->numbers()],
        ]);
        $u = new User(['name' => $d['name'], 'email' => $d['email'] ?? null, 'phone' => $d['phone'] ?? null, 'password' => $d['password']]);
        $u->forceFill(['role' => 'admin', 'center_id' => $c->id])->save();
        return response()->json($u->only(['id', 'name', 'email', 'phone', 'role', 'center_id']), 201);
    }

    /** Audit trail. Super admin: all centers (optional ?center_id). Center admin: only their own center. */
    public function audit(Request $request)
    {
        $u = $request->user();
        $q = \App\Models\AuditLog::query()->orderByDesc('id');
        if ($u->role === 'super_admin') {
            $q->when($request->query('center_id'), fn ($q, $v) => $q->where('center_id', $v));
        } else {
            $q->where('center_id', $u->center_id);
        }
        return response()->json($q->paginate(50));
    }

    public function platformUsers(Request $request)
    {
        $q = User::withoutGlobalScopes()->leftJoin('centers', 'centers.id', '=', 'users.center_id')
            ->select(['users.id', 'users.name', 'users.email', 'users.phone', 'users.role', 'users.center_id',
                'centers.name as center_name', 'users.created_at'])
            ->when($request->query('center_id'), fn ($q, $v) => $q->where('users.center_id', $v))
            ->when($request->query('role'), fn ($q, $v) => $q->where('users.role', $v))
            ->orderByDesc('users.id');
        return response()->json($q->paginate(30));
    }
}
