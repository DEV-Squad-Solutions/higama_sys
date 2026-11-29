<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Consultation;

class ConsultationController extends Controller
{
public function store(Request $request)
{
    $data = $request->validate([
        'type' => 'required|in:voice,chat,video',
        'name' => 'required|string',
        'phone' => 'nullable|string',
        'message' => 'nullable|string',
    ]);

    $consultation = Consultation::create([
        ...$data,
        'user_id' => $request->user()->id,
        'status' => 'pending',
    ]);

    return response()->json([
        'message' => 'تم إرسال طلب الاستشارة بنجاح',
        'data' => $consultation,
    ]);
}

    public function index(Request $request)
    {
        abort_unless($request->user()->isAdmin(), 403, 'غير مصرح');
        return Consultation::latest()->get();
    }
    public function myConsultations(Request $request)
{
    return Consultation::where('user_id', $request->user()->id)
        ->latest()
        ->get();
}
public function reply(Request $request, $id){
    abort_unless($request->user()->isAdmin(), 403, 'غير مصرح');

   $consultation = Consultation::findOrFail($id);

    $validated = $request->validate([
        'doctor_reply' => ['required', 'string'],
    ]);

    $consultation->update([
        'doctor_reply' => $validated['doctor_reply'],
        'status' => 'ans',
    ]);

    return response()->json([
        'message' => 'تم إرسال الرد بنجاح',
        'data' => $consultation->fresh(),
    ]);
}
public function destroy(Request $request, $id){
    $consultation = Consultation::findOrFail($id);

    $user = $request->user();
    if (!$user->isAdmin() && $consultation->user_id !== $user->id) {
        abort(403, 'غير مصرح');
    }

    $consultation->delete();
    return response()->json(['message' => 'تم حذف الاستشارة بنجاح']);
}



}
