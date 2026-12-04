<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The customer's Vodafone Cash screenshot. The file lives on the private disk under a random name; only these two columns point at it. */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $t) {
            $t->string('proof_path', 120)->nullable();
            $t->timestamp('proof_uploaded_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', fn (Blueprint $t) => $t->dropColumn(['proof_path', 'proof_uploaded_at']));
    }
};
