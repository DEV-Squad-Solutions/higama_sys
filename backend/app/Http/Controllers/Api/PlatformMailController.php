<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\OtpMail;
use App\Models\User;
use App\Support\MailSettings;
use Illuminate\Http\Request;

/** Platform-wide email (SMTP) settings. Super admin only (route middleware can:super). */
class PlatformMailController extends Controller
{
    public function show()
    {
        return response()->json(MailSettings::view());
    }

    public function update(Request $request)
    {
        $d = $request->validate([
            'host' => ['required', 'string', 'max:190', 'regex:/^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$/'],
            'port' => ['required', 'integer', 'between:1,65535'],
            'encryption' => ['required', 'in:tls,ssl'],
            'username' => ['nullable', 'string', 'max:190'],
            'password' => ['nullable', 'string', 'max:300'],
            'clear_password' => ['nullable', 'boolean'],
            'from_address' => ['required', 'email:rfc', 'max:190'],
            'from_name' => ['nullable', 'string', 'max:80'],
            'templates' => ['nullable', 'array'],
            'templates.*.subject' => ['nullable', 'string', 'max:160'],
            'templates.*.intro' => ['nullable', 'string', 'max:500'],
        ]);
        MailSettings::save($d);
        return response()->json(MailSettings::view());
    }

    /** Removes the saved SMTP connection (host, port, login, sender) so a wrong host can be backed out from the screen. Message texts are kept. */
    public function destroy()
    {
        MailSettings::clearConnection();
        return response()->json(MailSettings::view());
    }

    /** Sends a sample confirmation email with the saved settings so the super admin can check it works. */
    public function test(Request $request)
    {
        $d = $request->validate(['to' => ['required', 'email:rfc', 'max:190']]);
        if (! MailSettings::configured()) return response()->json(['message' => 'احفظ إعدادات الإيميل الأول.'], 422);
        $u = new User(['name' => 'تجربة']);
        $u->setRelation('center', null);
        try {
            MailSettings::send($d['to'], new OtpMail($u, '123456', 10));
        } catch (\Throwable $e) {
            \Log::warning('Platform mail test failed: ' . $e->getMessage());
            return response()->json(['message' => 'فشل الإرسال: ' . mb_substr(preg_replace('/\s+/', ' ', $e->getMessage()), 0, 220)], 422);
        }
        return response()->json(['ok' => true]);
    }
}
