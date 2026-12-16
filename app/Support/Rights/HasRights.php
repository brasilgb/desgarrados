<?php

namespace App\Support\Rights;

/**
 * Copyright record of a publication or a file.
 *
 * New records start as own work. Records older than the copyright review have no type: they keep
 * working until `desgarrados:auditoria-autoral` classifies or withdraws them.
 */
trait HasRights
{
    public function initializeHasRights(): void
    {
        $this->mergeFillable(RightsPolicy::FIELDS);
        $this->mergeCasts(['rights_checked_at' => 'date:Y-m-d']);
        // May hold a contract number or a personal detail: for the panel only.
        $this->makeHidden('rights_evidence');
        $this->attributes += ['rights_type' => 'own', 'rights_status' => RightsPolicy::APPROVED];
    }

    /** @return array<string, string> */
    public function rightsProblems(): array
    {
        return RightsPolicy::problems($this->only(RightsPolicy::FIELDS));
    }

    public function rightsCleared(): bool
    {
        return $this->rightsProblems() === [];
    }

    /** Not reviewed yet: neither proven nor refused. */
    public function rightsUnreviewed(): bool
    {
        return $this->getAttribute('rights_type') === null && $this->getAttribute('rights_status') !== RightsPolicy::WITHDRAWN;
    }

    public function rightsWithdrawn(): bool
    {
        return $this->getAttribute('rights_status') === RightsPolicy::WITHDRAWN;
    }
}
