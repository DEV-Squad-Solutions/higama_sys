<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;

/**
 * First-run install: creates the very first admin. It works exactly once;
 * as soon as any admin exists both endpoints refuse (status says "installed").
 */
class SetupController extends Controller
{
    public function status()
    {
        return response()->json(['installed' => User::withoutGlobalScopes()->whereIn('role', ['admin', 'super_admin'])->exists()]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|min:2|max:255',
            'email' => 'required|email|max:255|unique:users,email',
            'password' => ['required', 'string', 'max:128', 'confirmed', Password::min(8)->mixedCase()->numbers()],
        ]);

        $user = DB::transaction(function () use ($data) {
            // Lock the admin rows so two simultaneous requests cannot both pass the check.
            if (User::withoutGlobalScopes()->whereIn('role', ['admin', 'super_admin'])->lockForUpdate()->exists()) {
                return null;
            }
            $u = new User(['name' => $data['name'], 'email' => $data['email'], 'password' => $data['password']]);
            $u->forceFill(['role' => 'admin'])->save();
            return $u;
        });

        if (! $user) {
            return response()->json(['message' => 'Setup already completed.'], 409);
        }

        return response()->json([
            'user' => $user->fresh()->toSelf(),
            'token' => $user->createToken('auth-token')->plainTextToken,
        ], 201);
    }
}
