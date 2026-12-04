<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Mail\VerifyEmailMail;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class EmailVerificationController extends Controller
{
    /** Sends the confirmation mail. A mail problem must never break signup, so it is logged and reported to the caller. */
    public static function send(User $user): bool
    {
        if (!$user->email || $user->email_verified_at) return false;
        try {
            if (! \App\Support\MailSettings::delivers()) return false;
            \App\Support\MailSettings::send($user->email, new VerifyEmailMail($user, $user->center?->slug));
            return true;
        } catch (\Throwable $e) {
            Log::error('Verification mail failed: ' . $e->getMessage());
            return false;
        }
    }

    public function resend(Request $request)
    {
        $user = $request->user();
        if (!$user->email) return response()->json(['message' => 'الحساب ده من غير إيميل.'], 422);
        if ($user->email_verified_at) return response()->json(['message' => 'الإيميل متأكد بالفعل.', 'verified' => true]);
        if (! self::send($user)) {
            return response()->json(['sent' => false, 'message' => 'خدمة البريد مش شغالة دلوقتي، فمقدرناش نبعتلك الرابط. جرّب بعد شوية أو كلّم المركز.', 'code' => 'mail_unavailable'], 503);
        }
        return response()->json(['sent' => true, 'message' => 'بعتنا لك رابط التأكيد.']);
    }

    public function verify(Request $request)
    {
        $d = $request->validate(['id' => 'required|integer', 'expires' => 'required|integer', 'token' => 'required|string']);
        $user = User::withoutGlobalScopes()->find($d['id']);
        $ok = $user && $user->email && $d['expires'] >= now()->timestamp
            && hash_equals(VerifyEmailMail::token($user, (int) $d['expires']), $d['token']);
        if (!$ok) return response()->json(['message' => 'الرابط غلط أو انتهت صلاحيته. اطلب رابط جديد من حسابك.'], 400);
        if (!$user->email_verified_at) $user->forceFill(['email_verified_at' => now()])->save();
        return response()->json(['message' => 'تم تأكيد الإيميل.', 'verified' => true]);
    }
}
