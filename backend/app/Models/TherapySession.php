<?php

namespace App\Models;
use Illuminate\Support\Facades\Storage;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class TherapySession extends Model
{
    use \App\Models\Concerns\BelongsToCenter;
    use HasFactory;

    protected $fillable = [
        'name', 'name_ar', 'description',
        'duration_minutes', 'price', 'is_active', "icon",
        'name_en', 'description_en', 'category', 'image_path', 'sort_order', 'deposit_amount'
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'price'     => 'float',
        'deposit_amount' => 'float',
    ];
    protected $appends = ['icon_url', 'image_url'];


public function getImageUrlAttribute()
{
    return $this->image_path ? Storage::disk('public')->url($this->image_path) : null;
}
public function getIconUrlAttribute()
{
    return $this->icon ? Storage::disk('public')->url($this->icon) : null;
}
    public function bookings()
    {
        return $this->hasMany(Booking::class);
    }
}

