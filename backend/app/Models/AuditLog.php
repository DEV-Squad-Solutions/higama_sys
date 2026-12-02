<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One line of the audit trail. No center scope on purpose: super admin reads all, center admins read their own via the controller. */
class AuditLog extends Model
{
    public $timestamps = false;
    protected $guarded = [];
    protected $casts = ['created_at' => 'datetime'];

    public static function record(string $action, ?User $actor, ?int $centerId, ?int $targetId = null, ?int $status = null): void
    {
        try {
            static::create([
                'center_id' => $centerId, 'actor_id' => $actor?->id, 'actor_name' => $actor?->name, 'actor_role' => $actor?->role,
                'action' => mb_substr($action, 0, 160), 'target_id' => $targetId, 'status' => $status, 'ip' => request()->ip(),
            ]);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Audit write failed: ' . $e->getMessage());   // an audit failure must never break the action
        }
    }
}
