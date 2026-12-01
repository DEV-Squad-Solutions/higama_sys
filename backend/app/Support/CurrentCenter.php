<?php

namespace App\Support;

use App\Models\Center;

/** Holds the center the current request works in. Set by ResolveCenter, read by BelongsToCenter. */
class CurrentCenter
{
    private ?Center $center = null;

    public function set(?Center $c): void { $this->center = $c; }
    public function get(): ?Center { return $this->center; }
    public function id(): ?int { return $this->center?->id; }
}
