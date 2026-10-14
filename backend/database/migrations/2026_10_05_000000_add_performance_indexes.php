<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->index(['appointment_date', 'status'], 'bookings_date_status_index');
            $table->index(['user_id', 'appointment_date'], 'bookings_user_date_index');
        });

        Schema::table('blocked_slots', function (Blueprint $table) {
            $table->index('date', 'blocked_slots_date_index');
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropIndex('bookings_date_status_index');
            $table->dropIndex('bookings_user_date_index');
        });

        Schema::table('blocked_slots', function (Blueprint $table) {
            $table->dropIndex('blocked_slots_date_index');
        });
    }
};
