<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $t) {
            $t->string('guest_email')->nullable();
            $t->string('confirm_token_hash', 64)->nullable();
            $t->timestamp('confirm_expires_at')->nullable()->index();
            $t->timestamp('email_confirmed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropColumn(['guest_email', 'confirm_token_hash', 'confirm_expires_at', 'email_confirmed_at']);
        });
    }
};
