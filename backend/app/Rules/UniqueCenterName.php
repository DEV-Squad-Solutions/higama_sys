<?php

namespace App\Rules;

use App\Models\Center;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * A center name (Arabic or English) must not repeat another center's name in either language.
 * Compared ignoring case, spaces, punctuation, Arabic diacritics and alef/yaa/taa-marbuta variants.
 */
class UniqueCenterName implements ValidationRule
{
    public function __construct(private ?int $ignoreId = null) {}

    public static function normalize(?string $s): string
    {
        $s = mb_strtolower(trim((string) $s));
        $s = preg_replace('/[\x{064B}-\x{065F}\x{0670}\x{0640}]/u', '', $s);
        $s = strtr($s, ['أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ى' => 'ي', 'ة' => 'ه']);
        return preg_replace('/[^\p{L}\p{N}]+/u', '', $s);
    }

    public static function taken(string $value, ?int $ignoreId = null): bool
    {
        $n = self::normalize($value);
        if ($n === '') return false;
        return Center::query()->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->get(['id', 'name', 'name_ar'])
            ->contains(fn ($c) => self::normalize($c->name) === $n || self::normalize($c->name_ar) === $n);
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && self::taken($value, $this->ignoreId)) {
            $fail('فيه مركز تاني بنفس الاسم ده. اختار اسم مختلف.');
        }
    }
}
