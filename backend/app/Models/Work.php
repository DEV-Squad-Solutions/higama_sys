<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Work extends Model
{
    use Concerns\BelongsToCenter;
    protected $fillable = ['title', 'client', 'work_date', 'category', 'description', 'result', 'image_path', 'is_published'];
    protected $appends = ['image_url'];
    protected function casts(): array { return ['is_published' => 'boolean']; }
    public function getImageUrlAttribute(): ?string { return $this->image_path ? Storage::disk('public')->url($this->image_path) : null; }
}
