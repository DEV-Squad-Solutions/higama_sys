<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Specialist;
use App\Support\CurrentCenter;
use Illuminate\Http\Request;

class SpecialistController extends Controller
{
    private function rules(bool $new): array
    {
        $id = app(CurrentCenter::class)->id();
        return [
            'name' => ($new ? 'required' : 'sometimes') . '|string|min:2|max:120',
            'title' => 'nullable|string|max:120',
            'bio' => 'nullable|string|max:600',
            'photo_path' => ['nullable', 'string', 'max:255', 'regex:#^centers/' . (int) $id . '/[A-Za-z0-9._-]+$#'],
            'is_active' => 'sometimes|boolean',
            'sort_order' => 'sometimes|integer|min:0|max:1000',
        ];
    }

    /** Public: the doctors a customer can pick. When there is exactly one, the app selects it automatically. */
    public function index()
    {
        $list = Specialist::active()->orderBy('sort_order')->orderBy('id')->get(['id', 'name', 'title', 'bio', 'photo_path']);
        return response()->json(['specialists' => $list, 'auto' => $list->count() === 1 ? $list->first()->id : null]);
    }

    public function adminIndex()
    {
        return response()->json(Specialist::orderBy('sort_order')->orderBy('id')->get());
    }

    public function store(Request $r)
    {
        return response()->json(Specialist::create($r->validate($this->rules(true))), 201);
    }

    public function update(Request $r, Specialist $specialist)
    {
        $specialist->update($r->validate($this->rules(false)));
        return response()->json($specialist);
    }

    public function destroy(Specialist $specialist)
    {
        $open = Booking::where('specialist_id', $specialist->id)->whereIn('status', ['pending', 'confirmed'])->whereDate('appointment_date', '>=', now()->toDateString())->count();
        if ($open) {
            return response()->json(['message' => "عنده $open حجز قادم. الغي الحجوزات أو اوقفه بدل الحذف.", 'error' => 'HAS_UPCOMING_BOOKINGS'], 422);
        }
        $specialist->delete();
        return response()->json(['message' => 'ok']);
    }
}
