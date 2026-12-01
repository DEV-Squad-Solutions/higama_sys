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
        return response()->json(['pay_at_center' => $s->pay_at_center || ! $ch, 'online' => $ch, 'currency' => config('payments.currency'), 'refund_fee_percent' => (int) $s->refund_fee_percent]);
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
            'refund_fee_percent' => 'sometimes|integer|min:0|max:100', 'merchant_id' => 'nullable|string|max:120', 'api_key' => 'nullable|string|max:500', 'secret_key' => 'nullable|string|max:500',
        ]);
        $s = CenterPaymentSetting::forCenter($this->center()->id);
        // Blank key field = keep the saved key. Keys are write-only.
        foreach (['merchant_id', 'api_key', 'secret_key'] as $k) {
            if (! filled($d[$k] ?? null)) unset($d[$k]);
        }
        $s->fill($d);
        $wantsOnline = $s->card_enabled || $s->wallet_enabled || $s->instapay_enabled;
        if ($wantsOnline && ! $s->hasKeys()) {
            return response()->json(['message' => 'أدخل بيانات حساب كاشير (Merchant ID و API Key و Secret Key) قبل تفعيل الدفع الأونلاين.', 'error' => 'KEYS_REQUIRED'], 422);
        }
        if (! $wantsOnline && ! $s->pay_at_center) {
            return response()->json(['message' => 'لازم تفضّل طريقة دفع واحدة على الأقل (الدفع في المركز أو أونلاين).', 'error' => 'NO_PAYMENT_METHOD'], 422);
        }
        $s->save();
        return response()->json($s->toAdmin());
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
        if ($b->payment_status === 'paid') return response()->json(['ok' => true, 'duplicate' => true]);
        if ($status === 'SUCCESS') {
            if (abs((float) ($data['amount'] ?? 0) - (float) $b->payment_amount) > 0.001 || ($data['currency'] ?? '') !== config('payments.currency')) {
                Log::error('Kashier amount/currency mismatch for booking ' . $b->id);
                return response()->json(['message' => 'amount mismatch'], 422);
            }
            $late = $b->status === 'cancelled'; // paid after the hold expired: the owner must refund or rebook
            $b->forceFill(['payment_status' => 'paid', 'payment_txn' => $data['transactionId'] ?? null, 'paid_at' => now()]);
            if (! $late) $b->status = 'confirmed';
            $b->save();
            if ($late) Log::warning('Booking ' . $b->id . ' was paid after its hold expired; needs manual refund/rebook.');
        } elseif ($status === 'FAILURE') {
            $b->forceFill(['payment_status' => 'failed', 'status' => $b->status === 'pending' ? 'cancelled' : $b->status])->save();
        }
        return response()->json(['ok' => true]);
    }

    // ---- local test checkout (driver "stub" only) ---------------------
    public function stub(Request $request, Booking $booking, string $result)
    {
        abort_unless(config('payments.driver') === 'stub', 404);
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
        abort_unless(config('payments.driver') === 'stub', 404);
        abort_unless(hash_equals((string) $booking->payment_session, (string) $request->query('s')), 403);
        return response()->json(['amount' => $booking->payment_amount, 'channel' => $booking->payment_channel, 'status' => $booking->payment_status]);
    }
}
