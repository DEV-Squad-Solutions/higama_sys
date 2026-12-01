<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\Center;
use App\Models\User;
use App\Support\CurrentCenter;
use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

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

        $users = User::withoutGlobalScopes()
            ->where(function ($q) use ($id, $phone) {
                $q->where('email', $id);
                if ($phone) $q->orWhere('phone', $phone);
            })
            ->where(fn ($q) => $q->where('center_id', $center->id)->orWhere('role', 'super_admin'))
            ->get();

        $user = $users->first(fn ($u) => Hash::check($data['password'], $u->password));
        if (! $user) {
            return response()->json(['message' => 'Invalid credentials'], 401);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        return response()->json([
            'user' => $user->toSelf(),
            'token' => $user->createToken('auth-token')->plainTextToken,
        ]);
    }
}
