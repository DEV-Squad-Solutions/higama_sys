<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** A center can have several specialists (doctors). Each booking can name one; availability is per specialist. */
return new class extends Migration {
    public function up(): void
    {
        Schema::create('specialists', function (Blueprint $t) {
            $t->id();
            $t->foreignId('center_id')->constrained()->cascadeOnDelete();
            $t->string('name');
            $t->string('title')->nullable();          // e.g. "أخصائي حجامة"
            $t->string('bio', 600)->nullable();
            $t->string('photo_path')->nullable();
            $t->boolean('is_active')->default(true);
            $t->unsignedInteger('sort_order')->default(0);
            $t->timestamps();
            $t->index(['center_id', 'is_active']);
        });
        Schema::table('bookings', function (Blueprint $t) {
            $t->foreignId('specialist_id')->nullable()->constrained('specialists')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropConstrainedForeignId('specialist_id');
        });
        Schema::dropIfExists('specialists');
    }
};
