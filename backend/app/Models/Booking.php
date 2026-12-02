<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Support\Str;

class Booking extends Model
{
    use \App\Models\Concerns\BelongsToCenter, \Illuminate\Database\Eloquent\SoftDeletes;
    protected $fillable = [
        'user_id', 'therapy_session_id',
        'appointment_date', 'appointment_time',   // ← بدل slot_id
        'status', 'booking_ref', 'notes',
        'complaints', 'conditions', 'goals',
        'pain_level', 'injury_location',
        'appointment_start', 'appointment_end',
         'gender',
        'rehab_timing',
        'blood_thinner',
        'guest_name', 'guest_phone', 'specialist_id',
    ];
    protected $hidden = ['guest_token_hash', 'payment_session', 'payment_txn'];
    public function specialist() { return $this->belongsTo(Specialist::class); }
    public function feedback() { return $this->hasOne(BookingFeedback::class); }

    protected $casts = [
        'complaints'       => 'array',
        'conditions'       => 'array',
        'goals'            => 'array',
        'appointment_date' => 'date',
        'blood_thinner' => 'boolean',
        'is_deposit' => 'boolean',

    ];

    protected static function booted(): void
    {
        // A paid booking that gets cancelled (by the customer or the admin) creates a refund due, minus the center's fee.
        static::saving(function ($b) {
            if ($b->isDirty('status') && $b->status === 'cancelled' && $b->payment_status === 'paid' && ($b->refund_status ?? 'none') === 'none') {
                $fee = (int) (CenterPaymentSetting::where('center_id', $b->center_id)->value('refund_fee_percent') ?? 10);
                $b->refund_amount = round((float) $b->payment_amount * (100 - $fee) / 100, 2);
                $b->refund_status = 'due';
            }
        });
        static::creating(function ($b) {
            $b->booking_ref = 'CS-' . strtoupper(\Illuminate\Support\Str::random(6));
        });
    }
/** Online-payment bookings that were never paid give their slot back. */
    public static function releaseExpiredPayments(): void
    {
        static::withoutGlobalScopes()->where('payment_status', 'pending')->where('status', 'pending')
            ->where('payment_expires_at', '<', now())
            ->update(['status' => 'cancelled', 'payment_status' => 'expired']);
    }

    public function slot()
    {
        return $this->belongsTo(Slot::class);
    }
    public function user()         { return $this->belongsTo(User::class); }
    public function therapySession(){ return $this->belongsTo(TherapySession::class); }
}
