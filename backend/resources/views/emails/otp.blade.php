<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كود التأكيد</title></head>
<body style="font-family:Tahoma,Arial,sans-serif;background:#f1f6f7;padding:24px;margin:0">
<div style="max-width:460px;margin:auto;background:#fff;border-radius:18px;overflow:hidden;text-align:right;border:1px solid #dfe8ea">
<div style="background:#0b7a83;color:#fff;padding:18px 24px;font-size:18px;font-weight:bold">{{ $center ?: 'تأكيد البريد الإلكتروني' }}</div>
<div style="padding:24px">
<h2 style="margin:0 0 8px;font-size:20px;color:#14232b">أهلاً {{ $name }}</h2>
<p style="color:#3b4a52;line-height:1.8;margin:0 0 18px">استخدم الكود ده لتأكيد بريدك وتفعيل حسابك:</p>
<div style="text-align:center;margin:0 0 18px"><span dir="ltr" style="display:inline-block;background:#e6f3f4;color:#0b7a83;font-size:34px;letter-spacing:10px;font-weight:bold;padding:14px 22px;border-radius:14px">{{ $code }}</span></div>
<p style="color:#667;font-size:13px;line-height:1.8;margin:0">الكود صالح {{ $minutes }} دقايق ولمرة واحدة. لو ما أنشأتش حساب تجاهل الرسالة، ومتشاركش الكود مع أي حد.</p>
</div></div></body></html>
