<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Branch extends Model
{
    use Concerns\BelongsToCenter;
    protected $fillable = ['name', 'address', 'lat', 'lng', 'maps_url', 'is_primary'];
    protected function casts(): array { return ['is_primary' => 'boolean', 'lat' => 'float', 'lng' => 'float']; }
}
