<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\RequirePerm;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/** A center admin adds staff members and decides which areas each can manage. */
class StaffController extends Controller
{
    public function index()
    {
        return response()->json(User::whereIn('role', ['staff'])->select(['id', 'name', 'email', 'phone', 'perms', 'created_at'])->get());
    }

    public function store(Request $r)
    {
        $cid = app(\App\Support\CurrentCenter::class)->id();
        abort_if(! $cid, 400, 'Pick a center with the X-Center header.');
        $r->merge(['phone' => Phone::normalize($r->input('phone'))]);
        $d = $r->validate([
            'name' => 'required|string|min:2|max:255',
            'email' => ['nullable', 'required_without:phone', 'email', 'max:255', Rule::unique('users', 'email')->where('center_id', $cid)],
            'phone' => ['nullable', 'required_without:email', 'string', 'max:20', new \App\Rules\EgyptianPhone(), Rule::unique('users', 'phone')->where('center_id', $cid)],
            'password' => ['required', 'string', 'max:128', Password::min(8)->mixedCase()->numbers()],
            'perms' => 'required|array|min:1',
            'perms.*' => ['string', Rule::in(RequirePerm::KEYS)],
        ]);
        $u = new User(['name' => $d['name'], 'email' => $d['email'] ?? null, 'phone' => $d['phone'] ?? null, 'password' => $d['password']]);
        $u->forceFill(['role' => 'staff', 'center_id' => $cid, 'perms' => array_values(array_unique($d['perms']))])->save();
        return response()->json($u->only(['id', 'name', 'email', 'phone', 'perms']), 201);
    }

    public function update(Request $r, int $id)
    {
        $u = User::where('role', 'staff')->findOrFail($id);
        $d = $r->validate(['perms' => 'required|array|min:1', 'perms.*' => ['string', Rule::in(RequirePerm::KEYS)]]);
        $u->forceFill(['perms' => array_values(array_unique($d['perms']))])->save();
        return response()->json($u->only(['id', 'name', 'perms']));
    }
}
