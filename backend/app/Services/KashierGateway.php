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
    public function createCheckout(Booking $b, CenterPaymentSetting $s, string $channel, string $returnUrl, string $frontBase): string
    {
        if (config('payments.driver') === 'stub') {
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
