<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\Center;
use App\Models\User;
use App\Support\CurrentCenter;
use App\Support\EmailOtp;
use Illuminate\Http\Request;

/** Email confirmation by a 6-digit code, scoped to the center the request comes from. */
class EmailOtpController extends Controller
{
    private function find(Request $r, string $email): ?User
    {
        $center = app(CurrentCenter::class)->get() ?? Center::default();
        return User::withoutGlobalScopes()->whereRaw('lower(email) = ?', [mb_strtolower(trim($email))])->where('center_id', $center->id)->first();
    }

    /** POST /auth/email/otp/send  { email }: always answers the same way, so it can't be used to look up who has an account. */
    public function send(Request $request)
    {
        $d = $request->validate(['email' => 'required|email|max:255']);
        $u = $this->find($request, $d['email']);
        $res = ['sent' => false, 'wait' => 0];
        if ($u && $u->verification_required && ! $u->email_verified_at) {
            $res = EmailOtp::issue($u);
            if (($res['reason'] ?? '') === 'cooldown') {
                return response()->json(['message' => 'استنى ' . $res['wait'] . ' ثانية قبل ما تطلب كود جديد.', 'error' => 'OTP_COOLDOWN', 'wait' => $res['wait']], 429);
            }
            if (($res['reason'] ?? '') === 'hourly') {
                return response()->json(['message' => 'طلبت كودات كتير. جرّب بعد شوية.', 'error' => 'OTP_LIMIT', 'wait' => $res['wait']], 429);
            }
        }
        return response()->json(['message' => 'لو الإيميل ده مسجل وغير مؤكد، بعتنا له كود من 6 أرقام.', 'wait' => $res['wait'] ?: EmailOtp::COOLDOWN, 'expires_in' => EmailOtp::TTL_MIN * 60] + (isset($res['dev_code']) ? ['dev_code' => $res['dev_code']] : []));
    }

    /** POST /auth/email/otp/confirm  { email, code }: confirms, then signs the client in. */
    public function confirm(Request $request)
    {
        $d = $request->validate(['email' => 'required|email|max:255', 'code' => ['required', 'string', 'regex:/^[0-9٠-٩]{6}$/u']]);
        $code = strtr($d['code'], ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']);
        $u = $this->find($request, $d['email']);
        $fail = fn (string $m, string $e, int $s = 422) => response()->json(['message' => $m, 'error' => $e], $s);
        if (! $u || ! $u->verification_required || $u->email_verified_at) {
            return $fail('الكود غلط أو انتهت صلاحيته. اطلب كود جديد.', 'OTP_INVALID');
        }
        $r = EmailOtp::check($u, $code);
        if ($r === 'ok') {
            $u->forceFill(['email_verified_at' => now(), 'verification_required' => false, 'last_login_at' => now()])->save();
            return response()->json(['user' => $u->fresh()->toSelf(), 'token' => $u->createToken('auth-token')->plainTextToken]);
        }
        return match ($r) {
            'bad' => $fail('الكود غلط. راجعه وجرّب تاني.', 'OTP_BAD'),
            'locked' => $fail('جرّبت كودات غلط كتير. اطلب كود جديد.', 'OTP_LOCKED', 429),
            'expired' => $fail('الكود انتهت صلاحيته. اطلب كود جديد.', 'OTP_EXPIRED'),
            default => $fail('الكود غلط أو انتهت صلاحيته. اطلب كود جديد.', 'OTP_INVALID'),
        };
    }
}
