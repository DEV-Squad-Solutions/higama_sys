<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Dates a specialist is away: ["2026-12-25", ...]. Never bookable on these days. */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('specialists', fn (Blueprint $t) => $t->json('days_off')->nullable());
    }

    public function down(): void
    {
        Schema::table('specialists', fn (Blueprint $t) => $t->dropColumn('days_off'));
    }
};
