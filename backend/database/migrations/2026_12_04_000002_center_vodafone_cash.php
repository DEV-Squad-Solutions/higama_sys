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
            $t->string('pay_mode', 8)->default('full');         // full = the customer sends the whole price, fixed = a deposit
            $t->decimal('pay_deposit', 8, 2)->nullable();       // the deposit when pay_mode = fixed
        });
    }

    public function down(): void
    {
        Schema::table('centers', fn (Blueprint $t) => $t->dropColumn(['vodafone_number', 'payment_note', 'pay_mode', 'pay_deposit']));
    }
};
