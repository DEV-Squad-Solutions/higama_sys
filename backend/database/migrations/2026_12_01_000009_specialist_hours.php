<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Each specialist can have own weekly hours: {"0":{"start":"10:00","end":"14:00"}, ...} (0 = Sunday). NULL = follows the center hours. */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('specialists', fn (Blueprint $t) => $t->json('hours')->nullable());
    }

    public function down(): void
    {
        Schema::table('specialists', fn (Blueprint $t) => $t->dropColumn('hours'));
    }
};
