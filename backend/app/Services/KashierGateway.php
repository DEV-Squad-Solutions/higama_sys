<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\CenterPaymentSetting;
use Illuminate\Support\Facades\Http;

/**
 * Creates a Kashier checkout for a booking, using the owning center's own Kashier account.
 * driver "stub": a local fake checkout page (no network, no money). driver "http": the real Kashier API.
 */
class KashierGateway
{
    public static function orderId(Booking $b): string
    {
        return 'BK' . $b->id;
    }

    /** @return string the URL the customer is sent to in order to pay */
    /** The fake checkout exists for local/staging tests only. It can never be active when APP_ENV is production. */
    public static function stubAllowed(): bool
    {
        return config('payments.driver') === 'stub' && (! app()->environment('production') || config('payments.stub_in_production'));
    }

    public function createCheckout(Booking $b, CenterPaymentSetting $s, string $channel, string $returnUrl, string $frontBase): string
    {
        if (self::stubAllowed()) {
            return $frontBase . '/pay/stub?' . http_build_query(['b' => $b->id, 's' => $b->payment_session]);
        }
        if ($channel === 'instapay') {
            // InstaPay uses Kashier's separate Direct API (QR / request-to-pay), not the hosted session. Not built against the live API yet.
            throw new \RuntimeException('InstaPay checkout is not connected yet.');
        }
        $host = $s->mode === 'live' ? 'https://api.kashier.io' : 'https://test-api.kashier.io';
        $res = Http::timeout(15)->withHeaders(['Authorization' => $s->secret_key, 'api-key' => $s->api_key])
            ->post($host . '/v3/payment/sessions', [
                'expireAt' => now()->addMinutes(config('payments.hold_minutes'))->utc()->format('Y-m-d\TH:i:s.v\Z'),
                'maxFailureAttempts' => 3,
                'paymentType' => 'credit',
                'amount' => number_format((float) $b->payment_amount, 2, '.', ''),
                'currency' => config('payments.currency'),
                'order' => self::orderId($b),
                'merchantId' => $s->merchant_id,
                'merchantRedirect' => $returnUrl,
                'display' => 'ar',
                'type' => 'one-time',
                'allowedMethods' => $channel === 'wallet' ? 'wallet' : 'card',
            ]);
        $url = $res->json('sessionUrl');
        if (! $res->successful() || ! $url) {
            throw new \RuntimeException('Kashier refused the session (HTTP ' . $res->status() . ').');
        }
        return $url;
    }

    /**
     * Checks the saved keys without charging anyone: asks Kashier for a throw-away checkout session (never opened, expires in minutes).
     * Kashier rejects wrong keys with 401/403. driver "stub": no network, so it can only check that the keys are filled in.
     * @return array{ok:bool,checked:string,message:string}
     */
    public function verifyKeys(CenterPaymentSetting $s): array
    {
        if (! $s->hasKeys()) return ['ok' => false, 'checked' => 'none', 'message' => 'أدخل Merchant ID و API Key و Secret Key الأول.'];
        if (self::stubAllowed()) {
            return ['ok' => true, 'checked' => 'stub', 'message' => 'وضع التجربة: المفاتيح مكتوبة، لكن مفيش اتصال حقيقي بكاشير. التحقق الحقيقي بيشتغل لما يتفعّل الربط الحقيقي.'];
        }
        $host = $s->mode === 'live' ? 'https://api.kashier.io' : 'https://test-api.kashier.io';
        try {
            $res = Http::timeout(15)->withHeaders(['Authorization' => $s->secret_key, 'api-key' => $s->api_key])->post($host . '/v3/payment/sessions', [
                'expireAt' => now()->addMinutes(5)->utc()->format('Y-m-d\TH:i:s.v\Z'), 'maxFailureAttempts' => 1, 'paymentType' => 'credit', 'amount' => '1.00',
                'currency' => config('payments.currency'), 'order' => 'KEYCHECK' . now()->timestamp, 'merchantId' => $s->merchant_id, 'display' => 'ar',
                'type' => 'one-time', 'allowedMethods' => 'wallet',
            ]);
        } catch (\Throwable $e) {
            return ['ok' => false, 'checked' => 'http', 'message' => 'مقدرناش نتصل بكاشير دلوقتي. جرّب تاني بعد شوية.'];
        }
        if ($res->successful() && $res->json('sessionUrl')) return ['ok' => true, 'checked' => 'http', 'message' => 'كاشير قبل المفاتيح.'];
        $bad = in_array($res->status(), [401, 403], true);
        return ['ok' => false, 'checked' => 'http', 'message' => $bad ? 'كاشير رفض المفاتيح. راجع الـ Merchant ID والمفاتيح ووضع (تجريبي / حقيقي).' : 'كاشير ردّ بخطأ (' . $res->status() . '). راجع البيانات ووضع الحساب.'];
    }

    /** Kashier signs webhooks: HMAC-SHA256 (Payment API key) over the signatureKeys, sorted, URL-encoded. */
    public static function signature(array $data, string $apiKey): string
    {
        $keys = $data['signatureKeys'] ?? [];
        sort($keys);
        $pairs = [];
        foreach ($keys as $k) {
            $pairs[$k] = (string) ($data[$k] ?? '');
        }
        return hash_hmac('sha256', http_build_query($pairs, '', '&', PHP_QUERY_RFC3986), $apiKey);
    }
}
