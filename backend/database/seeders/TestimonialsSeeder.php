<?php

namespace Database\Seeders;

use App\Models\Center;
use App\Models\Testimonial;
use Illuminate\Database\Seeder;

/** Demo/staging only: sample testimonials so the home section has content. Safe to re-run. */
class TestimonialsSeeder extends Seeder
{
    public function run(): void
    {
        app(\App\Support\CurrentCenter::class)->set(Center::default());
        $rows = [
            ['محمد ع.', 'عميل — جلسة حجامة', 'جلسة الحجامة كانت مريحة جدًا والمكان نضيف. حسيت بفرق من أول يوم في وجع الظهر.', 5],
            ['سارة إ.', 'عميلة — علاج طبيعي', 'الأخصائية شرحتلي كل خطوة واهتمت بالتفاصيل. أنصح أي حد بيعاني من الشقيقة.', 5],
            ['أحمد س.', 'عميل — تأهيل إصابات', 'مواعيد مرنة وحجز أونلاين سهل. تجربة محترمة من أول مكالمة لحد المتابعة.', 4],
        ];
        foreach ($rows as [$name, $role, $text, $rating]) {
            Testimonial::firstOrCreate(['name' => $name, 'text' => $text], ['role' => $role, 'rating' => $rating, 'is_published' => true]);
        }
    }
}
