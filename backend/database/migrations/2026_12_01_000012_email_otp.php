<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('email_otps', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('user_id')->index();
            $t->unsignedBigInteger('center_id')->nullable()->index();
            $t->string('email');
            $t->string('code_hash', 64);
            $t->unsignedTinyInteger('attempts')->default(0);
            $t->timestamp('expires_at');
            $t->timestamp('last_sent_at');
            $t->timestamps();
        });
        // Only accounts created from now on (customer sign-up with an email) must confirm it before they can sign in.
        Schema::table('users', function (Blueprint $t) {
            $t->boolean('verification_required')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('verification_required'));
        Schema::dropIfExists('email_otps');
    }
};
