<?php

namespace App\Support;

class Phone
{
    /** Digits only; +20 / 0020 / 20 prefix of an Egyptian number becomes a leading 0. Null for empty. */
    public static function normalize(?string $p): ?string
    {
        if ($p === null) return null;
        $d = preg_replace('/\D+/', '', strtr($p, ['٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9']));
        if ($d === '') return null;
        if (str_starts_with($d, '0020')) $d = '0' . substr($d, 4);
        elseif (str_starts_with($d, '20') && strlen($d) === 12) $d = '0' . substr($d, 2);
        return $d;
    }
}
