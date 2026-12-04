<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('media', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('center_id')->nullable()->index();
            $t->unsignedBigInteger('user_id')->nullable();
            $t->string('kind', 20);
            $t->string('disk', 20);
            $t->string('path')->index();
            $t->string('thumb_path')->nullable();
            $t->string('mime', 60);
            $t->unsignedBigInteger('size')->default(0);
            $t->unsignedInteger('width')->default(0);
            $t->unsignedInteger('height')->default(0);
            $t->timestamps();
        });
    }

    public function down(): void { Schema::dropIfExists('media'); }
};
