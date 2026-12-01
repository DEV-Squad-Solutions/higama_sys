<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('centers', function (Blueprint $t) {
            $t->json('content')->nullable();   // bilingual extras: about, footer texts, English names
        });

        Schema::table('therapy_sessions', function (Blueprint $t) {
            $t->string('name_en')->nullable();
            $t->text('description_en')->nullable();
            $t->string('category', 40)->nullable();
            $t->string('image_path')->nullable();
            $t->unsignedInteger('sort_order')->default(0);
        });

        Schema::table('users', function (Blueprint $t) {
            $t->json('perms')->nullable();     // staff permissions: settings, services, works, gallery, users
        });

        Schema::table('bookings', function (Blueprint $t) {
            $t->dropForeign(['user_id']);
        });
        Schema::table('bookings', function (Blueprint $t) {
            $t->unsignedBigInteger('user_id')->nullable()->change();
            $t->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
            $t->string('guest_name')->nullable();
            $t->string('guest_phone', 20)->nullable();
            $t->string('guest_token_hash', 64)->nullable()->index();
        });

        Schema::create('booking_feedback', function (Blueprint $t) {
            $t->id();
            $t->foreignId('center_id')->constrained('centers')->cascadeOnDelete();
            $t->foreignId('booking_id')->unique()->constrained('bookings')->cascadeOnDelete();
            $t->unsignedTinyInteger('rating');
            $t->string('comment', 500)->nullable();
            $t->timestamps();
        });

        Schema::create('branches', function (Blueprint $t) {
            $t->id();
            $t->foreignId('center_id')->constrained('centers')->cascadeOnDelete();
            $t->string('name');
            $t->string('address')->nullable();
            $t->decimal('lat', 10, 7)->nullable();
            $t->decimal('lng', 10, 7)->nullable();
            $t->string('maps_url', 500)->nullable();
            $t->boolean('is_primary')->default(false);
            $t->timestamps();
        });

        Schema::create('works', function (Blueprint $t) {
            $t->id();
            $t->foreignId('center_id')->constrained('centers')->cascadeOnDelete();
            $t->string('title');
            $t->string('client')->nullable();
            $t->string('work_date', 7)->nullable();   // YYYY-MM
            $t->string('category', 20)->default('case');
            $t->text('description')->nullable();
            $t->string('result')->nullable();
            $t->string('image_path')->nullable();
            $t->boolean('is_published')->default(false);
            $t->timestamps();
            $t->index(['center_id', 'is_published']);
        });

        Schema::create('gallery_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('center_id')->constrained('centers')->cascadeOnDelete();
            $t->string('type', 10)->default('one');     // one | ba (before/after) | video
            $t->string('image_path')->nullable();
            $t->string('before_path')->nullable();
            $t->string('after_path')->nullable();
            $t->string('video_path')->nullable();
            $t->string('poster_path')->nullable();
            $t->unsignedSmallInteger('duration')->nullable();
            $t->string('caption')->nullable();
            $t->string('category', 40)->nullable();
            $t->text('description')->nullable();
            $t->boolean('consent')->default(false);     // patient consent: needed before publishing
            $t->boolean('is_published')->default(false);
            $t->timestamps();
            $t->index(['center_id', 'is_published']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gallery_items');
        Schema::dropIfExists('works');
        Schema::dropIfExists('branches');
        Schema::dropIfExists('booking_feedback');
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropIndex(['guest_token_hash']);
            $t->dropColumn(['guest_name', 'guest_phone', 'guest_token_hash']);
        });
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('perms'));
        Schema::table('therapy_sessions', fn (Blueprint $t) => $t->dropColumn(['name_en', 'description_en', 'category', 'image_path', 'sort_order']));
        Schema::table('centers', fn (Blueprint $t) => $t->dropColumn('content'));
    }
};
