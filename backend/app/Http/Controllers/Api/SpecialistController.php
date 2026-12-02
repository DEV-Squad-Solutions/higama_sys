<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Specialist;
use App\Support\CurrentCenter;
use Illuminate\Http\Request;

class SpecialistController extends Controller
{
    /** Keep only days 0-6 and normalise; an empty list means "no own hours" (follows the center). */
    private function cleanHours(array $data): array
    {
        if (array_key_exists('hours', $data)) {
            $h = collect($data['hours'] ?? [])->filter(fn ($v, $k) => is_numeric($k) && $k >= 0 && $k <= 6)->map(fn ($v) => ['start' => $v['start'], 'end' => $v['end']])->all();
            $data['hours'] = $h ?: null;
        }
        return $data;
    }

    private function rules(bool $new): array
    {
        $id = app(CurrentCenter::class)->id();
        return [
            'name' => ($new ? 'required' : 'sometimes') . '|string|min:2|max:120',
            'title' => 'nullable|string|max:120',
            'bio' => 'nullable|string|max:600',
            'photo_path' => ['nullable', 'string', 'max:255', 'regex:#^centers/' . (int) $id . '/[A-Za-z0-9._-]+$#'],
            'is_active' => 'sometimes|boolean',
            'hours' => 'nullable|array',
            'hours.*' => 'array',
            'hours.*.start' => 'required_with:hours.*|date_format:H:i',
            'hours.*.end' => 'required_with:hours.*|date_format:H:i|after:hours.*.start',
            'sort_order' => 'sometimes|integer|min:0|max:1000',
        ];
    }

    /** Public: the doctors a customer can pick. When there is exactly one, the app selects it automatically. */
    public function index()
    {
        $list = Specialist::active()->whereNotNull('hours')->orderBy('sort_order')->orderBy('id')->get(['id', 'name', 'title', 'bio', 'photo_path', 'hours']);
        return response()->json(['specialists' => $list, 'auto' => $list->count() === 1 ? $list->first()->id : null]);
    }

    public function adminIndex()
    {
        return response()->json(Specialist::orderBy('sort_order')->orderBy('id')->get());
    }

    public function store(Request $r)
    {
        return response()->json(Specialist::create($this->cleanHours($r->validate($this->rules(true)))), 201);
    }

    public function update(Request $r, Specialist $specialist)
    {
        $specialist->update($this->cleanHours($r->validate($this->rules(false))));
        // A deactivated specialist is signed out everywhere; the login is blocked until re-activated.
        if ($specialist->user_id && ! $specialist->is_active) {
            \App\Models\User::withoutGlobalScopes()->where('role', 'specialist')->find($specialist->user_id)?->tokens()->delete();
        }
        return response()->json($specialist);
    }

    /** Gives the specialist a login (role "specialist", bound to this center) or resets its password. */
    public function account(Request $r, Specialist $specialist)
    {
        $cid = app(CurrentCenter::class)->id();
        abort_if(! $cid, 400, 'Pick a center.');
        if ($r->boolean('self')) {   // the center admin is also this specialist: no new login, he keeps his admin role
            $me = $r->user();
            abort_unless($me && $me->isAdmin() && ($me->center_id === $cid || $me->isSuperAdmin()), 403);
            Specialist::where('user_id', $me->id)->update(['user_id' => null]);
            $specialist->forceFill(['user_id' => $me->id])->save();
            return response()->json(['message' => 'ok', 'has_login' => true, 'is_admin' => true]);
        }
        $r->merge(['phone' => \App\Support\Phone::normalize($r->input('phone'))]);
        $existing = $specialist->user_id ? \App\Models\User::find($specialist->user_id) : null;
        $d = $r->validate([
            'email' => ['nullable', 'required_without:phone', 'email', 'max:255', \Illuminate\Validation\Rule::unique('users', 'email')->where('center_id', $cid)->ignore($existing?->id)],
            'phone' => ['nullable', 'required_without:email', 'string', 'max:20', new \App\Rules\EgyptianPhone(), \Illuminate\Validation\Rule::unique('users', 'phone')->where('center_id', $cid)->ignore($existing?->id)],
            'password' => ['required', 'string', 'max:128', \Illuminate\Validation\Rules\Password::min(8)->mixedCase()->numbers()],
        ]);
        if ($existing) {
            $existing->forceFill(['email' => $d['email'] ?? null, 'phone' => $d['phone'] ?? null, 'password' => $d['password']])->save();
            $existing->tokens()->delete();
        } else {
            $u = new \App\Models\User(['name' => $specialist->name, 'email' => $d['email'] ?? null, 'phone' => $d['phone'] ?? null, 'password' => $d['password']]);
            $u->forceFill(['role' => 'specialist', 'center_id' => $cid])->save();
            $specialist->forceFill(['user_id' => $u->id])->save();
        }
        return response()->json(['message' => 'ok', 'has_login' => true], $existing ? 200 : 201);
    }

    public function destroy(Specialist $specialist)
    {
        $open = Booking::where('specialist_id', $specialist->id)->whereIn('status', ['pending', 'confirmed'])->whereDate('appointment_date', '>=', now()->toDateString())->count();
        if ($open) {
            return response()->json(['message' => "عنده $open حجز قادم. الغي الحجوزات أو اوقفه بدل الحذف.", 'error' => 'HAS_UPCOMING_BOOKINGS'], 422);
        }
        if ($specialist->user_id && $u = \App\Models\User::where('role', 'specialist')->find($specialist->user_id)) {
            $u->tokens()->delete();
            $u->delete();
        }
        $specialist->delete();
        return response()->json(['message' => 'ok']);
    }
}
