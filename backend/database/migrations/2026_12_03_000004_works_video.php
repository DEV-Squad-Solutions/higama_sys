<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('works', function (Blueprint $t) {
            $t->string('video_path')->nullable()->after('image_path');
        });
    }

    public function down(): void
    {
        Schema::table('works', function (Blueprint $t) {
            $t->dropColumn('video_path');
        });
    }
};
