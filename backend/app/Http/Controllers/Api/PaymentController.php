<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Center;
use App\Models\CenterPaymentSetting;
use App\Services\KashierGateway;
use App\Support\CurrentCenter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class PaymentController extends Controller
{
    private function center(): Center
    {
        return app(CurrentCenter::class)->get() ?? Center::default();
    }

    /** Public: how can a customer pay at this center. Never exposes keys. */
    public function options()
    {
        $s = CenterPaymentSetting::forCenter($this->center()->id);
        $ch = $s->onlineChannels();
        return response()->json(['pay_at_center' => $s->pay_at_center || ! $ch, 'online' => $ch, 'deposit' => $s->depositActive() ? ['mode' => $s->deposit_mode, 'amount' => (float) $s->deposit_amount, 'channel' => 'wallet', 'services' => $s->deposit_mode === 'per_service' ? \App\Models\TherapySession::where('deposit_amount', '>', 0)->pluck('deposit_amount', 'id')->map(fn ($v) => (float) $v)->all() : (object) []] : null, 'email_ok' => ($ch || $s->depositActive()) ? \App\Support\MailSettings::delivers() : true, 'currency' => config('payments.currency'), 'refund_fee_percent' => (int) $s->refund_fee_percent]);
    }

    // ---- center admin -------------------------------------------------
    public function show()
    {
        return response()->json(CenterPaymentSetting::forCenter($this->center()->id)->toAdmin());
    }

    public function update(Request $request)
    {
        $d = $request->validate([
            'pay_at_center' => 'sometimes|boolean', 'card_enabled' => 'sometimes|boolean', 'wallet_enabled' => 'sometimes|boolean',
            'instapay_enabled' => 'sometimes|boolean', 'mode' => 'sometimes|in:test,live', 'payout_note' => 'nullable|string|max:500',
            'deposit_enabled' => 'sometimes|boolean', 'deposit_amount' => 'nullable|numeric|min:1|max:100000', 'deposit_mode' => 'sometimes|in:fixed,per_service', 'refund_fee_percent' => 'sometimes|integer|min:0|max:100', 'merchant_id' => 'nullable|string|max:120', 'api_key' => 'nullable|string|max:500', 'secret_key' => 'nullable|string|max:500',
        ]);
        $s = CenterPaymentSetting::forCenter($this->center()->id);
        // Blank key field = keep the saved key. Keys are write-only.
        foreach (['merchant_id', 'api_key', 'secret_key'] as $k) {
            if (! filled($d[$k] ?? null)) unset($d[$k]);
        }
        $before = $s->keysFingerprint();
        $s->fill($d);
        $turnedOff = false;
        if ($s->deposit_enabled && $s->keysFingerprint() !== $before) { $s->deposit_enabled = false; $turnedOff = true; }   // new keys / mode: verify again first
        $wantsOnline = $s->card_enabled || $s->wallet_enabled || $s->instapay_enabled;
        if ($wantsOnline && ! $s->hasKeys()) {
            return response()->json(['message' => 'أدخل بيانات حساب كاشير (Merchant ID و API Key و Secret Key) قبل تفعيل الدفع الأونلاين.', 'error' => 'KEYS_REQUIRED'], 422);
        }
        if ($s->deposit_enabled && (! $s->hasKeys() || ! $s->keysVerified())) {
            return response()->json(['message' => 'مينفعش تفعّل العربون الإجباري قبل ما تربط حساب كاشير الخاص بمركزك وتتأكد من المفاتيح. العربون بيتدفع على حساب مركزك إنت، فلازم الحساب يكون متصل الأول.', 'error' => 'DEPOSIT_NEEDS_GATEWAY'], 422);
        }
        if ($s->deposit_enabled && (($s->deposit_mode === 'fixed' && (float) $s->deposit_amount <= 0) || ! $s->wallet_enabled || ! $s->keysVerified())) {
            return response()->json(['message' => 'لتفعيل عربون الحجز: اكتب مبلغ العربون (أو اختار عربون لكل خدمة)، وفعّل محافظ الموبايل (فودافون كاش)، وأدخل بيانات كاشير واضغط (تحقق من المفاتيح) لحد ما تتأكد.', 'error' => 'DEPOSIT_NEEDS_WALLET'], 422);
        }
        if (! $wantsOnline && ! $s->pay_at_center) {
            return response()->json(['message' => 'لازم تفضّل طريقة دفع واحدة على الأقل (الدفع في المركز أو أونلاين).', 'error' => 'NO_PAYMENT_METHOD'], 422);
        }
        $s->save();
        return response()->json($s->toAdmin() + ($turnedOff ? ['deposit_turned_off' => true] : []));
    }

    /** Checks the saved keys against the gateway and remembers the result for exactly these keys. Never echoes a key. */
    public function verifyKeys(KashierGateway $gw)
    {
        $s = CenterPaymentSetting::forCenter($this->center()->id);
        $r = $gw->verifyKeys($s);
        $s->forceFill(['keys_verified_hash' => $r['ok'] ? $s->keysFingerprint() : null, 'keys_verified_at' => $r['ok'] ? now() : null])->save();
        return response()->json($r + ['settings' => $s->toAdmin()], 200);
    }

    /** The owner marks a refund as paid after sending it from the Kashier dashboard. */
    public function refundDone(Booking $booking)
    {
        abort_unless($booking->refund_status === 'due', 422, 'مفيش استرداد مستحق على الحجز ده.');
        $booking->forceFill(['refund_status' => 'refunded'])->save();
        return response()->json(['ok' => true, 'refund_status' => 'refunded']);
    }

    // ---- Kashier -> us ------------------------------------------------
    public function webhook(Request $request)
    {
        $data = (array) $request->input('data', []);
        $order = (string) ($data['merchantOrderId'] ?? '');
        if (! preg_match('/^BK(\d+)$/', $order, $m)) return response()->json(['message' => 'bad order'], 400);
        $b = Booking::withoutGlobalScopes()->find((int) $m[1]);
        $s = $b ? CenterPaymentSetting::where('center_id', $b->center_id)->first() : null;
        if (! $b || ! $s || ! $s->hasKeys()) return response()->json(['message' => 'unknown order'], 404);

        $given = (string) $request->header('x-kashier-signature');
        if (! hash_equals(KashierGateway::signature($data, $s->api_key), $given)) {
            Log::warning('Kashier webhook with bad signature for booking ' . $b->id);
            return response()->json(['message' => 'bad signature'], 401);
        }
        return $this->apply($b, $data);
    }

    /** Applies a verified payment result. Safe to receive twice. */
    private function apply(Booking $b, array $data)
    {
        $status = $data['status'] ?? '';
        if (in_array($b->payment_status, ['paid', 'late_review'], true)) return response()->json(['ok' => true, 'duplicate' => true]);
        if ($status === 'SUCCESS') {
            if (abs((float) ($data['amount'] ?? 0) - (float) $b->payment_amount) > 0.001 || ($data['currency'] ?? '') !== config('payments.currency')) {
                Log::error('Kashier amount/currency mismatch for booking ' . $b->id);
                return response()->json(['message' => 'amount mismatch'], 422);
            }
            if ($b->status === 'cancelled') {
                // Money arrived after the hold ended (or after a cancel). The slot is NOT revived and no refund rule is applied here:
                // the booking is flagged for the owner to review (refund or rebook is the owner's / Ahmed's policy decision).
                $b->forceFill(['payment_status' => 'late_review', 'refund_status' => 'review', 'payment_txn' => $data['transactionId'] ?? null, 'paid_at' => now()])->save();
                Log::warning('Booking ' . $b->id . ' was paid after it was cancelled/expired; flagged for owner review, slot not revived.');
                $b->notifyLatePayment();
                return response()->json(['ok' => true, 'late' => true]);
            }
            $b->forceFill(['payment_status' => 'paid', 'payment_txn' => $data['transactionId'] ?? null, 'paid_at' => now()])->save();
            $b->settle();   // confirmed only once the email step (if any) is also done
        } elseif ($status === 'FAILURE') {
            $b->forceFill(['payment_status' => 'failed', 'status' => $b->status === 'pending' ? 'cancelled' : $b->status])->save();
        }
        return response()->json(['ok' => true]);
    }

    // ---- local test checkout (driver "stub" only) ---------------------
    public function stub(Request $request, Booking $booking, string $result)
    {
        abort_unless(KashierGateway::stubAllowed(), 404);
        abort_unless(hash_equals((string) $booking->payment_session, (string) $request->input('s')), 403);
        abort_unless(in_array($result, ['pay', 'fail'], true), 404);
        $s = CenterPaymentSetting::where('center_id', $booking->center_id)->firstOrFail();
        $data = ['merchantOrderId' => KashierGateway::orderId($booking), 'kashierOrderId' => 'stub-' . $booking->id, 'orderReference' => 'STUB-' . $booking->id,
            'transactionId' => 'STUB-TX-' . $booking->id, 'status' => $result === 'pay' ? 'SUCCESS' : 'FAILURE', 'method' => $booking->payment_channel,
            'amount' => (float) $booking->payment_amount, 'currency' => config('payments.currency'), 'channel' => 'stub', 'transactionResponseCode' => $result === 'pay' ? '00' : '51'];
        $data['signatureKeys'] = ['amount', 'channel', 'currency', 'kashierOrderId', 'merchantOrderId', 'method', 'orderReference', 'status', 'transactionId', 'transactionResponseCode'];
        // Goes through the same signed-webhook path as the real thing.
        $req = Request::create('/api/payments/kashier/webhook', 'POST', ['event' => 'pay', 'data' => $data], [], [], ['HTTP_X_KASHIER_SIGNATURE' => KashierGateway::signature($data, $s->api_key)]);
        return $this->webhook($req);
    }

    public function stubInfo(Request $request, Booking $booking)
    {
        abort_unless(KashierGateway::stubAllowed(), 404);
        abort_unless(hash_equals((string) $booking->payment_session, (string) $request->query('s')), 403);
        return response()->json(['amount' => $booking->payment_amount, 'channel' => $booking->payment_channel, 'status' => $booking->payment_status]);
    }
}
