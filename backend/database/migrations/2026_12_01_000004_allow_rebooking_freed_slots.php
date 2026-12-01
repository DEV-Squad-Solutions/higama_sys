<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The old unique key (center, date, time) also counted cancelled and completed bookings, so a freed slot
 * could never be booked again and the API answered 500. Double booking is stopped by the overlap check
 * in BookingController (pending/confirmed only, inside a transaction). Add the plain index first so
 * MySQL still has an index for the center foreign key when the unique one goes.
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $t) {
            $t->index(['center_id', 'appointment_date', 'appointment_time'], 'bookings_slot_lookup');
        });
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropUnique(['center_id', 'appointment_date', 'appointment_time']);
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $t) {
            $t->unique(['center_id', 'appointment_date', 'appointment_time']);
        });
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropIndex('bookings_slot_lookup');
        });
    }
};
