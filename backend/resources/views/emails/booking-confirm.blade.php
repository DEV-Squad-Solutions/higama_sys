<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تأكيد الحجز</title></head>
<body style="font-family:Tahoma,Arial,sans-serif;background:#f4f7f8;padding:24px">
<div style="max-width:480px;margin:auto;background:#fff;border-radius:14px;padding:24px;text-align:right">
<h2 style="margin-top:0">أهلاً {{ $name }}</h2>
<p>{{ $intro }}</p>
<p style="margin:0">رقم الحجز: <b>{{ $ref }}</b></p>
<p style="margin:4px 0 0">الموعد: <b>{{ $date }}</b> الساعة <b dir="ltr">{{ $time }}</b></p>
<p style="text-align:center;margin:24px 0"><a href="{{ $url }}" style="background:#0b7a83;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;display:inline-block">تأكيد الحجز</a></p>
<p style="color:#667;font-size:13px">لازم تضغط على الزر خلال {{ $minutes }} دقيقة، وإلا الحجز بيتلغي والموعد بيتفتح لغيرك. لو ما حجزتش تجاهل الرسالة.</p>
<p style="color:#667;font-size:12px;word-break:break-all" dir="ltr">{{ $url }}</p>
</div></body></html>
