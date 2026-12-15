<?php

declare(strict_types=1);

namespace App\Actions\Tournaments;

use App\Models\Tournament;
use App\Models\TournamentRules;
use App\Support\Tournaments\RulesText;

/** Writes a new version of the rules when the settings say something else. Call it with the championship locked. */
final class UpdateRules
{
    public function __construct(private readonly NotifyEntries $notify) {}

    public function handle(Tournament $tournament): void
    {
        $body = RulesText::compose($tournament);
        $current = TournamentRules::query()->where('tournament_id', $tournament->id)->orderByDesc('version')->lockForUpdate()->first();
        if ($current?->body === $body) {
            return;
        }
        $version = ($current->version ?? 0) + 1;
        $tournament->rules()->create(['version' => $version, 'body' => $body]);
        $tournament->update(['rules_version' => $version]);
        if ($current !== null) {
            $this->notify->everyone($tournament, "O regulamento mudou (versão {$version}). Confira as datas e as regras na página do campeonato.");
        }
    }
}
