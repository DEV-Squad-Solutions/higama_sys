<?php

namespace App\Support;

use App\Mail\CenterActivityMail;
use App\Models\Booking;
use App\Models\Center;
use App\Models\Consultation;
use Illuminate\Support\Facades\Log;

/**
 * Emails the centre's own inbox when something needs the desk's attention.
 * The address is the one saved in the centre settings (centres.email).
 * A failure here must never break the booking or the consultation.
 */
class CenterNotifier
{
    private const CONSULT_TYPES = ['voice' => 'مكالمة صوتية', 'chat' => 'محادثة', 'video' => 'مكالمة فيديو'];

    public static function booking(Booking $b): void
    {
        try {
            $center = self::center($b->center_id);
            $to = self::recipient($center);
            if (! $to) return;

            $b->loadMissing(['therapySession', 'specialist', 'user']);
            $rows = [
                'رقم الحجز' => (string) $b->booking_ref,
                'الخدمة' => (string) ($b->therapySession?->name_ar ?: $b->therapySession?->name ?: '—'),
                'العميل' => (string) ($b->user?->name ?: $b->guest_name ?: '—'),
                'الموبايل' => (string) ($b->user?->phone ?: $b->guest_phone ?: '—'),
                'الميعاد' => trim(optional($b->appointment_date)->format('Y-m-d') . ' ' . ($b->appointment_start ?: '')),
                'الطبيب' => (string) ($b->specialist?->name ?: 'لم يُحدد بعد'),
                'المبلغ المطلوب' => number_format((float) $b->payment_amount, 2) . ' ج.م',
                'الحالة' => 'قيد المراجعة',
            ];
            if ($b->notes) $rows['ملاحظات'] = (string) $b->notes;

            MailSettings::send($to, new CenterActivityMail(
                $center,
                'حجز جديد',
                $rows,
                'وصل حجز جديد على الموقع ومحتاج مراجعة من المكتب.',
                self::adminUrl($center, 'bookings'),
                'افتح الحجوزات',
            ));
        } catch (\Throwable $e) {
            Log::warning('Center booking notice failed: ' . $e->getMessage());
        }
    }

    public static function consultation(Consultation $c): void
    {
        try {
            $center = self::center($c->center_id);
            $to = self::recipient($center);
            if (! $to) return;

            $c->loadMissing('user');
            $rows = [
                'نوع الاستشارة' => self::CONSULT_TYPES[$c->type] ?? (string) $c->type,
                'الاسم' => (string) ($c->name ?: $c->user?->name ?: '—'),
                'الموبايل' => (string) ($c->phone ?: $c->user?->phone ?: '—'),
                'الإيميل' => (string) ($c->user?->email ?: '—'),
                'وقت الطلب' => optional($c->created_at)->format('Y-m-d H:i'),
                'الرسالة' => (string) ($c->message ?: '—'),
            ];

            MailSettings::send($to, new CenterActivityMail(
                $center,
                'استشارة جديدة',
                $rows,
                'فيه طلب استشارة جديد مستني رد من المكتب.',
                self::adminUrl($center, 'admin/consults'),
                'افتح الاستشارات',
            ));
        } catch (\Throwable $e) {
            Log::warning('Center consultation notice failed: ' . $e->getMessage());
        }
    }

    private static function center(?int $id): Center
    {
        return Center::withoutGlobalScopes()->find($id) ?? Center::default();
    }

    private static function recipient(Center $center): ?string
    {
        $to = trim((string) $center->email);
        return filter_var($to, FILTER_VALIDATE_EMAIL) ? $to : null;
    }

    private static function adminUrl(Center $center, string $path): string
    {
        return rtrim((string) config('app.url'), '/') . '/c/' . $center->slug . '/' . ltrim($path, '/');
    }
}
