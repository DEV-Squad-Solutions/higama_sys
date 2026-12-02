<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;

/**
 * Sliding-window rate limiter (counter form): the count is the current window's hits plus the
 * previous window's hits weighted by how much of it still overlaps the last N seconds.
 * Unlike Laravel's fixed window, a burst cannot double up across a window boundary.
 * Works on any cache store (database, file, array, Redis); needs no queue and no Redis.
 */
class SlidingWindow
{
    private static function slot(int $window): array
    {
        $now = now()->timestamp;
        $cur = intdiv($now, $window);
        return [$cur, ($now % $window) / $window];
    }

    private static function k(string $key, int $slot): string
    {
        return 'sw:' . sha1($key) . ':' . $slot;
    }

    /** Hits in the last $window seconds (estimated). */
    public static function count(string $key, int $window): float
    {
        [$cur, $elapsed] = self::slot($window);
        $c = (int) Cache::get(self::k($key, $cur), 0);
        $p = (int) Cache::get(self::k($key, $cur - 1), 0);
        return $c + $p * (1 - $elapsed);
    }

    public static function tooMany(string $key, int $max, int $window): bool
    {
        return self::count($key, $window) >= $max;
    }

    public static function hit(string $key, int $window): void
    {
        [$cur] = self::slot($window);
        $k = self::k($key, $cur);
        if (! Cache::add($k, 0, $window * 2 + 5)) { /* exists */ }
        Cache::increment($k);
    }

    public static function clear(string $key, int $window): void
    {
        [$cur] = self::slot($window);
        Cache::forget(self::k($key, $cur));
        Cache::forget(self::k($key, $cur - 1));
    }

    /** Seconds until one more hit would be allowed (at least 1). */
    public static function retryAfter(string $key, int $max, int $window): int
    {
        for ($s = 1; $s <= $window; $s++) {
            [$cur, $el] = self::slot($window);
            $el = (($el * $window) + $s) / $window;
            $c = (int) Cache::get(self::k($key, $cur), 0);
            $p = (int) Cache::get(self::k($key, $cur - 1), 0);
            if ($el >= 1) { $c = 0; $p = (int) Cache::get(self::k($key, $cur), 0); $el -= 1; }
            if ($c + $p * (1 - $el) < $max) return $s;
        }
        return $window;
    }
}
