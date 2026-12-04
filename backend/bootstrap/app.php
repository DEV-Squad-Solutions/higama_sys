<?php

use App\Http\Middleware\SecurityHeaders;
use Illuminate\Auth\Middleware\Authorize;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Routing\Middleware\SubstituteBindings;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Security headers on every response.
        $middleware->append(SecurityHeaders::class);
        // Global per-user/IP rate limit on the API (limiter defined in AppServiceProvider).
        $middleware->alias(['perm' => \App\Http\Middleware\RequirePerm::class, 'slide' => \App\Http\Middleware\SlidingThrottle::class]);
        $middleware->api(prepend: [\App\Http\Middleware\SlidingThrottle::class . ':120,60']);   // global per-user/IP limit, sliding window
        $middleware->api(append: [\App\Http\Middleware\ResolveCenter::class]);
        // No web login page exists: guests are never redirected, they get a JSON 401.
        $middleware->redirectGuestsTo(fn () => null);
        // Authorize (can:admin) must run BEFORE route-model binding so that a
        // non-admin gets 403 for every id instead of a 404 that reveals which ids exist.
        $priority = array_values(array_filter((new ReflectionClass(\Illuminate\Foundation\Http\Kernel::class))->getDefaultProperties()['middlewarePriority'], fn ($m) => $m !== Authorize::class));
        array_splice($priority, (int) array_search(SubstituteBindings::class, $priority), 0, [Authorize::class]);
        // The center must be known BEFORE route-model binding, or {booking}/{specialist}/... would bind rows of other centers.
        array_splice($priority, (int) array_search(SubstituteBindings::class, $priority), 0, [\App\Http\Middleware\ResolveCenter::class]);
        $middleware->priority($priority);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // The API is JSON only: an unauthenticated call must be a 401 even without an
        // Accept header (there is no "login" web route to redirect to).
        $exceptions->shouldRenderJsonWhen(fn ($request, $e) => $request->is('api/*') || $request->expectsJson());
        // Never show the customer a framework sentence such as "No query results for model [App\Models\Booking]".
        $exceptions->render(function (\Illuminate\Database\Eloquent\ModelNotFoundException $e, $request) {
            if ($request->is('api/*') || $request->expectsJson()) return response()->json(['message' => 'مش لاقي الحجز أو العنصر ده. جرّب تفتح الصفحة من جديد.'], 404);
        });
        $exceptions->render(function (\Symfony\Component\HttpKernel\Exception\NotFoundHttpException $e, $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                $m = $e->getPrevious() instanceof \Illuminate\Database\Eloquent\ModelNotFoundException ? 'مش لاقي الحجز أو العنصر ده. جرّب تفتح الصفحة من جديد.' : (str_contains($e->getMessage(), 'could not be found') || $e->getMessage() === '' ? 'الصفحة دي مش موجودة.' : $e->getMessage());
                return response()->json(['message' => $m], 404);
            }
        });
    })->create();
