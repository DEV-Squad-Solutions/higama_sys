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
        'guest_name', 'guest_phone', 'guest_email', 'specialist_id',
    ];
    protected $hidden = ['confirm_token_hash', 'guest_token_hash', 'payment_session', 'payment_txn', 'proof_path'];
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

    /** Generic on purpose: a lock screen must not show client names, services or times. Never blocks a booking. */
    public function notifyAdmins(): void
    {
        try {
            \App\Support\WebPush::notifyAdmins($this->center_id, ['title' => 'حجز جديد', 'body' => 'افتح لوحة الإدارة لمشاهدة التفاصيل.', 'url' => '/c/' . (\App\Models\Center::withoutGlobalScopes()->whereKey($this->center_id)->value('slug') ?: '') . '/admin/bookings']);
        } catch (\Throwable $e) { report($e); }
    }

    /** Generic text: the owner opens the dashboard to see which booking needs a decision. */
    public function notifyLatePayment(): void
    {
        try {
            \App\Support\WebPush::notifyAdmins($this->center_id, ['title' => 'دفعة متأخرة تحتاج مراجعة', 'body' => 'افتح لوحة الإدارة لمشاهدة التفاصيل.', 'url' => '/c/' . (\App\Models\Center::withoutGlobalScopes()->whereKey($this->center_id)->value('slug') ?: '') . '/admin/bookings']);
        } catch (\Throwable $e) { report($e); }
    }

    /** The client's own devices get a generic nudge that a booking still waits for their OK (no details on the lock screen). */
    public function notifyClientConfirm(): void
    {
        if (! $this->user_id) return;
        try {
            $slug = \App\Models\Center::withoutGlobalScopes()->whereKey($this->center_id)->value('slug') ?: '';
            \App\Support\WebPush::notifyUser($this->user_id, [
                'title' => 'حجزك محتاج تأكيد',
                'body' => 'افتح التطبيق وأكّد الحجز قبل ما المدة تخلص.',
                'url' => '/c/' . $slug . '/bookings',
            ]);
        } catch (\Throwable $e) { report($e); }
    }

    /**
     * A reminder while the confirmation window is closing. Runs on ordinary traffic (no cron needed),
     * at most once every few minutes, and marks each booking so it is reminded only once.
     */
    public static function sendDueConfirmReminders(int $withinMinutes = 15): void
    {
        try {
            if (! \Illuminate\Support\Facades\Cache::add('booking-confirm-reminders', 1, 300)) return;
            $due = static::withoutGlobalScopes()
                ->where('status', 'pending')->whereNull('email_confirmed_at')->whereNull('confirm_reminded_at')
                ->whereNotNull('confirm_expires_at')
                ->where('confirm_expires_at', '<=', now()->addMinutes($withinMinutes))
                ->where('confirm_expires_at', '>', now())
                ->where('payment_status', '!=', 'paid')
                ->limit(50)->get();
            foreach ($due as $b) {
                $b->forceFill(['confirm_reminded_at' => now()])->save();
                $b->notifyClientConfirm();
            }
        } catch (\Throwable $e) { report($e); }
    }

    /**
     * The single place a pending booking becomes confirmed. Both conditions must hold:
     *  - paid, when the booking is an online/deposit one;
     *  - the client pressed the email link, when an email confirmation was requested for it.
     * Safe to call in any order and more than once: a booking is confirmed exactly once. Never revives a cancelled booking.
     */
    public function settle(): bool
    {
        $b = static::withoutGlobalScopes()->find($this->id);
        if (! $b || $b->status !== 'pending') return false;
        if ($b->payment_method === 'online' && $b->payment_status !== 'paid') return false;
        $needsEmail = $b->confirm_token_hash !== null;
        if ($needsEmail && $b->email_confirmed_at === null) return false;
        $b->forceFill(['status' => 'confirmed', 'confirm_expires_at' => null])->save();
        if ($needsEmail) $b->notifyAdmins();   // gated bookings were not announced at creation
        $this->setRawAttributes($b->getAttributes(), true);
        return true;
    }

    protected $appends = ['awaiting_email'];

    /** True while the booking waits for the client to press the link in the confirmation email. */
    public function getAwaitingEmailAttribute(): bool
    {
        return $this->status === 'pending' && $this->confirm_expires_at !== null && $this->email_confirmed_at === null;
    }

    protected $casts = [
        'complaints'       => 'array',
        'conditions'       => 'array',
        'goals'            => 'array',
        'appointment_date' => 'date',
        'blood_thinner' => 'boolean',
        'is_deposit' => 'boolean',
        'confirm_expires_at' => 'datetime',
        'email_confirmed_at' => 'datetime',
        'confirm_reminded_at' => 'datetime',

    ];

    protected static function booted(): void
    {
        // A paid booking that gets cancelled (by the customer or the admin) creates a refund due, minus the center's fee.
        static::saving(function ($b) {
            // Once the center (or anyone) moves a booking out of pending, the email hold no longer applies.
            if ($b->isDirty('status') && $b->status !== 'pending') $b->confirm_expires_at = null;
            if ($b->isDirty('status') && $b->status === 'cancelled' && $b->payment_status === 'paid' && ($b->refund_status ?? 'none') === 'none') {
                $fee = (int) (CenterPaymentSetting::where('center_id', $b->center_id)->value('refund_fee_percent') ?? 10);
                $b->refund_amount = round((float) $b->payment_amount * (100 - $fee) / 100, 2);
                $b->refund_status = 'due';
            }
        });
        // Every new booking (guest, client or desk) pings the center's admin phones. Failures never block a booking.
        static::created(function ($b) {
            if ($b->confirm_expires_at !== null) return;   // waits for the client's email confirmation; admins hear about it then
            $b->notifyAdmins();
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
        // Bookings the client never confirmed by email give their slot back.
        // A booking that is already paid is never auto-cancelled here (that would strand the client's money): it stays pending for the owner.
        static::withoutGlobalScopes()->where('status', 'pending')->whereNull('email_confirmed_at')->where('payment_status', '!=', 'paid')
            ->whereNotNull('confirm_expires_at')->where('confirm_expires_at', '<', now())
            ->update(['status' => 'cancelled', 'confirm_expires_at' => null]);
    }

    public function slot()
    {
        return $this->belongsTo(Slot::class);
    }
    public function user()         { return $this->belongsTo(User::class); }
    public function therapySession(){ return $this->belongsTo(TherapySession::class); }
}
