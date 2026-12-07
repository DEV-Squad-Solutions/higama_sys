<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>{{ $center }}</title></head>
<body style="font-family:Tahoma,Arial,sans-serif;background:#f1f6f7;padding:24px;margin:0">
<div style="max-width:520px;margin:auto;background:#fff;border-radius:18px;overflow:hidden;text-align:right;border:1px solid #dfe8ea">
<div style="background:#0b7a83;color:#fff;padding:18px 24px;font-size:18px;font-weight:bold">{{ $center }}</div>
<div style="padding:24px">
<div style="display:inline-block;background:#e6f4f5;color:#0b7a83;border-radius:999px;padding:4px 14px;font-size:13px;font-weight:bold;margin-bottom:14px">{{ $title }}</div>
@if ($intro)
<p style="color:#3b4a52;line-height:1.8;margin:0 0 16px">{{ $intro }}</p>
@endif
<table style="width:100%;border-collapse:collapse;color:#14232b;line-height:1.9">
@foreach ($rows as $label => $value)
<tr>
<td style="padding:6px 0;color:#6b7c84;white-space:nowrap;vertical-align:top">{{ $label }}</td>
<td style="padding:6px 12px 6px 0;font-weight:bold">{!! nl2br(e((string) $value)) !!}</td>
</tr>
@endforeach
</table>
@if ($actionUrl)
<p style="margin:22px 0 0"><a href="{{ $actionUrl }}" style="display:inline-block;background:#0b7a83;color:#fff;text-decoration:none;padding:11px 22px;border-radius:12px;font-weight:bold">{{ $actionLabel ?: 'فتح اللوحة' }}</a></p>
@endif
</div></div></body></html>
