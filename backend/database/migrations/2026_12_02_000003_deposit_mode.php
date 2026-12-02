<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Deposit mode per center: one fixed amount for every booking, or an amount set on each service. */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('center_payment_settings', fn (Blueprint $t) => $t->string('deposit_mode', 12)->default('fixed'));
        Schema::table('therapy_sessions', fn (Blueprint $t) => $t->decimal('deposit_amount', 8, 2)->nullable());
    }

    public function down(): void
    {
        Schema::table('center_payment_settings', fn (Blueprint $t) => $t->dropColumn('deposit_mode'));
        Schema::table('therapy_sessions', fn (Blueprint $t) => $t->dropColumn('deposit_amount'));
    }
};
