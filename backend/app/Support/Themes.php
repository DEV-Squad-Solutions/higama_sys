<?php

namespace App\Support;

/**
 * The ready-made looks a center can have. Only the super admin picks one per center.
 * Every primary is dark enough for white text (WCAG AA); the rest of the palette is derived from it in the browser.
 */
class Themes
{
    public const DEFAULT = 'elsharawy';

    public static function all(): array
    {
        return [
            ['id' => 'elsharawy', 'name_ar' => 'كحلي الشعراوي', 'primary' => '#1D4E89', 'bg' => '#EFF4FA', 'navy' => '#0E2A56'],
            ['id' => 'teal',    'name_ar' => 'تركواز (الأصلي)', 'primary' => '#0B7A83', 'bg' => '#F3F6F6', 'navy' => '#1F2A36'],
            ['id' => 'emerald', 'name_ar' => 'أخضر زمردي',      'primary' => '#1B7F4B', 'bg' => '#F2F7F3', 'navy' => '#1C2B24'],
            ['id' => 'ocean',   'name_ar' => 'أزرق المحيط',     'primary' => '#1D5FA8', 'bg' => '#F1F5FA', 'navy' => '#1B2838'],
            ['id' => 'royal',   'name_ar' => 'بنفسجي ملكي',     'primary' => '#5B3FA6', 'bg' => '#F6F4FB', 'navy' => '#26203B'],
            ['id' => 'rose',    'name_ar' => 'وردي هادئ',       'primary' => '#B23A64', 'bg' => '#FBF4F6', 'navy' => '#34202A'],
            ['id' => 'sunset',  'name_ar' => 'برتقالي دافئ',    'primary' => '#C2561B', 'bg' => '#FBF5F0', 'navy' => '#33251B'],
            ['id' => 'gold',    'name_ar' => 'ذهبي',            'primary' => '#8A6A12', 'bg' => '#FAF7EE', 'navy' => '#2D2814'],
            ['id' => 'slate',   'name_ar' => 'رمادي داكن',      'primary' => '#374151', 'bg' => '#F3F4F6', 'navy' => '#111827'],
        ];
    }

    public static function ids(): array
    {
        return array_column(self::all(), 'id');
    }

    public static function find(?string $id): ?array
    {
        foreach (self::all() as $t) if ($t['id'] === $id) return $t;
        return null;
    }
}
