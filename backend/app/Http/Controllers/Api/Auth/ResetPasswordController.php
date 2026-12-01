<?php
namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use App\Models\User;
use Carbon\Carbon;

class ResetPasswordController extends Controller
{
    public function __invoke(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'token' => 'required',
            'password' => 'required|string|min:8|max:128|confirmed'
        ]);

        $center = app(\App\Support\CurrentCenter::class)->get() ?? \App\Models\Center::default();
        $key = ForgotPasswordController::key($center->id, $request->email);
        $record = DB::table('password_reset_tokens')
            ->where('email', $key)
            ->first();

        if (
            !$record ||
            !hash_equals($record->token, hash('sha256', $request->token))
        ) {
            return response()->json([
                'message' => 'Invalid token'
            ], 400);
        }

        if (Carbon::parse($record->created_at)->addMinutes(15)->isPast()) {
            return response()->json([
                'message' => 'Token expired'
            ], 400);
        }

        $user = User::withoutGlobalScopes()->where('center_id', $center->id)->where('email', $request->email)->first();

        if (!$user) {
            return response()->json([
                'message' => 'User not found'
            ], 404);
        }

        $user->update([
            'password' => $request->password // 'hashed' cast
        ]);
        $user->tokens()->delete(); // sign out every existing session/token

        DB::table('password_reset_tokens')
            ->where('email', $key)
            ->delete();

        return response()->json([
            'message' => 'Password reset successful'
        ]);
    }
}
