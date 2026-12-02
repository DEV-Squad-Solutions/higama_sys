<?php

namespace App\Rules;

use App\Support\Phone;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** An Egyptian mobile number: 01[0125] followed by 8 digits (after Phone::normalize). */
class EgyptianPhone implements ValidationRule
{
    public static function ok(?string $v): bool
    {
        return (bool) preg_match('/^01[0125][0-9]{8}$/', (string) Phone::normalize($v));
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! self::ok($value)) {
            $fail('رقم الموبايل لازم يكون رقم مصري صحيح، مثال: 01012345678.');
        }
    }
}
