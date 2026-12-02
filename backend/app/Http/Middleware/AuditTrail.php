<?php

namespace App\Http\Middleware;

use App\Models\AuditLog;
use App\Support\CurrentCenter;
use Closure;
use Illuminate\Http\Request;

/** Logs every signed-in change (POST/PUT/PATCH/DELETE): who, which route, which center, result. Never the body. */
class AuditTrail
{
    public function handle(Request $request, Closure $next)
    {
        $response = $next($request);
        if (in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true) && ($user = $request->user())) {
            $route = $request->route();
            $target = null;
            if ($route) foreach (['id', 'booking', 'user', 'specialist', 'item', 'work', 'branch', 'blockedSlot'] as $k) {
                $v = $route->parameter($k);
                if (is_object($v)) $v = $v->getKey();
                if (is_numeric($v)) { $target = (int) $v; break; }
            }
            if ($target === null && $response->getStatusCode() === 201) {   // a create: the new id (read from the response, nothing else)
                $j = json_decode((string) $response->getContent(), true);
                if (is_array($j) && isset($j['id']) && is_numeric($j['id'])) $target = (int) $j['id'];
            }
            $center = app(CurrentCenter::class)->id() ?? $user->center_id;
            if ($route && str_contains((string) $route->uri(), 'platform/centers/{id}')) $center = (int) $route->parameter('id');
            AuditLog::record($request->method() . ' /' . ($route?->uri() ?? $request->path()), $user, $center, $target, $response->getStatusCode());
        }
        return $response;
    }
}
