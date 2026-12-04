<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Mail\ResetPasswordMail;
use App\Models\Center;
use App\Models\User;
use App\Support\CurrentCenter;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class ForgotPasswordController extends Controller
{
    /** Reset tokens are kept per center, because the same email can have an account in two centers. */
    public static function key(int $centerId, string $email): string
    {
        return $centerId . ':' . mb_strtolower($email);
    }

    public function __invoke(Request $request)
    {
        $request->validate(['email' => 'required|email|max:255']);
        $generic = response()->json(['message' => 'If the email exists, a reset link has been sent']);
        // Platform-wide state, checked before any account lookup so it reveals nothing about which emails exist.
        $down = fn () => response()->json(['message' => 'خدمة البريد مش شغالة دلوقتي، فمقدرناش نبعتلك الرابط. جرّب بعد شوية أو كلّم المركز.', 'code' => 'mail_unavailable'], 503);
        if (! \App\Support\MailSettings::delivers()) {
            return $down();
        }

        $center = app(CurrentCenter::class)->get() ?? Center::default();
        $user = User::withoutGlobalScopes()->where('center_id', $center->id)->where('email', $request->email)->first();
        // Same answer for known and unknown emails (no account enumeration); no mail goes to an address without an account.
        if (!$user) {
            return $generic;
        }

        $token = Str::random(60);
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => self::key($center->id, $user->email)],
            ['token' => hash('sha256', $token), 'created_at' => Carbon::now()]
        );

        try {
            \App\Support\MailSettings::send($user->email, new ResetPasswordMail($token, $user->email, $center->slug));
        } catch (\Throwable $e) {
            Log::error('Reset mail failed: ' . $e->getMessage());
            return $down(); // a send that failed is never reported as sent
        }
        return $generic;
    }
}
