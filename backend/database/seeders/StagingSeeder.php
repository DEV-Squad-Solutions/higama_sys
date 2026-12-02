<?php

namespace Database\Seeders;

use App\Models\Center;
use App\Models\Specialist;
use App\Models\TherapySession;
use App\Models\User;
use App\Models\WorkSchedule;
use Illuminate\Database\Seeder;

/**
 * Demo data for a STAGING copy only (fake services, fake people). Never run on production.
 * Passwords come from the environment so nothing secret lives in the repo:
 *   STAGING_ADMIN_PASSWORD, STAGING_SPECIALIST_PASSWORD, STAGING_CUSTOMER_PASSWORD
 */
class StagingSeeder extends Seeder
{
    public function run(): void
    {
        $center = Center::default();
        app(\App\Support\CurrentCenter::class)->set($center);
        $center->update(['name' => 'Elsharawy Recovery (Staging)', 'whatsapp' => '01000000000', 'phone' => '01000000000', 'tagline' => 'نسخة تجريبية للمعاينة']);

        foreach (range(0, 6) as $d) {
            WorkSchedule::updateOrCreate(['day_of_week' => $d], ['start_time' => '10:00', 'end_time' => '20:00', 'slot_duration' => 60, 'is_active' => $d !== 5]);
        }
        foreach ([['Cupping', 'جلسة حجامة', 60, 300], ['Therapeutic Massage', 'مساج علاجي', 60, 400], ['Sports Recovery', 'تأهيل رياضي', 60, 500]] as [$n, $ar, $m, $p]) {
            TherapySession::create(['name' => $n, 'name_ar' => $ar, 'duration_minutes' => $m, 'price' => $p, 'is_active' => true]);
        }

        $admin = new User(['name' => 'أدمن المركز', 'email' => 'admin@staging.test', 'password' => env('STAGING_ADMIN_PASSWORD')]);
        $admin->forceFill(['role' => 'admin', 'center_id' => $center->id])->save();

        $days = fn ($a, $b) => array_fill_keys(range(0, 6), ['start' => $a, 'end' => $b]);
        $ahmed = Specialist::create(['name' => 'د. أحمد', 'title' => 'أخصائي حجامة', 'hours' => $days('10:00', '15:00')]);
        Specialist::create(['name' => 'د. منى', 'title' => 'علاج طبيعي', 'hours' => $days('14:00', '20:00')]);

        $sp = new User(['name' => 'د. أحمد', 'email' => 'doctor@staging.test', 'password' => env('STAGING_SPECIALIST_PASSWORD')]);
        $sp->forceFill(['role' => 'specialist', 'center_id' => $center->id])->save();
        $ahmed->forceFill(['user_id' => $sp->id])->save();

        if (env('STAGING_SUPER_PASSWORD')) {   // optional: only the screenshot job / a local demo sets this
            $s = new User(['name' => 'سوبر أدمن', 'email' => 'super@staging.test', 'password' => env('STAGING_SUPER_PASSWORD')]);
            $s->forceFill(['role' => 'super_admin', 'center_id' => null])->save();
        }

        $c = new User(['name' => 'عميل تجريبي', 'email' => 'client@staging.test', 'phone' => '01000000001', 'password' => env('STAGING_CUSTOMER_PASSWORD')]);
        $c->forceFill(['role' => 'customer', 'center_id' => $center->id])->save();
    }
}
