<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Consultation extends Model
{
    use \App\Models\Concerns\BelongsToCenter;
    protected $fillable = [
        'type',
        'name',
        'phone',
        'message',
        'doctor_reply',
        'status',
        'user_id',
    ];
    public function user()
{
    return $this->belongsTo(User::class);
}
}
