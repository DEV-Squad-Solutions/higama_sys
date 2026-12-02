<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Center;
use App\Support\Seo;

class SeoController extends Controller
{
    /** sitemap.xml: every active center and its public pages. */
    public function sitemap()
    {
        $x = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        foreach (Center::where('is_active', true)->orderBy('id')->get() as $c) {
            $mod = $c->updated_at?->toAtomString();
            foreach (Seo::PAGES as $p) {
                $x .= '<url><loc>' . htmlspecialchars(Seo::url($c, $p), ENT_XML1) . '</loc>' . ($mod ? "<lastmod>$mod</lastmod>" : '')
                    . '<changefreq>' . ($p === '' ? 'weekly' : 'monthly') . '</changefreq><priority>' . ($p === '' ? '1.0' : '0.6') . "</priority></url>\n";
            }
        }
        return response($x . '</urlset>', 200, ['Content-Type' => 'application/xml; charset=UTF-8']);
    }

    /** robots.txt that points at the sitemap (for hosts that can route /robots.txt here). */
    public function robots()
    {
        $b = Seo::origin();
        return response("User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /platform\nDisallow: /login\nDisallow: /profile\nDisallow: /bookings\nDisallow: /book\nDisallow: /pay\nDisallow: /c/*/admin\nDisallow: /c/*/platform\nDisallow: /c/*/login\nDisallow: /c/*/profile\nDisallow: /c/*/bookings\nDisallow: /c/*/book\nDisallow: /c/*/pay\n\nSitemap: {$b}/v2/api/sitemap.xml\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }

    /**
     * The app's index.html with this center's title, description, canonical, Open Graph and schema.org data
     * already in <head> (and a plain-text summary inside <noscript>), for crawlers that do not run JavaScript.
     * A host can route /c/<slug>[/page] here; the app then takes over in the browser as usual.
     */
    public function page(string $slug, string $path = '')
    {
        $c = Center::where('slug', $slug)->where('is_active', true)->firstOrFail();
        $path = in_array('/' . ltrim($path, '/'), Seo::PAGES, true) ? '/' . ltrim($path, '/') : '';
        $file = config('app.seo_index_path') ?: public_path('index.html');
        $html = is_file($file) ? file_get_contents($file) : '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"></head><body><div id="root"></div></body></html>';
        $html = preg_replace('#<title>.*?</title>\s*#su', '', $html, 1);
        $html = preg_replace('#<meta\s+name="description"[^>]*>\s*#su', '', $html, 1);
        $e = fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $summary = '<noscript><h1>' . $e($c->name_ar ?: $c->name) . '</h1><p>' . $e(Seo::description($c)) . '</p>'
            . ($c->address || $c->city ? '<address>' . $e(trim($c->address . ' ' . $c->city)) . '</address>' : '')
            . ($c->phone ? '<p>' . $e($c->phone) . '</p>' : '') . '</noscript>';
        $html = preg_replace('#</head>#i', Seo::head($c, $path) . '</head>', $html, 1);
        $html = preg_replace('#(<div id="root">)#i', '$1' . $summary, $html, 1);
        return response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8']);
    }
}
