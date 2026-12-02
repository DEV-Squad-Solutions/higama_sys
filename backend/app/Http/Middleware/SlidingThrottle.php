<?php

namespace App\Http\Middleware;

use App\Support\SlidingWindow;
use Closure;
use Illuminate\Http\Request;

/** slide:MAX,SECONDS. Counts every request per route and user/IP over a sliding window. */
class SlidingThrottle
{
    public function handle(Request $request, Closure $next, int $max = 60, int $seconds = 60)
    {
        $who = $request->user()?->id ? 'u' . $request->user()->id : $request->ip();
        $key = ($request->route()?->getDomain() ?? '') . '|' . ($request->route()?->uri() ?? $request->path()) . '|' . $request->method() . "|$max/$seconds|" . $who;
        if (SlidingWindow::tooMany($key, $max, $seconds)) {
            $retry = SlidingWindow::retryAfter($key, $max, $seconds);
            return response()->json(['message' => 'Too many requests. Try again later.'], 429, ['Retry-After' => $retry, 'X-RateLimit-Limit' => $max, 'X-RateLimit-Remaining' => 0]);
        }
        SlidingWindow::hit($key, $seconds);
        $response = $next($request);
        $response->headers->set('X-RateLimit-Limit', (string) $max);
        $response->headers->set('X-RateLimit-Remaining', (string) max(0, (int) floor($max - SlidingWindow::count($key, $seconds))));
        return $response;
    }
}
