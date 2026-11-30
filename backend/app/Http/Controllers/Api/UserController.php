<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Booking;
use App\Models\TherapySession;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function index()
    {
        // projection: الأدمن بيعرض الأعمدة دي بس في القايمة
        return response()->json(
            User::select(['id', 'name', 'email', 'phone', 'role', 'created_at', 'last_login_at'])
                ->latest()
                ->paginate(20)
        );
    }
    public function me(Request $request)
    {
        return response()->json($request->user()->toSelf());
    }

    public function show(User $user)
    {
        // projection: only what the admin detail view needs, never google_id/tokens/etc.
        $user->load([
            'bookings:id,user_id,booking_ref,therapy_session_id,appointment_date,appointment_start,appointment_end,status,created_at',
            'bookings.therapySession:id,name,name_ar,price,duration_minutes',
        ]);
        $user->bookings->each->makeHidden('user_id');
        return response()->json($user);
    }
public function update(Request $request)
{
    $user = $request->user();

    $validated = $request->validate([
        'name'   => 'sometimes|string|max:255',
        'phone'  => 'nullable|string|max:20',
        'age'    => 'nullable|integer|min:1|max:120',
        'weight' => 'nullable|numeric|min:1|max:500',
        // changing the password requires the current one
        'password' => 'nullable|string|min:8|max:128|confirmed|required_with:current_password',
        'current_password' => 'required_with:password|nullable|string|current_password:sanctum',
    ]);

    unset($validated['current_password']);
    if (empty($validated['password'])) {
        unset($validated['password']);
    } // otherwise the model's 'hashed' cast hashes it

    $user->update($validated);

    return response()->json([
        'message' => 'Profile updated successfully',
        'user' => $user->fresh()->toSelf()
    ]);

}
public function deleteUser($id)
{
    $user = User::findOrFail($id);

    if ($user->role === 'admin') {
        return response()->json([
            'message' => 'لا يمكن حذف الأدمن'
        ], 403);
    }

    $user->delete();

    return response()->json([
        'message' => 'تم الحذف بنجاح'
    ]);
}
 public function stats(Request $request)
    {
        //get users , sessions  , bookings
        $users = User::count();
        $sessions = TherapySession::count();
        $bookings = Booking::count();

        return response()->json([
            'users' => $users,
            'sessions' => $sessions,
            'bookings' => $bookings
        ]);
    }
}
