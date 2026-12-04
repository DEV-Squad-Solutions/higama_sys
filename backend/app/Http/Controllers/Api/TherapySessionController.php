<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TherapySession;
use Illuminate\Http\Request;

class TherapySessionController extends Controller
{
    // GET /api/sessions  (عام للجميع)
    public function index()
    {
        return response()->json(
            TherapySession::where('is_active', true)->orderBy('sort_order')->orderBy('id')->get()->makeHidden('deposit_amount')
        );
    }
    public function all()
    {
        return response()->json(
            TherapySession::all()
        );
    }

    // POST /api/sessions  (Admin فقط)
    public function store(Request $request)
    {
        $data = $request->validate([
    'name'             => 'required|string|max:255',
    'name_ar'          => 'required|string|max:255',
    'description'      => 'nullable|string|max:2000',
    'duration_minutes' => 'required|integer|min:15|max:480',
    'price'            => 'numeric|min:0|max:1000000',
    'icon'             => 'nullable|file|mimes:png,jpg,jpeg,webp|max:2048',
    'name_en'          => 'nullable|string|max:255',
    'description_en'   => 'nullable|string|max:2000',
    'category'         => 'nullable|string|max:40',
    'image_path'       => ['nullable', 'string', 'max:255', 'regex:#^centers/' . (int) app(\App\Support\CurrentCenter::class)->id() . '/[A-Za-z0-9._-]+$#'],
    'sort_order'       => 'nullable|integer|min:0|max:100000',
    'is_active'        => 'sometimes|boolean',
]);
        if ($request->hasFile('icon')) {
    try { $path = app(\App\Media\MediaService::class)->storeImage($request->file('icon'), 'icon', 'sessions', app(\App\Support\CurrentCenter::class)->id(), $request->user()?->id)['path']; } catch (\App\Media\MediaException $e) { abort(422, $e->getMessage()); }
    $data['icon'] = $path;
}
        return response()->json(TherapySession::create($data), 201);
    }

    // PUT /api/sessions/{id}  (Admin فقط)
    public function update(Request $request, TherapySession $therapySession)
{
    $data = $request->validate([
        'name'             => 'sometimes|string|max:255',
        'name_ar'          => 'sometimes|string|max:255',
        'description'      => 'nullable|string|max:2000',
        'duration_minutes' => 'sometimes|integer|min:15|max:480',
        'price'            => 'sometimes|numeric|min:0|max:1000000',
        'is_active'        => 'sometimes|boolean',
        'icon'             => 'nullable|file|mimes:png,jpg,jpeg,webp|max:2048',
        'name_en'          => 'nullable|string|max:255',
        'description_en'   => 'nullable|string|max:2000',
        'category'         => 'nullable|string|max:40',
        'image_path'       => ['nullable', 'string', 'max:255', 'regex:#^centers/' . (int) app(\App\Support\CurrentCenter::class)->id() . '/[A-Za-z0-9._-]+$#'],
        'sort_order'       => 'nullable|integer|min:0|max:100000',
        'is_active'        => 'sometimes|boolean',
    ]);

    if ($request->hasFile('icon')) {
        try { $path = app(\App\Media\MediaService::class)->storeImage($request->file('icon'), 'icon', 'sessions', app(\App\Support\CurrentCenter::class)->id(), $request->user()?->id)['path']; } catch (\App\Media\MediaException $e) { abort(422, $e->getMessage()); }
        $data['icon'] = $path;
    }

    $therapySession->update($data);

    return response()->json($therapySession);
}

    public function destroy(TherapySession $therapySession)
    {
        $therapySession->delete();
        return response()->json(['message' => 'تم الحذف']);
    }

public function nextSession(Request $request)
{
    $user = $request->user();

    $booking = $user->bookings()
        ->whereIn('status', ['pending', 'confirmed'])
        ->where(function ($q) {
            $q->whereDate('appointment_date', '>', today())
              ->orWhere(function ($q) {
                  $q->whereDate('appointment_date', today())
                    ->whereTime('appointment_start', '>=', now()->format('H:i:s'));
              });
        })
        ->orderBy('appointment_date')
        ->orderBy('appointment_start')
        ->with('therapySession')
        ->first();

    return response()->json([
        'booking' => $booking
    ]);
}


}
