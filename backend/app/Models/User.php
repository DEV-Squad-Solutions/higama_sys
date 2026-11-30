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

];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'google_id',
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
        ];
    }
    // Relations
    public function bookings()
    {
        return $this->hasMany(Booking::class);
    }

    /** Fields a user may see about THEIR OWN account (login, /me, profile update). */
    public const SELF_FIELDS = ['id', 'name', 'email', 'phone', 'age', 'weight', 'role', 'created_at', 'updated_at'];

    public function toSelf(): array
    {
        return $this->only(self::SELF_FIELDS);
    }

    // Helpers
    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }
    public function consultations()
{
    return $this->hasMany(Consultation::class);
}
}
