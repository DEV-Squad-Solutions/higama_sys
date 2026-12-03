<?php

namespace Tests\Feature\Api;

use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Sanctum;

class AccessControlTest extends ApiTestCase
{
    private const PUBLIC = [
        'GET api/sessions', 'GET api/setup/status', 'POST api/setup', 'GET api/slots', 'POST api/slots/batch',
        'GET api/center', 'GET api/centers', 'GET api/sitemap.xml', 'GET api/robots.txt', 'GET api/seo/{slug}/{path?}', 'GET api/branches', 'GET api/works', 'GET api/testimonials', 'GET api/gallery', 'POST api/bookings/guest', 'GET api/guest/bookings', 'DELETE api/guest/bookings/{booking}', 'POST api/guest/bookings/{booking}/feedback', 'GET api/centers/{slug}', 'POST api/auth/register', 'POST api/auth/login', 'POST api/auth/forgot-password',
        'POST api/auth/reset-password', 'POST api/auth/email/verify', 'POST api/bookings/confirm-email', 'POST api/auth/email/otp/send', 'POST api/auth/email/otp/confirm', 'GET api/payments/options', 'GET api/specialists', 'POST api/payments/kashier/webhook', 'POST api/payments/stub/{booking}/{result}', 'GET api/payments/stub/{booking}', 'GET api/auth/google/redirect', 'GET api/auth/google/callback',
    ];

    private function apiRoutes(): array
    {
        $out = [];
        foreach (Route::getRoutes() as $r) {
            if (!str_starts_with($r->uri(), 'api/')) continue;
            foreach ($r->methods() as $m) {
                if (in_array($m, ['HEAD', 'OPTIONS'])) continue;
                $out[] = [$m, $r->uri(), $r->gatherMiddleware()];
            }
        }
        return $out;
    }

    private function hit(string $m, string $uri)
    {
        $uri = '/' . preg_replace('/\{[^}]+\}/', '999999', $uri);
        return $this->json($m, $uri, []);
    }

    public function test_every_non_public_route_requires_authentication(): void
    {
        $checked = 0;
        foreach ($this->apiRoutes() as [$m, $uri]) {
            if (in_array("$m $uri", self::PUBLIC, true)) continue;
            $res = $this->hit($m, $uri);
            $this->assertSame(401, $res->status(), "$m $uri should be 401 without a token, got " . $res->status());
            $checked++;
        }
        $this->assertGreaterThan(25, $checked);
    }

    public function test_unauthenticated_request_without_json_accept_header_is_401_not_500(): void
    {
        $this->get('/api/me')->assertStatus(401);
        $this->get('/api/bookings')->assertStatus(401);
    }

    public function test_every_admin_route_rejects_a_customer(): void
    {
        Sanctum::actingAs($this->makeUser());
        $adminRoutes = 0;
        foreach ($this->apiRoutes() as [$m, $uri, $mw]) {
            if (!in_array('can:admin', $mw, true)) continue;
            // /admin/bookings/{id} and /users/{id} etc. must all be blocked before touching data
            $res = $this->hit($m, $uri);
            $this->assertSame(403, $res->status(), "$m $uri must be 403 for a customer, got " . $res->status());
            $adminRoutes++;
        }
        $this->assertGreaterThan(15, $adminRoutes);
    }

    public function test_error_responses_do_not_leak_internals(): void
    {
        Sanctum::actingAs($this->makeUser());
        $res = $this->getJson('/api/does-not-exist');
        $res->assertStatus(404);
        $this->assertStringNotContainsString('vendor/', $res->getContent());
        $this->assertStringNotContainsString('.php', $res->getContent());
        $res = $this->getJson('/api/bookings/abc');
        $this->assertStringNotContainsString('.php', $res->getContent());
    }

    public function test_api_has_a_global_rate_limit(): void
    {
        $hit = false;
        for ($i = 0; $i < 130; $i++) {
            if ($this->getJson('/api/sessions')->status() === 429) { $hit = true; break; }
        }
        $this->assertTrue($hit, 'public endpoints have no rate limit');
    }
}
