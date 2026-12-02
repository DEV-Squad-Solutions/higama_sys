<?php

namespace Tests\Feature\Api;

use App\Models\Center;

class SeoTest extends ApiTestCase
{
    private function center(string $name, array $x = []): Center
    {
        return Center::create(['name' => $name, 'slug' => Center::makeSlug($name)] + $x);
    }

    public function test_sitemap_lists_only_active_centers(): void
    {
        $a = $this->center('Seo Alpha'); $b = $this->center('Seo Beta', ['is_active' => false]);
        $r = $this->get('/api/sitemap.xml')->assertOk();
        $this->assertStringContainsString('application/xml', $r->headers->get('Content-Type'));
        $x = $r->getContent();
        $this->assertStringContainsString('/c/' . $a->slug . '</loc>', $x);
        $this->assertStringContainsString('/c/' . $a->slug . '/about</loc>', $x);
        $this->assertStringNotContainsString('/c/' . $b->slug, $x);
        $this->assertStringNotContainsString('/admin', $x);
    }

    public function test_center_page_has_its_own_meta_and_structured_data(): void
    {
        $c = $this->center('Seo Gamma', ['name_ar' => 'جاما', 'description' => 'وصف <b>المركز</b> "هنا"', 'phone' => '01000000001', 'city' => 'القاهرة', 'address' => 'شارع 1', 'lat' => 30.05, 'lng' => 31.23,
            'socials' => [['type' => 'facebook', 'url' => 'https://facebook.com/gamma']]]);
        $html = $this->get('/api/seo/' . $c->slug)->assertOk()->getContent();
        $this->assertStringContainsString('<title>جاما |', $html);
        $this->assertStringContainsString('<link rel="canonical" href="', $html);
        $this->assertStringContainsString('property="og:title"', $html);
        $this->assertStringContainsString('property="og:url"', $html);
        $this->assertStringContainsString('application/ld+json', $html);
        $this->assertStringNotContainsString('<b>المركز</b>', $html);
        preg_match('#<script type="application/ld\+json">(.*?)</script>#s', $html, $m);
        $ld = json_decode($m[1], true);
        $this->assertSame('HealthAndBeautyBusiness', $ld['@type']);
        $this->assertSame('01000000001', $ld['telephone']);
        $this->assertSame('EG', $ld['address']['addressCountry']);
        $this->assertSame(30.05, $ld['geo']['latitude']);
        $this->assertSame(['https://facebook.com/gamma'], $ld['sameAs']);
        $this->assertSame(1, substr_count($html, '<title>'));
    }

    public function test_script_in_text_cannot_break_out_of_the_head(): void
    {
        $c = $this->center('Seo Delta', ['description' => 'x</script><script>alert(1)</script>']);
        $html = $this->get('/api/seo/' . $c->slug)->assertOk()->getContent();
        $this->assertStringNotContainsString('<script>alert(1)', $html);
    }

    public function test_inactive_or_unknown_center_is_404_and_pages_are_whitelisted(): void
    {
        $c = $this->center('Seo Eps', ['is_active' => false]);
        $this->get('/api/seo/' . $c->slug)->assertNotFound();
        $this->get('/api/seo/nope')->assertNotFound();
        $d = $this->center('Seo Zeta');
        $this->assertStringContainsString('/c/' . $d->slug . '/about"', $this->get('/api/seo/' . $d->slug . '/about')->getContent());
        $this->assertStringContainsString('/c/' . $d->slug . '"', $this->get('/api/seo/' . $d->slug . '/admin')->getContent());   // not a public page: falls back to the center home
    }

    public function test_robots_blocks_private_areas_and_names_the_sitemap(): void
    {
        $t = $this->get('/api/robots.txt')->assertOk()->getContent();
        $this->assertStringContainsString('Disallow: /admin', $t);
        $this->assertStringContainsString('Disallow: /platform', $t);
        $this->assertStringContainsString('Sitemap: ', $t);
    }
}
