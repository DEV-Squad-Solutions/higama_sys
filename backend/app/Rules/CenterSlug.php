<?php

namespace App\Rules;

use App\Models\Center;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** A safe, unique public link: letters, digits and dashes, not a reserved path, not used by another center (any case). */
class CenterSlug implements ValidationRule
{
    public const RESERVED = ['admin', 'api', 'platform', 'login', 'signup', 'c', 'v2', 'assets', 'storage', 'profile', 'book', 'bookings', 'services', 'gallery', 'works', 'about', 'pay', 'forgot-password', 'reset-password', 'verify-email'];

    public function __construct(private ?int $ignoreId = null) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) return;
        $s = mb_strtolower(trim($value));
        if (! preg_match('/^[\p{L}\p{N}]+(-[\p{L}\p{N}]+)*$/u', $s)) {
            $fail('رابط المركز يقبل حروف وأرقام وشرطة (-) بس، من غير مسافات أو رموز.');
        } elseif (in_array($s, self::RESERVED, true)) {
            $fail('الرابط ده محجوز للنظام. اختار رابط تاني.');
        } elseif (Center::query()->when($this->ignoreId, fn ($q) => $q->where('id', '!=', $this->ignoreId))->get(['slug'])->contains(fn ($c) => mb_strtolower($c->slug) === $s)) {
            $fail('الرابط ده مستخدم لمركز تاني. اختار رابط مختلف.');
        }
    }
}
