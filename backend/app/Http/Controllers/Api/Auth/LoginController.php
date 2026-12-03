<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\Center;
use App\Models\User;
use App\Support\CurrentCenter;
use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/**
 * One login for everyone: the identifier is an email or a phone number.
 * A super admin signs in from any center; a center admin or customer only in their own center.
 */
class LoginController extends Controller
{
    public function __invoke(Request $request)
    {
        $data = $request->validate([
            'identifier' => 'required_without:email|string|max:255',
            'email' => 'required_without:identifier|string|max:255',
            'password' => 'required|string|max:128',
        ]);
        $id = trim($data['identifier'] ?? $data['email']);
        $phone = Phone::normalize($id);
        $center = app(CurrentCenter::class)->get() ?? Center::default();

        // Per-account lockout on top of the per-IP throttle, so a spread-out guessing attack stops too.
        $lockKey = 'login:' . $center->id . ':' . mb_strtolower($id);
        if (\App\Support\SlidingWindow::tooMany($lockKey, 10, 900)) {
            return response()->json(['message' => 'Too many attempts. Try again later.'], 429);
        }

        $users = User::withoutGlobalScopes()
            ->where(function ($q) use ($id, $phone) {
                $q->whereRaw('lower(email) = ?', [mb_strtolower($id)]);
                if ($phone) $q->orWhere('phone', $phone);
            })
            ->where(fn ($q) => $q->where('center_id', $center->id)->orWhere('role', 'super_admin'))
            ->get();

        $user = $users->first(fn ($u) => Hash::check($data['password'], $u->password))
            // Pasted passwords often carry a stray space or newline at the end.
            ?? $users->first(fn ($u) => trim($data['password']) !== $data['password'] && Hash::check(trim($data['password']), $u->password));
        if (! $user) {
            \App\Support\SlidingWindow::hit($lockKey, 900);
            \App\Models\AuditLog::record('auth.login_failed', null, $center->id, null, 401);
            return response()->json(['message' => 'Invalid credentials'], 401);
        }

        // A deactivated specialist cannot sign in (data is kept; the admin can re-activate).
        if ($user->role === 'specialist' && \App\Models\Specialist::withoutGlobalScopes()->where('user_id', $user->id)->where('is_active', false)->exists()) {
            return response()->json(['message' => 'الحساب ده موقوف. كلّم أدمن المركز.'], 403);
        }

        // A client who signed up with an email must confirm it first (the right password proves it is their account, so a fresh code is sent).
        if ($user->verification_required && ! $user->email_verified_at) {
            \App\Support\SlidingWindow::clear($lockKey, 900);
            $sent = \App\Support\EmailOtp::issue($user);
            return response()->json([
                'message' => 'لازم تأكد إيميلك الأول. بعتنالك كود من 6 أرقام.', 'error' => 'EMAIL_NOT_VERIFIED',
                'email' => $user->email, 'email_masked' => \App\Support\EmailOtp::mask($user->email), 'code_sent' => $sent['sent'], 'wait' => $sent['wait'] ?: \App\Support\EmailOtp::COOLDOWN,
            ] + (isset($sent['dev_code']) ? ['dev_code' => $sent['dev_code']] : []), 403);
        }

        \App\Support\SlidingWindow::clear($lockKey, 900);
        $user->forceFill(['last_login_at' => now()])->save();
        if ($user->role !== 'customer') \App\Models\AuditLog::record('auth.login', $user, $user->center_id ?? $center->id, $user->id, 200);

        return response()->json([
            'user' => $user->toSelf(),
            'token' => $user->createToken('auth-token')->plainTextToken,
        ]);
    }
}
