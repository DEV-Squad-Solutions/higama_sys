<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CenterPaymentSetting extends Model
{
    protected $guarded = ['id'];
    // Keys never leave the server: not in toArray, not in JSON.
    protected $hidden = ['merchant_id', 'api_key', 'secret_key'];

    protected function casts(): array
    {
        return [
            'keys_verified_at' => 'datetime', 'deposit_enabled' => 'boolean', 'deposit_amount' => 'decimal:2', 'pay_at_center' => 'boolean', 'card_enabled' => 'boolean', 'wallet_enabled' => 'boolean', 'instapay_enabled' => 'boolean',
            'merchant_id' => 'encrypted', 'api_key' => 'encrypted', 'secret_key' => 'encrypted',
        ];
    }

    public static function forCenter(int $centerId): self
    {
        $row = static::firstOrCreate(['center_id' => $centerId]);
        return $row->wasRecentlyCreated ? $row->refresh() : $row;   // load the column defaults of a new row
    }

    public function hasKeys(): bool
    {
        return filled($this->merchant_id) && filled($this->api_key) && filled($this->secret_key);
    }

    /** Channels a customer can use online right now. */
    public function onlineChannels(): array
    {
        if (! $this->hasKeys()) return [];
        return array_values(array_filter(['card', 'wallet', 'instapay'], fn ($c) => $this->{$c . '_enabled'}));
    }

    protected $hiddenExtra = [];

    public function keysFingerprint(): string
    {
        return hash_hmac('sha256', implode('|', [$this->merchant_id, $this->api_key, $this->secret_key, $this->mode]), (string) config('app.key'));
    }

    /** True only while the saved keys are exactly the ones that passed the gateway check (changing a key or the mode un-verifies). */
    public function keysVerified(): bool
    {
        return $this->hasKeys() && filled($this->keys_verified_hash) && hash_equals($this->keys_verified_hash, $this->keysFingerprint());
    }

    /** The deposit for one service under this center's mode (0 = none for that service). Never more than the price. */
    public function depositFor(TherapySession $session): float
    {
        $amt = $this->deposit_mode === 'per_service' ? (float) $session->deposit_amount : (float) $this->deposit_amount;
        return $amt > 0 ? ((float) $session->price > 0 ? min($amt, (float) $session->price) : $amt) : 0.0;
    }

    /** A deposit is in force only when the gateway can take a wallet payment right now. */
    public function depositActive(): bool
    {
        return $this->deposit_enabled && $this->keysVerified() && ($this->deposit_mode === 'per_service' || (float) $this->deposit_amount > 0) && in_array('wallet', $this->onlineChannels(), true);
    }

    /** What the owner may see: never the keys, only whether they are saved. */
    public function toAdmin(): array
    {
        return [
            'pay_at_center' => $this->pay_at_center, 'card_enabled' => $this->card_enabled, 'wallet_enabled' => $this->wallet_enabled,
            'instapay_enabled' => $this->instapay_enabled, 'mode' => $this->mode, 'payout_note' => $this->payout_note,
            'merchant_id_saved' => filled($this->merchant_id), 'api_key_saved' => filled($this->api_key), 'secret_key_saved' => filled($this->secret_key),
            'simulated' => \App\Services\KashierGateway::stubAllowed(),
            'online_ready' => $this->hasKeys(), 'keys_verified' => $this->keysVerified(), 'keys_verified_at' => $this->keysVerified() ? $this->keys_verified_at?->toIso8601String() : null, 'deposit_enabled' => $this->deposit_enabled, 'deposit_mode' => $this->deposit_mode, 'deposit_amount' => $this->deposit_amount !== null ? (float) $this->deposit_amount : null, 'deposit_active' => $this->depositActive(), 'refund_fee_percent' => (int) $this->refund_fee_percent,
        ];
    }
}
