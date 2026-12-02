<?php

namespace Tests\Feature;

use App\Support\SlidingWindow;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SlidingWindowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_burst_across_a_window_boundary_is_not_doubled(): void
    {
        // 5 per 60s. Fixed windows would allow 5 at :59 and 5 more at :01 (10 in 2 seconds).
        Carbon::setTestNow(Carbon::createFromTimestamp(intdiv(1_800_000_000, 60) * 60 + 59));
        for ($i = 0; $i < 5; $i++) { $this->assertFalse(SlidingWindow::tooMany('k', 5, 60)); SlidingWindow::hit('k', 60); }
        $this->assertTrue(SlidingWindow::tooMany('k', 5, 60));
        Carbon::setTestNow(Carbon::now()->addSeconds(2));   // new fixed window began
        $extra = 0;   // the weighted estimate may let at most one more through right after the boundary, never five
        while (! SlidingWindow::tooMany('k', 5, 60) && $extra < 10) { SlidingWindow::hit('k', 60); $extra++; }
        $this->assertLessThanOrEqual(1, $extra, 'a fixed window would have allowed 5 more here');
        Carbon::setTestNow(Carbon::now()->addSeconds(70));
        $this->assertFalse(SlidingWindow::tooMany('k', 5, 60), 'free again once the window has slid past');
        Carbon::setTestNow();
    }

    public function test_limit_recovers_gradually(): void
    {
        Carbon::setTestNow(Carbon::createFromTimestamp(intdiv(1_800_000_000, 60) * 60));
        for ($i = 0; $i < 10; $i++) SlidingWindow::hit('g', 60);
        Carbon::setTestNow(Carbon::now()->addSeconds(90));   // previous window weight 0.5 -> 5 hits left in the estimate
        $this->assertTrue(SlidingWindow::tooMany('g', 5, 60));
        Carbon::setTestNow(Carbon::now()->addSeconds(40));
        $this->assertFalse(SlidingWindow::tooMany('g', 5, 60));
        Carbon::setTestNow();
    }

    public function test_login_route_returns_429_with_retry_after(): void
    {
        for ($i = 0; $i < 5; $i++) $this->postJson('/api/auth/login', ['identifier' => 'nobody@x.test', 'password' => 'wrong'])->assertStatus(401);
        $this->postJson('/api/auth/login', ['identifier' => 'nobody@x.test', 'password' => 'wrong'])->assertStatus(429)->assertHeader('Retry-After');
    }

    public function test_clear_resets_the_count(): void
    {
        SlidingWindow::hit('c', 60); SlidingWindow::hit('c', 60);
        SlidingWindow::clear('c', 60);
        $this->assertSame(0.0, (float) SlidingWindow::count('c', 60));
    }
}
