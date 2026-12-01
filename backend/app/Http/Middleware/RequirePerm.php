<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** perm:works  -> admins and super admins always; staff only when that permission was granted to them. */
class RequirePerm
{
    public const KEYS = ['settings', 'services', 'works', 'gallery', 'users'];

    public function handle(Request $request, Closure $next, string $perm)
    {
        $u = $request->user();
        $ok = $u && ($u->isAdmin() || ($u->role === 'staff' && in_array($perm, (array) $u->perms, true)));
        abort_unless($ok, 403, 'غير مصرح');
        return $next($request);
    }
}
