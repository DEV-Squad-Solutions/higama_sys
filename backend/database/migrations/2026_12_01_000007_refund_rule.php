<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Refund rule per center: a cancelled paid booking is refunded minus a fee (default 10%). */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('center_payment_settings', function (Blueprint $t) {
            $t->unsignedTinyInteger('refund_fee_percent')->default(10);
        });
        Schema::table('bookings', function (Blueprint $t) {
            $t->decimal('refund_amount', 8, 2)->nullable();
            $t->string('refund_status', 10)->default('none');   // none | due | refunded
        });
    }

    public function down(): void
    {
        Schema::table('bookings', fn (Blueprint $t) => $t->dropColumn(['refund_amount', 'refund_status']));
        Schema::table('center_payment_settings', fn (Blueprint $t) => $t->dropColumn('refund_fee_percent'));
    }
};
