<?php

namespace App\Http\Middleware;

use App\Models\Center;
use App\Support\CurrentCenter;
use Closure;
use Illuminate\Http\Request;

/**
 * Decides which center a request works in.
 *  - a center admin / customer is ALWAYS bound to their own center (a header cannot move them);
 *  - a super admin and anonymous visitors choose with the X-Center header (slug);
 *  - with no header the first center is used, so older clients keep working.
 */
class ResolveCenter
{
    public function handle(Request $request, Closure $next)
    {
        $user = auth('sanctum')->user();
        $center = null;

        if ($user && $user->role !== 'super_admin' && $user->center_id) {
            $center = Center::find($user->center_id);
        } elseif ($slug = $request->header('X-Center')) {
            $center = Center::where('slug', $slug)->where('is_active', true)->first();
            if (! $center) {
                return response()->json(['message' => 'Center not found.'], 404);
            }
        } elseif (! ($user && $user->role === 'super_admin')) {
            $center = Center::default();
        }

        app(CurrentCenter::class)->set($center);
        return $next($request);
    }
}
