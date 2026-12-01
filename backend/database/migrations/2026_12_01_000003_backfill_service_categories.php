<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Existing services get a category from their name so the new filters work from day one. */
return new class extends Migration {
    public function up(): void
    {
        $map = [['حجام', 'cupping'], ['مساج', 'massage'], ['ريكاف', 'recovery'], ['ريكفر', 'recovery']];
        foreach (DB::table('therapy_sessions')->whereNull('category')->get(['id', 'name_ar', 'name']) as $s) {
            $cat = 'other';
            foreach ($map as [$kw, $c]) {
                if (str_contains($s->name_ar, $kw) || stripos($s->name, $kw) !== false) { $cat = $c; break; }
            }
            DB::table('therapy_sessions')->where('id', $s->id)->update(['category' => $cat]);
        }
    }

    public function down(): void {}
};
