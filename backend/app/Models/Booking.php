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
    /** Notification-only email to a registered user's account address. Guests have no email and get none. Never blocks the booking. */
    public function mailClient(string $kind): void
    {
        try {
            $email = $this->user_id ? User::withoutGlobalScopes()->whereKey($this->user_id)->value('email') : null;
            if (! $email) return;
            \App\Support\MailSettings::send($email, new \App\Mail\BookingNoticeMail($this, $kind));
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Booking notice mail failed: ' . $e->getMessage());
        }
    }

    public function notifyAdmins(): void
    {
        try {
            \App\Support\WebPush::notifyAdmins($this->center_id, ['title' => 'حجز جديد', 'body' => 'افتح لوحة الإدارة لمشاهدة التفاصيل.', 'url' => '/c/' . (\App\Models\Center::withoutGlobalScopes()->whereKey($this->center_id)->value('slug') ?: '') . '/admin/bookings']);
        } catch (\Throwable $e) { report($e); }
    }

    /** The doctor on this booking gets a generic push on his own phone. No client name, service or time on a lock screen. */
    public function notifyDoctor(): void
    {
        try {
            if (! $this->specialist_id) return;
            $uid = \App\Models\Specialist::withoutGlobalScopes()->whereKey($this->specialist_id)->value('user_id');
            if (! $uid) return;                                   // a specialist without a login has no phone to ping
            if (\App\Models\User::withoutGlobalScopes()->whereKey($uid)->value('role') === 'admin') return;   // an admin who is also the doctor already hears it as admin: one push, not two
            \App\Support\WebPush::notifyUser((int) $uid, ['title' => 'حجز جديد', 'body' => 'عندك حجز جديد في جدولك.', 'url' => '/c/' . (\App\Models\Center::withoutGlobalScopes()->whereKey($this->center_id)->value('slug') ?: '') . '/admin/bookings']);
        } catch (\Throwable $e) { report($e); }
    }

    /** The customer uploaded the Vodafone transfer screenshot: the desk needs to look at it. */
    public function notifyAdminsOfProof(): void
    {
        try {
            \App\Support\WebPush::notifyAdmins($this->center_id, ['title' => 'إثبات تحويل جديد', 'body' => 'عميل رفع صورة التحويل. راجع الحجز.', 'url' => '/c/' . (\App\Models\Center::withoutGlobalScopes()->whereKey($this->center_id)->value('slug') ?: '') . '/admin/bookings']);
        } catch (\Throwable $e) { report($e); }
    }

    protected $casts = [
        'complaints'       => 'array',
        'conditions'       => 'array',
        'goals'            => 'array',
        'appointment_date' => 'date',
        'blood_thinner' => 'boolean',
        'proof_uploaded_at' => 'datetime',

    ];

    protected static function booted(): void
    {
        // Every new booking (guest, client or desk) pings the center's admin phones. Failures never block a booking.
        static::created(fn ($b) => $b->notifyAdmins());
        static::created(fn ($b) => $b->notifyDoctor());
        static::created(fn ($b) => \App\Support\CenterNotifier::booking($b));   // a copy to the centre's inbox
        static::created(fn ($b) => $b->mailClient('booking'));
        static::updated(function ($b) { if ($b->wasChanged('status') && $b->status === 'confirmed') $b->mailClient('confirmed'); });


        static::creating(function ($b) {
            $b->booking_ref = 'CS-' . strtoupper(\Illuminate\Support\Str::random(6));
        });
    }
    public function slot()
    {
        return $this->belongsTo(Slot::class);
    }
    public function user()         { return $this->belongsTo(User::class); }
    public function therapySession(){ return $this->belongsTo(TherapySession::class); }
}
