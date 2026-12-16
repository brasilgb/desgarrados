<?php

namespace App\Services\Agenda;

use App\Models\RegionalEvent;
use Illuminate\Database\Eloquent\Collection;

/**
 * Events that may be the same one: same municipality, overlapping dates and a similar name, whether typed
 * by a person, imported or sent by the public. It only suggests; a person decides.
 */
class DuplicateFinder
{
    private const SIMILARITY = 80.0;

    /**
     * @param  array<string, mixed>  $data
     * @param  int|null  $exceptSourceId  events of this source are not candidates (it identifies its own)
     * @return Collection<int, RegionalEvent>
     */
    public function candidates(array $data, ?int $exceptSourceId = null, ?int $exceptId = null): Collection
    {
        $start = (string) $data['starts_on'];
        $end = (string) ($data['ends_on'] ?? $start);
        $code = $data['municipality_code'] ?? null;
        $name = EventNormalizer::comparable((string) $data['name']);

        return RegionalEvent::query()
            ->when($exceptSourceId !== null, fn ($query) => $query->where(fn ($query) => $query->whereNull('event_source_id')->orWhere('event_source_id', '!=', $exceptSourceId)))
            ->when($exceptId !== null, fn ($query) => $query->whereKeyNot($exceptId))
            ->where('status', '!=', 'rejected')
            ->where(fn ($query) => $code !== null ? $query->where('municipality_code', $code)->orWhere('municipality', $data['municipality']) : $query->where('municipality', $data['municipality']))
            ->whereDate('starts_on', '<=', $end)->whereRaw('COALESCE(ends_on, starts_on) >= ?', [$start])
            ->orderBy('id')->limit(50)->get(['id', 'name', 'slug', 'starts_on', 'ends_on', 'municipality', 'state', 'venue', 'organizer', 'source_name', 'status', 'origin'])
            ->filter(function (RegionalEvent $candidate) use ($name): bool {
                similar_text($name, EventNormalizer::comparable((string) $candidate->name), $percent);

                return $percent >= self::SIMILARITY;
            })->values();
    }
}
