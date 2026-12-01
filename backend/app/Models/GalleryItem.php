<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class GalleryItem extends Model
{
    use Concerns\BelongsToCenter;
    protected $fillable = ['type', 'image_path', 'before_path', 'after_path', 'video_path', 'poster_path', 'duration',
        'caption', 'category', 'description', 'consent', 'is_published'];
    protected $appends = ['image_url', 'before_url', 'after_url', 'video_url', 'poster_url'];
    protected function casts(): array { return ['consent' => 'boolean', 'is_published' => 'boolean']; }
    private function url(?string $p): ?string { return $p ? Storage::disk('public')->url($p) : null; }
    public function getImageUrlAttribute() { return $this->url($this->image_path); }
    public function getBeforeUrlAttribute() { return $this->url($this->before_path); }
    public function getAfterUrlAttribute() { return $this->url($this->after_path); }
    public function getVideoUrlAttribute() { return $this->url($this->video_path); }
    public function getPosterUrlAttribute() { return $this->url($this->poster_path); }
}
