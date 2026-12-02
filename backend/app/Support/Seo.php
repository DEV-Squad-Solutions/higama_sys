<?php

namespace App\Support;

use App\Models\Center;
use Illuminate\Support\Facades\Storage;

/** Search-engine and social-preview data for a center's public pages. */
class Seo
{
    public const PAGES = ['', '/services', '/about', '/gallery', '/works'];

    public static function origin(): string
    {
        return rtrim((string) config('app.frontend_url'), '/');
    }

    public static function url(Center $c, string $path = ''): string
    {
        return self::origin() . '/c/' . rawurlencode($c->slug) . $path;
    }

    public static function title(Center $c): string
    {
        $name = $c->name_ar ?: $c->name;
        $tail = $c->tagline ?: ($c->city ? 'في ' . $c->city : 'احجز جلستك أونلاين');
        return mb_substr(trim("$name | $tail"), 0, 70);
    }

    public static function description(Center $c): string
    {
        $t = trim(strip_tags((string) ($c->description ?: $c->tagline ?: ($c->name_ar ?: $c->name) . ' - احجز جلستك أونلاين')));
        return mb_substr(preg_replace('/\s+/u', ' ', $t), 0, 160);
    }

    public static function image(Center $c): ?string
    {
        $p = $c->content['hero_image'] ?? $c->logo_path;
        return $p ? Storage::disk('public')->url($p) : null;
    }

    /** schema.org LocalBusiness as an array (null fields dropped). */
    public static function jsonLd(Center $c): array
    {
        $ld = [
            '@context' => 'https://schema.org',
            '@type' => 'HealthAndBeautyBusiness',
            'name' => $c->name_ar ?: $c->name,
            'alternateName' => $c->name_ar ? $c->name : null,
            'url' => self::url($c),
            'description' => self::description($c),
            'image' => self::image($c),
            'telephone' => $c->phone,
            'email' => $c->email,
            'inLanguage' => 'ar',
            'address' => ($c->address || $c->city) ? array_filter([
                '@type' => 'PostalAddress', 'streetAddress' => $c->address, 'addressLocality' => $c->city, 'addressCountry' => 'EG',
            ]) : null,
            'geo' => ($c->lat !== null && $c->lng !== null) ? ['@type' => 'GeoCoordinates', 'latitude' => (float) $c->lat, 'longitude' => (float) $c->lng] : null,
            'hasMap' => $c->map_url,
            'sameAs' => collect($c->socials ?? [])->pluck('url')->filter()->values()->all() ?: null,
        ];
        return array_filter($ld, fn ($v) => $v !== null && $v !== '');
    }

    /** The <head> tags for a center page. */
    public static function head(Center $c, string $path = ''): string
    {
        $e = fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $url = self::url($c, $path);
        $img = self::image($c);
        $t = self::title($c); $d = self::description($c);
        $h = "<title>{$e($t)}</title>\n<meta name=\"description\" content=\"{$e($d)}\">\n<link rel=\"canonical\" href=\"{$e($url)}\">\n"
            . "<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:site_name\" content=\"{$e($c->name_ar ?: $c->name)}\">\n<meta property=\"og:locale\" content=\"ar_EG\">\n"
            . "<meta property=\"og:title\" content=\"{$e($t)}\">\n<meta property=\"og:description\" content=\"{$e($d)}\">\n<meta property=\"og:url\" content=\"{$e($url)}\">\n";
        if ($img) $h .= "<meta property=\"og:image\" content=\"{$e($img)}\">\n";
        $h .= '<meta name="twitter:card" content="' . ($img ? 'summary_large_image' : 'summary') . "\">\n<meta name=\"twitter:title\" content=\"{$e($t)}\">\n<meta name=\"twitter:description\" content=\"{$e($d)}\">\n";
        if ($img) $h .= "<meta name=\"twitter:image\" content=\"{$e($img)}\">\n";
        // JSON_HEX_TAG keeps a "</script>" inside a value from closing the block.
        $h .= '<script type="application/ld+json">' . json_encode(self::jsonLd($c), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) . "</script>\n";
        return $h;
    }
}
