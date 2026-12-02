<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable  , HasApiTokens;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
    'name',
    'email',
    'password',
    'phone',
    'age',
    'weight',
    'bio',

];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'center_id',
        'verification_required',
        'password',
        'remember_token',
        'google_id',
        'avatar_path',
        'bio',
        'email_verified_at',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'perms' => 'array',
        ];
    }
    protected static function booted(): void
    {
        // Center admins only ever see users of their own center. Auth/login lookups
        // pass through withoutGlobalScopes() explicitly.
        static::addGlobalScope('center', function ($q) {
            $id = app(\App\Support\CurrentCenter::class)->id();
            if ($id !== null) {
                $q->where('users.center_id', $id);
            }
        });
        static::creating(function (User $u) {
            if ($u->center_id === null && $u->role !== 'super_admin') {
                $u->center_id = app(\App\Support\CurrentCenter::class)->id() ?? \App\Models\Center::default()->id;
            }
        });
    }

    public function isSuperAdmin(): bool
    {
        return $this->role === 'super_admin';
    }

    // Relations
    public function bookings()
    {
        return $this->hasMany(Booking::class);
    }

    /** Fields a user may see about THEIR OWN account (login, /me, profile update). */
    public const SELF_FIELDS = ['id', 'name', 'email', 'phone', 'age', 'weight', 'role', 'center_id', 'perms', 'created_at', 'updated_at'];

    public function toSelf(): array
    {
        return $this->only(self::SELF_FIELDS) + ['bio' => $this->bio, 'email_verified' => (bool) $this->email_verified_at, 'is_specialist' => \App\Models\Specialist::withoutGlobalScopes()->where('user_id', $this->id)->exists(), 'avatar_url' => $this->avatar_path ? \Illuminate\Support\Facades\Storage::disk('public')->url($this->avatar_path) : null];
    }

    public function center()
    {
        return $this->belongsTo(Center::class);
    }

    // Helpers
    public function isAdmin(): bool
    {
        return in_array($this->role, ['admin', 'super_admin'], true);
    }
    /** Who manages bookings of the center: admins and the center's specialists. */
    public function isBookingStaff(): bool
    {
        return in_array($this->role, ['admin', 'super_admin', 'specialist'], true);
    }
    public function consultations()
{
    return $this->hasMany(Consultation::class);
}
}
