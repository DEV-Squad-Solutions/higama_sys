<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Multi-center: one row per center, every data table gets center_id.
 * Existing data is moved into the first center (nothing is deleted).
 */
return new class extends Migration {
    private array $scoped = ['therapy_sessions', 'slots', 'bookings', 'consultations', 'work_schedules', 'blocked_slots'];

    public function up(): void
    {
        Schema::create('centers', function (Blueprint $t) {
            $t->id();
            $t->string('slug', 80)->unique();
            $t->string('name');
            $t->string('name_ar')->nullable();
            $t->string('tagline')->nullable();
            $t->text('description')->nullable();
            $t->string('phone', 30)->nullable();
            $t->string('whatsapp', 30)->nullable();
            $t->string('email')->nullable();
            $t->string('address')->nullable();
            $t->string('city')->nullable();
            $t->decimal('lat', 10, 7)->nullable();
            $t->decimal('lng', 10, 7)->nullable();
            $t->string('map_url', 500)->nullable();
            $t->string('logo_path')->nullable();
            $t->json('theme')->nullable();
            $t->json('socials')->nullable();
            $t->boolean('is_active')->default(true);
            $t->timestamps();
        });

        $centerId = DB::table('centers')->insertGetId([
            'slug' => 'elsharawy-recovery',
            'name' => 'ELSHARAWY RECOVERY',
            'name_ar' => 'الشراوي ريكفري',
            'is_active' => true,
            'created_at' => now(), 'updated_at' => now(),
        ]);

        foreach (array_merge(['users'], $this->scoped) as $tbl) {
            Schema::table($tbl, function (Blueprint $t) {
                $t->foreignId('center_id')->nullable()->constrained('centers')->cascadeOnDelete();
            });
        }

        // Everything that exists today belongs to the first center.
        foreach ($this->scoped as $tbl) {
            DB::table($tbl)->update(['center_id' => $centerId]);
        }
        DB::table('users')->update(['center_id' => $centerId]);

        Schema::table('users', function (Blueprint $t) {
            $t->string('role', 20)->default('customer')->change();
            $t->string('email')->nullable()->change();
            $t->dropUnique(['email']);
            $t->unique(['center_id', 'email']);
            $t->index(['center_id', 'phone']);
        });
        Schema::table('slots', function (Blueprint $t) {
            $t->dropUnique(['date', 'start_time']);
            $t->unique(['center_id', 'date', 'start_time']);
        });
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropUnique(['appointment_date', 'appointment_time']);
            $t->unique(['center_id', 'appointment_date', 'appointment_time']);
        });
        Schema::table('work_schedules', function (Blueprint $t) {
            $t->dropUnique(['day_of_week']);
            $t->unique(['center_id', 'day_of_week']);
        });
    }

    public function down(): void
    {
        Schema::table('work_schedules', function (Blueprint $t) {
            $t->dropUnique(['center_id', 'day_of_week']);
            $t->unique(['day_of_week']);
        });
        Schema::table('bookings', function (Blueprint $t) {
            $t->dropUnique(['center_id', 'appointment_date', 'appointment_time']);
            $t->unique(['appointment_date', 'appointment_time']);
        });
        Schema::table('slots', function (Blueprint $t) {
            $t->dropUnique(['center_id', 'date', 'start_time']);
            $t->unique(['date', 'start_time']);
        });
        Schema::table('users', function (Blueprint $t) {
            $t->dropIndex(['center_id', 'phone']);
            $t->dropUnique(['center_id', 'email']);
            $t->unique(['email']);
        });
        foreach (array_merge(['users'], $this->scoped) as $tbl) {
            Schema::table($tbl, function (Blueprint $t) {
                $t->dropConstrainedForeignId('center_id');
            });
        }
        Schema::dropIfExists('centers');
    }
};
