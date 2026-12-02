<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Admin booking delete is a soft delete: hidden from lists, recoverable, and the audit trail keeps who did it. */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $t) {
            $t->timestamp('deleted_at')->nullable()->index()->after('updated_at');
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropColumn('deleted_at');
        });
    }
};
