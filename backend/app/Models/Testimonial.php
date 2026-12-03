<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Testimonial extends Model
{
    use Concerns\BelongsToCenter;
    protected $fillable = ['user_id', 'name', 'role', 'text', 'rating', 'is_published'];
    protected function casts(): array { return ['is_published' => 'boolean', 'rating' => 'integer']; }
}
