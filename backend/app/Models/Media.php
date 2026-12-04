<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One row per stored upload (picture or video). Used to find and clean up orphans. */
class Media extends Model
{
    protected $table = 'media';
    protected $guarded = [];
}
