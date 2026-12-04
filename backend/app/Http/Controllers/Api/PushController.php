<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\WebPush;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Desk and doctor phones subscribe here: the desk hears about new bookings, proofs and consultations, a doctor hears about his own bookings. */
class PushController extends Controller
{
    private function guard(Request $r)
    {
        abort_unless(in_array($r->user()?->role, ['admin', 'specialist'], true), 403, 'للأدمن والدكتور بس');
        return $r->user();
    }

    public function key(Request $r)
    {
        $this->guard($r);
        return response()->json(['key' => WebPush::publicKey()]);
    }

    public function subscribe(Request $r)
    {
        $u = $this->guard($r);
        $d = $r->validate([
            'endpoint' => ['required', 'url', 'max:1000', 'starts_with:https://'],
            'keys.p256dh' => ['required', 'string', 'max:200'],
            'keys.auth' => ['required', 'string', 'max:100'],
        ]);
        DB::table('push_subscriptions')->updateOrInsert(['endpoint_hash' => hash('sha256', $d['endpoint'])], [
            'user_id' => $u->id, 'center_id' => $u->center_id, 'endpoint' => $d['endpoint'],
            'p256dh' => $d['keys']['p256dh'], 'auth' => $d['keys']['auth'], 'updated_at' => now(), 'created_at' => now(),
        ]);
        return response()->json(['ok' => true], 201);
    }

    public function unsubscribe(Request $r)
    {
        $u = $this->guard($r);
        $e = (string) $r->input('endpoint');
        DB::table('push_subscriptions')->where('user_id', $u->id)->where('endpoint_hash', hash('sha256', $e))->delete();
        return response()->json(['ok' => true]);
    }

    public function test(Request $r)
    {
        $u = $this->guard($r);
        $sent = 0;
        foreach (DB::table('push_subscriptions')->where('user_id', $u->id)->get() as $s) {
            if (WebPush::send($s, ['title' => 'تجربة الإشعارات', 'body' => 'الإشعارات شغالة على الموبايل ده.', 'url' => '/']) < 300) $sent++;
        }
        return response()->json(['sent' => $sent]);
    }
}
