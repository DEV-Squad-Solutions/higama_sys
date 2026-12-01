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
        $center = app(\App\Support\CurrentCenter::class)->get() ?? \App\Models\Center::default();
        $request->merge(['phone' => \App\Support\Phone::normalize($request->input('phone'))]);
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['nullable', 'required_without:phone', 'email', 'max:255',
                \Illuminate\Validation\Rule::unique('users', 'email')->where('center_id', $center->id)],
            'phone' => ['nullable', 'required_without:email', 'string', 'max:20', new \App\Rules\EgyptianPhone(),
                \Illuminate\Validation\Rule::unique('users', 'phone')->where('center_id', $center->id)],
            'password' => 'required|string|min:8|max:128|confirmed',
            'age' => 'nullable|integer|min:1|max:120',
            'weight' => 'nullable|numeric|min:1|max:500',
        ]);

        $user = new User([
            'name' => $request->name,
            'email' => $request->email ?: null,
            'password' => $request->password,
            'phone' => $request->phone,
            'age' => $request->age,
            'weight' => $request->weight,
        ]);
        $user->forceFill(['role' => 'customer'])->save(); // role is never taken from input

        $mailSent = EmailVerificationController::send($user);

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'user' => $user->fresh()->toSelf(),
            'token' => $token,
            'verification_sent' => $mailSent,
        ]);
    }
}
