<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Per-center payment settings (each owner's own Kashier account) and payment state on bookings. */
return new class extends Migration {
    public function up(): void
    {
        Schema::create('center_payment_settings', function (Blueprint $t) {
            $t->id();
            $t->foreignId('center_id')->unique()->constrained()->cascadeOnDelete();
            $t->boolean('pay_at_center')->default(true);
            $t->boolean('card_enabled')->default(false);
            $t->boolean('wallet_enabled')->default(false);
            $t->boolean('instapay_enabled')->default(false);
            $t->string('mode', 8)->default('test');          // test | live (Kashier keys are mode-scoped)
            $t->text('merchant_id')->nullable();             // encrypted
            $t->text('api_key')->nullable();                 // encrypted, write-only
            $t->text('secret_key')->nullable();              // encrypted, write-only
            $t->string('payout_note', 500)->nullable();      // owner's note about where money lands (display only)
            $t->timestamps();
        });

        Schema::table('bookings', function (Blueprint $t) {
            $t->string('payment_method', 10)->default('center');   // center | online
            $t->string('payment_channel', 10)->nullable();         // card | wallet | instapay
            $t->string('payment_status', 12)->default('unpaid');   // unpaid | pending | paid | failed | expired
            $t->decimal('payment_amount', 8, 2)->nullable();
            $t->string('payment_session', 80)->nullable();
            $t->string('payment_txn', 80)->nullable();
            $t->timestamp('payment_expires_at')->nullable();
            $t->timestamp('paid_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropColumn(['payment_method', 'payment_channel', 'payment_status', 'payment_amount', 'payment_session', 'payment_txn', 'payment_expires_at', 'paid_at']);
        });
        Schema::dropIfExists('center_payment_settings');
    }
};
