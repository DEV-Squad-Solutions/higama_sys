<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** A specialist can have a login (a user with role "specialist" inside the center). */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('specialists', fn (Blueprint $t) => $t->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete());
    }

    public function down(): void
    {
        Schema::table('specialists', fn (Blueprint $t) => $t->dropConstrainedForeignId('user_id'));
    }
};
