<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Consultation;

class ConsultationController extends Controller
{
    /** Fields exposed to the owner of a consultation. */
    private const FIELDS = ['id', 'type', 'name', 'phone', 'message', 'doctor_reply', 'status', 'created_at'];

public function store(Request $request)
{
    abort_if($this->sectionOff(), 403, 'قسم الاستشارات متوقف في المركز ده.');
    if ($request->filled('phone')) $request->merge(['phone' => \App\Support\Phone::normalize($request->input('phone'))]);
    $data = $request->validate([
        'type' => 'required|in:voice,chat,video',
        'name' => 'required|string|max:100',
        'phone' => ['nullable', 'string', 'max:20', new \App\Rules\EgyptianPhone()],
        'message' => 'nullable|string|max:2000',
    ]);

    $consultation = Consultation::create([
        ...$data,
        'user_id' => $request->user()->id,
        'status' => 'pending',
    ]);

    // A new consultation is a push (and an email) for the center's desk. The table has no doctor column yet, so there is no doctor to target.
    \App\Support\CenterNotifier::consultation($consultation);
    try {
        \App\Support\WebPush::notifyAdmins($consultation->center_id, [
            'title' => 'استشارة جديدة',
            'body' => 'فيه طلب استشارة جديد مستني رد.',
            'url' => '/c/' . (\App\Models\Center::withoutGlobalScopes()->whereKey($consultation->center_id)->value('slug') ?: '') . '/admin/consults',
        ]);
    } catch (\Throwable $e) { report($e); }

    return response()->json([
        'message' => 'تم إرسال طلب الاستشارة بنجاح',
        'data' => $consultation->only(self::FIELDS),
    ]);
}

    public function index(Request $request)
    {
        abort_unless($request->user()->isAdmin(), 403, 'غير مصرح');
        // projection + hard cap (was: every column of every row, unbounded)
        return Consultation::with('user:id,name,phone')
            ->select([...self::FIELDS, 'user_id'])
            ->latest()->limit(500)->get();
    }
    /** Off for a centre whose admin switched the section off: the client dashboard must not show a dead section. */
    private function sectionOff(): bool
    {
        $c = app(\App\Support\CurrentCenter::class)->get() ?? \App\Models\Center::default();
        $hidden = (array) (($c?->content['home']['hidden'] ?? []) ?: []);
        return in_array('consults', $hidden, true);
    }

    public function myConsultations(Request $request)
{
    abort_if($this->sectionOff(), 403, 'قسم الاستشارات متوقف في المركز ده.');
    return Consultation::where('user_id', $request->user()->id)
        ->select(self::FIELDS)
        ->latest()
        ->limit(200)
        ->get();
}
public function reply(Request $request, $id){
    abort_unless($request->user()->isAdmin(), 403, 'غير مصرح');

   $consultation = Consultation::findOrFail($id);

    $validated = $request->validate([
        'doctor_reply' => ['required', 'string', 'max:5000'],
    ]);

    $consultation->update([
        'doctor_reply' => $validated['doctor_reply'],
        'status' => 'ans',
    ]);

    return response()->json([
        'message' => 'تم إرسال الرد بنجاح',
        'data' => $consultation->fresh()->only(self::FIELDS),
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
