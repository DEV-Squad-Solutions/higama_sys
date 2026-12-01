<?php

namespace App\Models\Concerns;

use App\Models\Center;
use App\Support\CurrentCenter;
use Illuminate\Database\Eloquent\Builder;

/** Rows are visible and created only inside the request's center. */
trait BelongsToCenter
{
    protected static function bootBelongsToCenter(): void
    {
        static::addGlobalScope('center', function (Builder $q) {
            $id = app(CurrentCenter::class)->id();
            if ($id !== null) {
                $q->where($q->getModel()->getTable() . '.center_id', $id);
            }
        });
        static::creating(function ($m) {
            if ($m->center_id === null) {
                $m->center_id = app(CurrentCenter::class)->id() ?? Center::default()->id;
            }
        });
    }

    public function initializeBelongsToCenter(): void
    {
        $this->makeHidden('center_id');
    }

    public function center()
    {
        return $this->belongsTo(Center::class);
    }
}
