<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Specialist extends Model
{
    use Concerns\BelongsToCenter;
    protected $fillable = ['name', 'title', 'bio', 'photo_path', 'is_active', 'sort_order', 'hours', 'days_off'];
    protected $hidden = ['user_id'];
    protected $appends = ['photo_url', 'has_login'];
    public function getHasLoginAttribute(): bool { return (bool) $this->user_id; }
    protected function casts(): array { return ['is_active' => 'boolean', 'hours' => 'array', 'days_off' => 'array']; }
    public function getPhotoUrlAttribute(): ?string { return $this->photo_path ? Storage::disk('public')->url($this->photo_path) : null; }

    public function scopeActive($q) { return $q->where('is_active', true); }
}
