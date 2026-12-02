<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Who a weekday is for: everyone (default, so nothing changes for existing centers), men only, or women only.
        Schema::table('work_schedules', function (Blueprint $t) {
            $t->string('audience', 10)->default('all');
        });
    }

    public function down(): void
    {
        Schema::table('work_schedules', fn (Blueprint $t) => $t->dropColumn('audience'));
    }
};
