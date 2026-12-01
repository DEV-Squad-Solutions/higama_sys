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
            'pay_at_center' => 'boolean', 'card_enabled' => 'boolean', 'wallet_enabled' => 'boolean', 'instapay_enabled' => 'boolean',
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

    /** What the owner may see: never the keys, only whether they are saved. */
    public function toAdmin(): array
    {
        return [
            'pay_at_center' => $this->pay_at_center, 'card_enabled' => $this->card_enabled, 'wallet_enabled' => $this->wallet_enabled,
            'instapay_enabled' => $this->instapay_enabled, 'mode' => $this->mode, 'payout_note' => $this->payout_note,
            'merchant_id_saved' => filled($this->merchant_id), 'api_key_saved' => filled($this->api_key), 'secret_key_saved' => filled($this->secret_key),
            'online_ready' => $this->hasKeys(), 'refund_fee_percent' => (int) $this->refund_fee_percent,
        ];
    }
}
