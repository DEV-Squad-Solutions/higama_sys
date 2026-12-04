<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Manual payment: the centre's Vodafone Cash number and an optional instruction line, both typed in the admin screen (never in code). */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('centers', function (Blueprint $t) {
            $t->string('vodafone_number', 30)->nullable();
            $t->string('payment_note', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('centers', fn (Blueprint $t) => $t->dropColumn(['vodafone_number', 'payment_note']));
    }
};
