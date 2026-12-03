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
    /** Every way the same Egyptian mobile may have been stored: 01x…, 201x…, +201x…, 00201x…. */
    public static function phoneVariants(?string $phone): array
    {
        $n = \App\Support\Phone::normalize($phone);
        if (! $n || ! preg_match('/^01[0125][0-9]{8}$/', $n)) return [];
        $t = substr($n, 1);
        return [$n, '20' . $t, '+20' . $t, '0020' . $t];
    }

    /**
     * A signed-in client's bookings: only the ones made under the account (user_id).
     * Guest bookings are NOT matched by phone number: a typed, unverified number proves nothing.
     * They stay reachable through the guest proof-of-booking token until SMS verification exists.
     */
    public function scopeOwnedBy($q, $user)
    {
        return $q->where('user_id', $user->id);
    }

    public function isOwnedBy($user): bool
    {
        return $this->user_id !== null && (int) $this->user_id === (int) $user->id;
    }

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
        // Every new booking (guest, client or desk) pings the center's admin phones. Failures never block a booking.
        static::created(function ($b) {
            try {
                $name = $b->user?->name ?: ($b->guest_name ?: 'عميل');
                $svc = $b->therapySession?->name_ar ?: ($b->therapySession?->name ?: 'جلسة');
                $day = $b->appointment_date ? $b->appointment_date->format('Y-m-d') : '';
                $time = substr((string) ($b->appointment_start ?? $b->appointment_time), 0, 5);
                \App\Support\WebPush::notifyAdmins($b->center_id, ['title' => 'حجز جديد', 'body' => "$name - $svc - $day $time", 'url' => '/c/' . (\App\Models\Center::withoutGlobalScopes()->whereKey($b->center_id)->value('slug') ?: '') . '/admin/bookings']);
            } catch (\Throwable $e) { report($e); }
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
