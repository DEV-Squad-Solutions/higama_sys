<?php

use App\Models\Center;
use App\Support\DefaultInstructions;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    /** Puts the Elsharawy Recovery flyer in as editable content, only for that center and only when it has none yet. */
    public function up(): void
    {
        $c = Center::withoutGlobalScopes()->where('slug', 'elsharawy-recovery')->first();
        if (! $c) return;
        $content = $c->content ?? [];
        if (! empty($content['instructions'])) return;
        $content['instructions'] = DefaultInstructions::elsharawy();
        $c->content = $content;
        $c->save();
    }

    public function down(): void {}
};
