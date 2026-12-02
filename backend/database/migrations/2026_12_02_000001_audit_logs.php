<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Append-only record of who did what, where and when. Never stores request bodies, passwords or tokens. */
return new class extends Migration {
    public function up(): void
    {
        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('center_id')->nullable()->index();
            $t->unsignedBigInteger('actor_id')->nullable()->index();
            $t->string('actor_name')->nullable();
            $t->string('actor_role', 30)->nullable();
            $t->string('action', 160);
            $t->unsignedBigInteger('target_id')->nullable();
            $t->unsignedSmallInteger('status')->nullable();
            $t->string('ip', 64)->nullable();
            $t->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
    }
};
