<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تأكيد الحجز</title></head>
<body style="margin:0;padding:24px 12px;background:#f4f7f8;font-family:Tahoma,Arial,sans-serif;color:#1b2630">
<div style="max-width:520px;margin:auto;background:#fff;border-radius:14px;padding:24px;text-align:right">

  <h2 style="margin:0 0 6px;font-size:20px">أهلاً {{ $name }}</h2>
  <p style="margin:0 0 16px;line-height:1.7">{{ $intro }}</p>

  {{-- بيانات الحجز: المركز والخدمة والمتخصص والموعد والكود --}}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dbe4e6;border-radius:12px;border-collapse:separate;overflow:hidden;font-size:14px">
    @if($center)
    <tr><td style="padding:10px 14px;color:#4a5866;background:#f7fafb;width:40%">المركز</td><td style="padding:10px 14px;font-weight:700">{{ $center }}</td></tr>
    @endif
    @if($service)
    <tr><td style="padding:10px 14px;color:#4a5866;background:#f7fafb">الخدمة</td><td style="padding:10px 14px;font-weight:700">{{ $service }}</td></tr>
    @endif
    @if($specialist)
    <tr><td style="padding:10px 14px;color:#4a5866;background:#f7fafb">المتخصص</td><td style="padding:10px 14px;font-weight:700">{{ $specialist }}</td></tr>
    @endif
    <tr><td style="padding:10px 14px;color:#4a5866;background:#f7fafb">الموعد</td><td style="padding:10px 14px;font-weight:700">{{ $dateHuman }} — <span dir="ltr">{{ $time }}</span></td></tr>
    <tr><td style="padding:10px 14px;color:#4a5866;background:#f7fafb">رقم الحجز</td><td style="padding:10px 14px;font-weight:700;letter-spacing:.5px">{{ $ref }}</td></tr>
  </table>

  {{-- المبلغ: الإجمالي، المدفوع (عربون) والمتبقي --}}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;border:1px solid #dbe4e6;border-radius:12px;border-collapse:separate;overflow:hidden;font-size:14px">
    <tr><td style="padding:10px 14px;color:#4a5866;background:#f7fafb;width:40%">إجمالي الخدمة</td><td style="padding:10px 14px;font-weight:700">{{ number_format($total, 0) }} {{ $currency }}</td></tr>
    @if($deposit > 0)
    <tr><td style="padding:10px 14px;color:#4a5866;background:#f7fafb">العربون</td><td style="padding:10px 14px;font-weight:700">{{ number_format($deposit, 0) }} {{ $currency }}</td></tr>
    @endif
    @if($paid > 0)
    <tr><td style="padding:10px 14px;color:#4a5866;background:#f7fafb">المدفوع</td><td style="padding:10px 14px;font-weight:700;color:#1f6b34">{{ number_format($paid, 0) }} {{ $currency }}</td></tr>
    @endif
    <tr><td style="padding:10px 14px;color:#4a5866;background:#f7fafb">المتبقي</td><td style="padding:10px 14px;font-weight:700">{{ number_format($remaining, 0) }} {{ $currency }}@if($payAtCenter && $remaining > 0) <span style="font-weight:400;color:#4a5866">— يُدفع في المركز</span>@endif</td></tr>
  </table>

  <p style="text-align:center;margin:24px 0"><a href="{{ $url }}" style="background:#0b7a83;color:#fff;text-decoration:none;padding:13px 28px;border-radius:999px;display:inline-block;font-weight:700">تأكيد الحجز</a></p>

  <p style="color:#667;font-size:13px;line-height:1.7;margin:0">لازم تضغط على الزر خلال {{ $minutes }} دقيقة، وإلا الحجز بيتلغي والموعد بيتفتح لغيرك. لو ما حجزتش تجاهل الرسالة.</p>
  @if($centerPhone)
  <p style="color:#667;font-size:13px;margin:8px 0 0">للاستفسار: <span dir="ltr">{{ $centerPhone }}</span></p>
  @endif
  <p style="color:#889;font-size:12px;word-break:break-all;margin:12px 0 0" dir="ltr">{{ $url }}</p>
</div></body></html>
