<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class RegisterController extends Controller
{
    public function __invoke(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email',
            'password' => 'required|string|min:8|max:128|confirmed',
            'password_confirmation' => 'required|min:8',
            'phone' => 'nullable|string|max:20',
            'age' => 'required|integer|min:1|max:120',
            'weight' => 'nullable|numeric|min:1|max:500'

        ]);

        $user = new User([
            'name' => $request->name,
            'email' => $request->email,
            'password' => $request->password,
            'phone' => $request->phone,
            'age' => $request->age,
            'weight' => $request->weight,
        ]);
        $user->forceFill(['role' => 'customer'])->save(); // role is never taken from input

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'user' => $user->fresh()->toSelf(),
            'token' => $token
        ]);
    }
}
