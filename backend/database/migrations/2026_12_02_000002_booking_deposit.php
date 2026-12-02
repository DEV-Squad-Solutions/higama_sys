<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Optional booking deposit (down payment) per center, paid by mobile wallet (Vodafone Cash) through the gateway. */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('center_payment_settings', function (Blueprint $t) {
            $t->boolean('deposit_enabled')->default(false);
            $t->decimal('deposit_amount', 8, 2)->nullable();
            $t->string('keys_verified_hash', 64)->nullable();   // fingerprint of the keys+mode that passed a gateway check
            $t->timestamp('keys_verified_at')->nullable();
        });
        Schema::table('bookings', function (Blueprint $t) {
            $t->boolean('is_deposit')->default(false);   // payment_amount is a deposit, the rest is paid at the center
        });
    }

    public function down(): void
    {
        Schema::table('center_payment_settings', fn (Blueprint $t) => $t->dropColumn(['deposit_enabled', 'deposit_amount', 'keys_verified_hash', 'keys_verified_at']));
        Schema::table('bookings', fn (Blueprint $t) => $t->dropColumn('is_deposit'));
    }
};
