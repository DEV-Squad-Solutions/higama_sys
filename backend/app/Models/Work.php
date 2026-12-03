<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Work extends Model
{
    use Concerns\BelongsToCenter;
    protected $fillable = ['title', 'client', 'work_date', 'category', 'description', 'result', 'image_path', 'video_path', 'is_published'];
    protected $appends = ['image_url', 'video_url'];
    protected function casts(): array { return ['is_published' => 'boolean']; }
    public function getVideoUrlAttribute(): ?string { return $this->video_path ? Storage::disk('public')->url($this->video_path) : null; }
    public function getImageUrlAttribute(): ?string { return $this->image_path ? Storage::disk('public')->url($this->image_path) : null; }
}
