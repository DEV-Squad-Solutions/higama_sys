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
    if ($request->filled('phone')) $request->merge(['phone' => \App\Support\Phone::normalize($request->input('phone'))]);

    $center = fn ($q) => $user->center_id === null ? $q->whereNull('center_id') : $q->where('center_id', $user->center_id);
    $validated = $request->validate([
        'name'   => 'sometimes|string|max:255',
        'email'  => ['sometimes', 'email', 'max:255', \Illuminate\Validation\Rule::unique('users', 'email')->ignore($user->id)->where($center)],
        'phone'  => ['nullable', 'string', 'max:20', new \App\Rules\EgyptianPhone(), \Illuminate\Validation\Rule::unique('users', 'phone')->ignore($user->id)->where($center)],
        'age'    => 'nullable|integer|min:1|max:120',
        'weight' => 'nullable|numeric|min:1|max:500',
        'bio'    => 'nullable|string|max:600',
        // changing the password requires the current one
        'password' => 'nullable|string|min:8|max:128|confirmed',
        'current_password' => 'required_with:password|nullable|string|current_password:sanctum',
    ], ['current_password.current_password' => 'الباسورد الحالي غلط.']);

    // A new email changes how the account signs in, so it needs the current password and must be confirmed again.
    $emailChanged = isset($validated['email']) && mb_strtolower($validated['email']) !== mb_strtolower((string) $user->email);
    if ($emailChanged) {
        if (! $request->filled('current_password') || ! \Illuminate\Support\Facades\Hash::check((string) $request->input('current_password'), $user->password)) {
            return response()->json(['message' => 'اكتب الباسورد الحالي عشان تغيّر الإيميل.', 'errors' => ['current_password' => ['required']]], 422);
        }
        $validated['email_verified_at'] = null;
    } else {
        unset($validated['email']);
    }
    unset($validated['current_password']);
    if (empty($validated['password'])) {
        unset($validated['password']);
    } // otherwise the model's 'hashed' cast hashes it

    $user->forceFill($validated)->save();   // $validated holds only the fields checked above

    return response()->json([
        'message' => 'Profile updated successfully',
        'user' => $user->fresh()->toSelf()
    ]);

}
public function changePassword(Request $request)
{
    $data = $request->validate([
        'current_password' => 'required|string|max:128|current_password:sanctum',
        'password' => ['required', 'string', 'max:128', 'confirmed', 'different:current_password',
            \Illuminate\Validation\Rules\Password::min(8)->letters()->numbers()],
    ]);
    $user = $request->user();
    $user->update(['password' => $data['password']]); // 'hashed' cast
    // Sign out every other session; keep the one that just changed the password.
    $keep = $request->user()->currentAccessToken();
    $user->tokens()->when($keep && isset($keep->id), fn ($q) => $q->where('id', '!=', $keep->id))->delete();
    return response()->json(['message' => 'Password changed']);
}

public function avatar(Request $request)
{
    $request->validate(['photo' => 'required|file|mimes:jpg,jpeg,png,webp|max:3072'], ['photo.max' => 'الصورة أكبر من 3 ميجا.', 'photo.mimes' => 'الصورة لازم تكون JPG أو PNG أو WebP.']);
    $user = $request->user();
    $disk = \Illuminate\Support\Facades\Storage::disk('public');
    try { $path = app(\App\Media\MediaService::class)->storeImage($request->file('photo'), 'avatar', 'avatars', null, $user->id)['path']; } catch (\App\Media\MediaException $e) { abort(422, $e->getMessage()); }
    if ($user->avatar_path) app(\App\Media\MediaService::class)->delete($user->avatar_path, 'public');
    $user->forceFill(['avatar_path' => $path])->save();
    return response()->json(['user' => $user->fresh()->toSelf()]);
}

public function removeAvatar(Request $request)
{
    $user = $request->user();
    if ($user->avatar_path) app(\App\Media\MediaService::class)->delete($user->avatar_path, 'public');
    $user->forceFill(['avatar_path' => null])->save();
    return response()->json(['user' => $user->fresh()->toSelf()]);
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
