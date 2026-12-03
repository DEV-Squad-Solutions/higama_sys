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
            'email' => ['required', 'email', 'max:255',
                \Illuminate\Validation\Rule::unique('users', 'email')->where('center_id', $center->id)],
            'phone' => ['nullable', 'string', 'max:20', new \App\Rules\EgyptianPhone(),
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
        // The account stays closed until the client enters the 6-digit code sent to this email: no token yet.
        $user->forceFill(['role' => 'customer', 'verification_required' => true])->save(); // role is never taken from input

        $sent = \App\Support\EmailOtp::issue($user);

        return response()->json([
            'needs_verification' => true,
            'email' => $user->email,
            'email_masked' => \App\Support\EmailOtp::mask($user->email),
            'code_sent' => $sent['sent'],
            'wait' => \App\Support\EmailOtp::COOLDOWN,
            'expires_in' => \App\Support\EmailOtp::TTL_MIN * 60,
        ] + (isset($sent['dev_code']) ? ['dev_code' => $sent['dev_code']] : []), 201);
    }
}
