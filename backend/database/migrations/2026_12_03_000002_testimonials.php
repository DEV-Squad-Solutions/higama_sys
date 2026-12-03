<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('testimonials', function (Blueprint $t) {
            $t->id();
            $t->foreignId('center_id')->constrained('centers')->cascadeOnDelete();
            $t->string('name');
            $t->string('role')->nullable();
            $t->text('text');
            $t->unsignedTinyInteger('rating')->default(5);
            $t->boolean('is_published')->default(true);
            $t->timestamps();
            $t->index(['center_id', 'is_published']);
        });
    }

    public function down(): void { Schema::dropIfExists('testimonials'); }
};
