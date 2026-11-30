<?php


namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use Laravel\Socialite\Facades\Socialite;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class GoogleController extends Controller
{
    public function redirect()
    {
        return response()->json([
            'url' => Socialite::driver('google')->stateless()->redirect()->getTargetUrl()
        ]);
    }

    public function callback()
    {
        $googleUser = Socialite::driver('google')->stateless()->user();

        $raw = (array) ($googleUser->user ?? []);
        $verified = filter_var($raw['email_verified'] ?? $raw['verified_email'] ?? false, FILTER_VALIDATE_BOOLEAN);
        if (!$googleUser->email || !$verified) {
            return response()->json(['message' => 'Google account email is not verified'], 403);
        }

        $user = User::where('email', $googleUser->email)->first();

        if (!$user) {
            $user = new User([
                'name' => $googleUser->name,
                'email' => $googleUser->email,
                'password' => Hash::make(str()->random(32)),
            ]);
            $user->forceFill(['google_id' => $googleUser->id, 'role' => 'customer', 'email_verified_at' => now()])->save();
        } elseif ($user->google_id === null) {
            // First Google login for an existing account: link it (email is verified by Google).
            $user->forceFill(['google_id' => $googleUser->id])->save();
        } elseif (!hash_equals((string) $user->google_id, (string) $googleUser->id)) {
            // Account already linked to a different Google identity: refuse.
            return response()->json(['message' => 'This email is linked to another Google account'], 403);
        }

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'user' => $user->toSelf(),
            'token' => $token
        ]);
    }
}
