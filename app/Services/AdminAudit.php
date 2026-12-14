<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AdminAuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** Writes the administrative audit trail. Callers pass only what an auditor needs, never passwords. */
final class AdminAudit
{
    public function __construct(private readonly Request $request) {}

    /** @param array<string, mixed> $properties */
    public function record(?User $actor, string $action, ?Model $subject = null, array $properties = []): AdminAuditLog
    {
        return AdminAuditLog::query()->create([
            'actor_id' => $actor?->id,
            'action' => $action,
            'subject_type' => $subject ? $subject->getMorphClass() : null,
            'subject_id' => $subject?->getKey(),
            'properties' => $properties === [] ? null : $properties,
            'ip_address' => $this->request->ip(),
        ]);
    }
}
