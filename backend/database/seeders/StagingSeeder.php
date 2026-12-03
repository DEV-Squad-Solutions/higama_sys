<?php

namespace Database\Seeders;

use App\Models\Booking;
use App\Models\BookingFeedback;
use App\Models\Branch;
use App\Models\Center;
use App\Models\Consultation;
use App\Models\GalleryItem;
use App\Models\Specialist;
use App\Models\Testimonial;
use App\Models\TherapySession;
use App\Models\User;
use App\Models\Work;
use App\Models\WorkSchedule;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

/**
 * Demo data for a STAGING copy only (fake services, fake people). Never run on production.
 * Images live on the public disk under demo/ (upload them next to icon/logo uploads).
 * Passwords come from the environment so nothing secret lives in the repo:
 *   STAGING_ADMIN_PASSWORD, STAGING_SPECIALIST_PASSWORD, STAGING_CUSTOMER_PASSWORD
 *
 * Safe to re-run: rows are matched on their natural key (name / email / title /
 * date+time) and only created when missing.
 */
class StagingSeeder extends Seeder
{
    public function run(): void
    {
        $center = Center::default();
        app(\App\Support\CurrentCenter::class)->set($center);

        $this->center($center);
        $this->schedule();
        $services = $this->services();
        $specialists = $this->specialists();
        [$admin, $doctor, $customers] = $this->people($center);
        $specialists[0]->forceFill(['user_id' => $doctor->id])->save();

        $this->branches();
        $this->works();
        $this->testimonials();
        $this->gallery();
        $this->bookings($services, $specialists, $customers);
        $this->consultations($customers);

        \App\Models\CenterPaymentSetting::firstOrCreate(
            ['center_id' => $center->id],
            ['pay_at_center' => true, 'mode' => 'test'],
        );
    }

    private function center(Center $center): void
    {
        $center->update([
            'name' => 'Elsharawy Recovery',
            'name_ar' => 'الشراوي ريكفري',
            'tagline' => 'حجامة · مساج علاجي · تأهيل إصابات',
            'description' => 'مركز متخصص في الحجامة والعلاج الطبيعي وتأهيل الإصابات، بفريق من الأخصائيين المعتمدين وخطط علاج تُصمَّم على مقاس كل حالة.',
            'phone' => '01000000000',
            'whatsapp' => '01000000000',
            'email' => 'hello@clin.higamaplatform.com',
            'address' => '٢٧ شارع جامعة الدول العربية، المهندسين',
            'city' => 'الجيزة',
            'lat' => 30.0561,
            'lng' => 31.2001,
            'map_url' => 'https://maps.google.com/?q=30.0561,31.2001',
            'theme' => ['color' => '#0B7A83'],
            'socials' => [
                ['type' => 'facebook', 'url' => 'https://facebook.com/elsharawy.recovery'],
                ['type' => 'instagram', 'url' => 'https://instagram.com/elsharawy.recovery'],
                ['type' => 'tiktok', 'url' => 'https://tiktok.com/@elsharawy.recovery'],
            ],
            'content' => [
                'hero_title' => 'استعد نشاطك من جديد مع الحجامة والعلاج الطبيعي',
                'hero_image' => 'demo/hero.webp',
                'footer_about' => 'مركز الشراوي ريكفري — رعاية متكاملة للحجامة والمساج العلاجي وتأهيل الإصابات، بمواعيد مرنة وفريق معتمد.',
            ],
        ]);
    }

    /** Sun–Thu + Sat from 10:00 to 22:00, Friday off. */
    private function schedule(): void
    {
        foreach (range(0, 6) as $day) {
            WorkSchedule::updateOrCreate(
                ['day_of_week' => $day],
                ['start_time' => '10:00:00', 'end_time' => '22:00:00', 'slot_duration' => 60, 'is_active' => $day !== 5],
            );
        }
    }

    /** @return array<string, TherapySession> keyed by the Arabic name */
    private function services(): array
    {
        $rows = [
            ['حجامة جافة', 'Dry Cupping', 'cupping', 60, 300, 'demo/service-1.png', 1,
                'حجامة جافة بأكواب معقّمة لتحسين الدورة الدموية وتخفيف آلام الظهر والرقبة.',
                'Dry cupping with sterile cups to improve circulation and ease back and neck pain.'],
            ['حجامة رطبة', 'Wet Cupping', 'cupping', 60, 400, 'demo/service-2.jpg', 2,
                'حجامة رطبة بخطوات تعقيم كاملة، مناسبة لتنشيط الدورة الدموية وتخفيف الالتهابات.',
                'Wet cupping performed with full sterilisation, for circulation and inflammation relief.'],
            ['مساج علاجي', 'Therapeutic Massage', 'massage', 60, 400, 'demo/service-3.jpg', 3,
                'مساج علاجي للعضلات المتوترة وتيبّس الرقبة والكتفين بزيوت طبيعية.',
                'Therapeutic massage for tight muscles and neck or shoulder stiffness, with natural oils.'],
            ['مساج استشفائي رياضي', 'Sports Recovery Massage', 'recovery', 75, 500, 'demo/service-4.png', 4,
                'استشفاء رياضي للاعبين بعد التمرين: تقليل الشد العضلي وتسريع التعافي.',
                'Post-training sports recovery that reduces muscle tension and speeds up healing.'],
            ['تأهيل إصابات', 'Injury Rehabilitation', 'recovery', 90, 600, 'demo/service-5.jpg', 5,
                'برنامج تأهيل لإصابات الملاعب والرباط الصليبي بخطة تمارين تدريجية.',
                'Rehabilitation programme for sports injuries and ACL recovery with a graded exercise plan.'],
            ['استشارة علاج طبيعي', 'Physiotherapy Consultation', 'other', 30, 150, 'demo/service-6.jpg', 6,
                'تقييم أولي مع أخصائي علاج طبيعي لتحديد خطة الجلسات المناسبة.',
                'Initial assessment with a physiotherapist to plan the right course of sessions.'],
        ];

        $out = [];
        foreach ($rows as [$ar, $en, $category, $minutes, $price, $image, $order, $descAr, $descEn]) {
            $out[$ar] = TherapySession::updateOrCreate(
                ['name' => $ar],
                [
                    'name_ar' => $ar,
                    'name_en' => $en,
                    'category' => $category,
                    'duration_minutes' => $minutes,
                    'price' => $price,
                    'image_path' => $image,
                    'sort_order' => $order,
                    'description' => $descAr,
                    'description_en' => $descEn,
                    'is_active' => true,
                ],
            );
        }

        return $out;
    }

    /** @return Specialist[] */
    private function specialists(): array
    {
        $days = fn (string $from, string $to) => array_fill_keys(range(0, 6), ['start' => $from, 'end' => $to]);

        $rows = [
            ['د. أحمد الشرقاوي', 'أخصائي حجامة', 'خبرة ١٢ سنة في الحجامة الجافة والرطبة والعلاج بالأكواب.', $days('10:00', '18:00'), 1],
            ['د. منى عبد الرحمن', 'أخصائية علاج طبيعي', 'ماجستير العلاج الطبيعي، متخصصة في آلام العمود الفقري والرقبة.', $days('12:00', '20:00'), 2],
            ['د. كريم مصطفى', 'أخصائي تأهيل إصابات', 'تأهيل إصابات الملاعب والرباط الصليبي وإعادة التأهيل الوظيفي.', $days('10:00', '16:00'), 3],
            ['أ. سارة حسن', 'أخصائية مساج علاجي', 'مساج استشفائي وعلاجي للرياضيين والحالات المزمنة.', $days('14:00', '22:00'), 4],
        ];

        $out = [];
        foreach ($rows as [$name, $title, $bio, $hours, $order]) {
            $out[] = Specialist::firstOrCreate(
                ['name' => $name],
                ['title' => $title, 'bio' => $bio, 'hours' => $hours, 'sort_order' => $order, 'is_active' => true],
            );
        }

        return $out;
    }

    /** @return array{0: User, 1: User, 2: User[]} */
    private function people(Center $center): array
    {
        $admin = $this->demoUser($center, 'admin@staging.test', 'أدمن تجريبي', 'admin', '01000000000', 'STAGING_ADMIN_PASSWORD');
        if (env('STAGING_SUPER_PASSWORD')) {   // optional: only the screenshot job / a local demo sets this
            $this->demoUser($center, 'super@staging.test', 'سوبر أدمن', 'super_admin', '01000000008', 'STAGING_SUPER_PASSWORD');
        }
        $doctor = $this->demoUser($center, 'doctor@staging.test', 'د. أحمد الشرقاوي', 'specialist', '01000000009', 'STAGING_SPECIALIST_PASSWORD');

        $customers = [
            $this->demoUser($center, 'client@staging.test', 'محمد العلي', 'customer', '01000000001', 'STAGING_CUSTOMER_PASSWORD'),
            $this->demoUser($center, 'sara@staging.test', 'سارة إبراهيم', 'customer', '01000000002', 'STAGING_CUSTOMER_PASSWORD'),
            $this->demoUser($center, 'ahmed@staging.test', 'أحمد سمير', 'customer', '01000000003', 'STAGING_CUSTOMER_PASSWORD'),
            $this->demoUser($center, 'mona@staging.test', 'منى خالد', 'customer', '01000000004', 'STAGING_CUSTOMER_PASSWORD'),
            $this->demoUser($center, 'youssef@staging.test', 'يوسف عبد الله', 'customer', '01000000005', 'STAGING_CUSTOMER_PASSWORD'),
        ];

        return [$admin, $doctor, $customers];
    }

    private function demoUser(Center $center, string $email, string $name, string $role, ?string $phone, string $passwordEnv): User
    {
        $user = User::withoutGlobalScopes()
            ->where('center_id', $center->id)
            ->where('email', $email)
            ->first();

        if ($user) {
            $user->forceFill(['name' => $name, 'role' => $role, 'phone' => $phone, 'email_verified_at' => $user->email_verified_at ?? now()])->save();
            return $user;
        }

        $password = env($passwordEnv);
        if (! $password) {
            throw new \RuntimeException("مطلوب {$passwordEnv} لإنشاء الحساب {$email}. شغّل السيدر بمتغيرات البيئة دي.");
        }

        $user = new User(['name' => $name, 'email' => $email, 'phone' => $phone, 'password' => $password]);
        $user->forceFill(['role' => $role, 'center_id' => $role === 'super_admin' ? null : $center->id, 'email_verified_at' => now()])->save();

        return $user;
    }

    private function branches(): void
    {
        Branch::firstOrCreate(
            ['name' => 'الفرع الرئيسي — المهندسين'],
            ['address' => '٢٧ شارع جامعة الدول العربية، المهندسين، الجيزة', 'lat' => 30.0561, 'lng' => 31.2001, 'maps_url' => 'https://maps.google.com/?q=30.0561,31.2001', 'is_primary' => true],
        );
        Branch::firstOrCreate(
            ['name' => 'فرع مصر الجديدة'],
            ['address' => '١٢ شارع الحجاز، مصر الجديدة، القاهرة', 'lat' => 30.0900, 'lng' => 31.3300, 'maps_url' => 'https://maps.google.com/?q=30.09,31.33', 'is_primary' => false],
        );
    }

    private function works(): void
    {
        $rows = [
            ['علاج إصابة رباط صليبي', 'أ. محمود سعيد', '2026-09', 'حالة تأهيل', 'برنامج تأهيل ٨ أسابيع بعد جراحة الرباط الصليبي.', 'عودة كاملة للجري والتمارين.', 'demo/work-1.jpg'],
            ['تخفيف آلام أسفل الظهر', 'م. هدى فؤاد', '2026-10', 'حالة علاجية', 'آلام مزمنة في أسفل الظهر بسبب الجلوس الطويل.', 'تحسّن ملحوظ بعد ٦ جلسات.', 'demo/work-2.jpg'],
            ['استشفاء لاعب نصف ماراثون', 'كابتن عمر شريف', '2026-10', 'استشفاء رياضي', 'شد عضلي بعد سباق ٢١ كم.', 'عودة للتمرين خلال ٥ أيام.', 'demo/work-3.jpg'],
            ['علاج تيبّس الرقبة', 'أ. نهى كامل', '2026-11', 'حالة علاجية', 'تيبّس مزمن بالرقبة مع صداع عضلي.', 'اختفاء الصداع وتحسّن الحركة.', 'demo/work-4.jpg'],
            ['برنامج تأهيل ما بعد الكتف', 'أ. طارق منصور', '2026-11', 'حالة تأهيل', 'ضعف في عضلات الكتف بعد إصابة رياضية.', 'استعادة المدى الحركي الكامل.', 'demo/work-5.png'],
        ];

        foreach ($rows as [$title, $client, $date, $category, $desc, $result, $image]) {
            Work::firstOrCreate(
                ['title' => $title],
                ['client' => $client, 'work_date' => $date, 'category' => $category, 'description' => $desc, 'result' => $result, 'image_path' => $image, 'is_published' => true],
            );
        }
    }

    private function testimonials(): void
    {
        $rows = [
            ['محمد ع.', 'عميل — جلسة حجامة', 'جلسة الحجامة كانت مريحة جدًا والمكان نضيف. حسيت بفرق من أول يوم في وجع الظهر.', 5],
            ['سارة إ.', 'عميلة — علاج طبيعي', 'الأخصائية شرحتلي كل خطوة واهتمت بالتفاصيل. أنصح أي حد بيعاني من الشقيقة.', 5],
            ['أحمد س.', 'عميل — تأهيل إصابات', 'مواعيد مرنة وحجز أونلاين سهل. تجربة محترمة من أول مكالمة لحد المتابعة.', 4],
        ];
        foreach ($rows as [$name, $role, $text, $rating]) {
            Testimonial::firstOrCreate(['name' => $name, 'text' => $text], ['role' => $role, 'rating' => $rating, 'is_published' => true]);
        }
    }

    private function gallery(): void
    {
        $ones = [
            ['جلسة حجامة جافة', 'demo/gallery-1.jpg', 'حجامة'],
            ['غرفة العلاج الطبيعي', 'demo/gallery-2.jpg', 'المركز'],
            ['جلسة مساج علاجي', 'demo/gallery-3.jpg', 'مساج'],
            ['تأهيل رياضي', 'demo/gallery-4.png', 'تأهيل'],
        ];
        foreach ($ones as [$caption, $image, $category]) {
            GalleryItem::firstOrCreate(
                ['caption' => $caption],
                ['type' => 'one', 'image_path' => $image, 'category' => $category, 'consent' => true, 'is_published' => true],
            );
        }

        $pairs = [
            ['نتائج بعد ٤ جلسات حجامة', 'demo/gallery-before-1.jpg', 'demo/gallery-after-1.jpg', 'حجامة'],
            ['تحسّن آلام الرقبة', 'demo/gallery-before-2.jpg', 'demo/gallery-after-2.jpg', 'علاج طبيعي'],
        ];
        foreach ($pairs as [$caption, $before, $after, $category]) {
            GalleryItem::firstOrCreate(
                ['caption' => $caption],
                ['type' => 'ba', 'before_path' => $before, 'after_path' => $after, 'category' => $category, 'consent' => true, 'is_published' => true],
            );
        }
    }

    /**
     * @param  array<string, TherapySession>  $services
     * @param  Specialist[]  $specialists
     * @param  User[]  $customers
     */
    private function bookings(array $services, array $specialists, array $customers): void
    {
        $rows = [
            // [offset days, time, service, specialist, customer, status, paid, feedback]
            [-21, '11:00', 'حجامة جافة', 0, 0, 'completed', true, [5, 'جلسة مريحة جدًا والدكتور شرح كل خطوة.']],
            [-14, '12:00', 'مساج علاجي', 1, 1, 'completed', true, [4, 'تحسّن واضح في آلام الرقبة.']],
            [-6, '16:00', 'تأهيل إصابات', 2, 2, 'completed', true, [5, 'برنامج التأهيل ساعدني أرجع للجيم.']],
            [-2, '10:00', 'حجامة رطبة', 0, 3, 'cancelled', false, null],
            [1, '11:00', 'حجامة جافة', 0, 0, 'pending', false, null],
            [1, '13:00', 'مساج علاجي', 1, 1, 'confirmed', false, null],
            [2, '12:00', 'مساج استشفائي رياضي', 2, 2, 'confirmed', false, null],
            [3, '15:00', 'حجامة رطبة', 3, 3, 'pending', false, null],
            [4, '17:00', 'استشارة علاج طبيعي', 1, 4, 'confirmed', false, null],
            [5, '10:00', 'تأهيل إصابات', 2, 4, 'pending', false, null],
        ];

        foreach ($rows as [$offset, $time, $serviceName, $specialistIndex, $customerIndex, $status, $paid, $feedback]) {
            $service = $services[$serviceName];
            $specialist = $specialists[$specialistIndex];
            $customer = $customers[$customerIndex];
            $date = Carbon::today()->addDays($offset)->toDateString();
            $start = $time.':00';
            $end = Carbon::parse($date.' '.$start)->addMinutes($service->duration_minutes)->format('H:i:s');

            $booking = Booking::firstOrCreate(
                ['appointment_date' => $date, 'appointment_time' => $start],
                [
                    'user_id' => $customer->id,
                    'therapy_session_id' => $service->id,
                    'specialist_id' => $specialist->id,
                    'appointment_start' => $start,
                    'appointment_end' => $end,
                    'status' => $status,
                    'payment_method' => 'center',
                    'payment_status' => $paid ? 'paid' : 'unpaid',
                    'payment_amount' => $paid ? $service->price : null,
                    'paid_at' => $paid ? Carbon::parse($date.' '.$start) : null,
                    'notes' => 'حجز تجريبي للمعاينة.',
                    'complaints' => ['شد عضلي', 'إجهاد بعد التمرين'],
                    'conditions' => ['لا يوجد'],
                    'goals' => ['تخفيف الألم', 'استعادة النشاط'],
                    'pain_level' => '5',
                    'gender' => $customerIndex % 2 === 0 ? 'male' : 'female',
                ],
            );

            if ($feedback && $booking->status === 'completed') {
                BookingFeedback::firstOrCreate(
                    ['booking_id' => $booking->id],
                    ['rating' => $feedback[0], 'comment' => $feedback[1]],
                );
            }
        }
    }

    /** @param User[] $customers */
    private function consultations(array $customers): void
    {
        $rows = [
            ['voice', 'سؤال عن الحجامة', '01000000001', 'عندي صداع مزمن، هل الحجامة مناسبة؟', 'pending', null],
            ['chat', 'استفسار عن المواعيد', '01000000002', 'هل فيه مواعيد متاحة يوم الجمعة؟', 'ans', 'الجمعة إجازة، وأقرب موعد متاح السبت من ١٠ صباحًا.'],
            ['video', 'متابعة تأهيل', '01000000004', 'عايز متابعة بعد جلسات تأهيل الكتف.', 'pending', null],
        ];

        foreach ($rows as [$type, $name, $phone, $message, $status, $reply]) {
            Consultation::firstOrCreate(
                ['name' => $name, 'phone' => $phone],
                [
                    'type' => $type,
                    'message' => $message,
                    'status' => $status,
                    'doctor_reply' => $reply,
                    'user_id' => $customers[0]->id,
                ],
            );
        }
    }
}
