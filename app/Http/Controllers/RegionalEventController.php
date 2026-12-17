<?php

namespace App\Http\Controllers;

use App\Models\RegionalEvent;
use App\Models\RegionalHoliday;
use App\Models\TerritorialUnit;
use App\Support\Agenda\EventCalendarFile;
use App\Support\ContextualLinks;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/**
 * Agenda Regional (DESG-22): upcoming events by default, this weekend, a month, a municipality, a
 * category and a search. Only published events; the list is paged on the server.
 */
class RegionalEventController extends Controller
{
    private const PER_PAGE = 12;

    private const CARD = ['id', 'name', 'slug', 'category', 'municipality', 'municipality_code', 'state', 'venue', 'starts_on', 'starts_at_time', 'ends_on', 'ends_at_time', 'event_status', 'admission', 'is_featured'];

    public function index(Request $request): Response
    {
        $zone = (string) config('agenda.timezone');
        $today = CarbonImmutable::now($zone)->startOfDay();
        $text = fn (string $key): ?string => is_string($request->query($key)) && $request->query($key) !== '' ? mb_substr((string) $request->query($key), 0, 120) : null;

        // Addresses of the old agenda (?month=, ?municipality_code=) keep working.
        $period = $text('periodo') ?? ($text('month') ? 'mes' : 'proximos');
        $period = in_array($period, ['proximos', 'fim-de-semana', 'mes'], true) ? $period : 'proximos';
        $month = $text('mes') ?? $text('month');
        $month = $month !== null && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month) ? $month : $today->format('Y-m');
        $code = $text('municipio') ?? $text('municipality_code');
        $unit = $code !== null && preg_match('/^\d{7}$/', $code) ? TerritorialUnit::query()->where('unit_type', 'municipality')->where('ibge_code', $code)->first(['ibge_code', 'name', 'state_code']) : null;
        $category = $text('categoria') ?? $text('category');
        $term = $text('q');

        [$from, $to] = match ($period) {
            'fim-de-semana' => self::weekend($today),
            'mes' => [CarbonImmutable::createFromFormat('!Y-m', $month, $zone)->startOfMonth(), CarbonImmutable::createFromFormat('!Y-m', $month, $zone)->endOfMonth()],
            default => [$today, null],
        };

        // "Feriado nacional/estadual" was a category of the old agenda: it lists holidays, not events.
        $holidayScope = ['Feriado nacional' => 'national', 'Feriado estadual' => 'state'][$category ?? ''] ?? null;
        $state = $unit->state_code ?? (preg_match('/^[A-Z]{2}$/', (string) $text('state')) ? (string) $text('state') : 'RS');

        $events = RegionalEvent::query()->select(self::CARD)->where('status', 'published')
            ->when($holidayScope, fn (Builder $query) => $query->whereRaw('1 = 0'))
            ->whereRaw('COALESCE(ends_on, starts_on) >= ?', [$from->toDateString()])
            ->when($to, fn (Builder $query, CarbonImmutable $end) => $query->whereDate('starts_on', '<=', $end->toDateString()))
            ->when($unit, fn (Builder $query, TerritorialUnit $place) => $query->where(fn (Builder $builder) => $builder->where('municipality_code', $place->ibge_code)->orWhere(fn (Builder $legacy) => $legacy->whereNull('municipality_code')->where('municipality', $place->name)->where('state', $place->state_code))))
            ->when($category, fn (Builder $query, string $name) => $query->where('category', $name))
            ->when($term, fn (Builder $query, string $search) => $query->where(fn (Builder $builder) => $builder->where('name', 'like', '%'.addcslashes($search, '\\%_').'%')->orWhere('description', 'like', '%'.addcslashes($search, '\\%_').'%')->orWhere('municipality', 'like', '%'.addcslashes($search, '\\%_').'%')))
            ->orderBy('starts_on')->orderBy('starts_at_time')->orderBy('id')
            ->paginate(self::PER_PAGE)->withQueryString();

        $holidays = RegionalHoliday::query()->where('date', '>=', $from->toDateString())->where('date', '<=', ($to ?? $today->addDays(45))->toDateString())
            ->where(fn (Builder $query) => $query->whereNull('state_code')->orWhere('state_code', $state))
            ->when($holidayScope, fn (Builder $query, string $scope) => $query->where('scope', $scope))
            ->orderBy('date')->limit($holidayScope ? 40 : 4)->get(['id', 'name', 'date', 'scope']);

        return Inertia::render('portal/regional-events', [
            'events' => self::existingPage($events),
            'holidays' => $term || ($category && ! $holidayScope) ? [] : $holidays,
            'filters' => array_filter(['periodo' => $period, 'mes' => $period === 'mes' ? $month : null, 'municipio' => $unit ? (string) $unit->ibge_code : null, 'categoria' => $category, 'q' => $term], fn ($value) => $value !== null),
            'place' => $unit ? ['code' => (string) $unit->ibge_code, 'name' => $unit->name, 'state' => $unit->state_code] : null,
            'range' => ['from' => $from->toDateString(), 'to' => $to?->toDateString()],
            ...self::facets(),
        ]);
    }

    public function show(RegionalEvent $event): Response
    {
        abort_unless($event->status === 'published', 404);
        $related = RegionalEvent::query()->select(self::CARD)->where('status', 'published')->whereKeyNot($event->id)
            ->whereRaw('COALESCE(ends_on, starts_on) >= ?', [now(config('agenda.timezone'))->toDateString()])
            ->where(fn (Builder $query) => $query->where('category', $event->category)->orWhere('municipality', $event->municipality))
            ->orderBy('starts_on')->limit(3)->get();

        return Inertia::render('portal/regional-event', [
            'event' => $event->only(['name', 'slug', 'description', 'category', 'municipality', 'state', 'venue', 'address', 'starts_on', 'starts_at_time', 'ends_on', 'ends_at_time', 'organizer', 'source_name', 'source_url', 'verified_at', 'additional_url', 'event_status', 'admission', 'updated_at']),
            'image' => $event->image_path !== null ? ['url' => '/storage/'.$event->image_path, 'width' => $event->getAttribute('image_width'), 'height' => $event->getAttribute('image_height')] : null,
            'related' => $related,
            'seeAlso' => ContextualLinks::forEvent(),
        ]);
    }

    /** The event as an iCalendar file, for the phone's calendar. */
    public function calendar(RegionalEvent $event): HttpResponse
    {
        abort_unless($event->status === 'published', 404);

        return response(EventCalendarFile::for($event, rtrim((string) config('app.url'), '/')), 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="'.$event->slug.'.ics"',
            'Cache-Control' => 'public, max-age=900',
        ]);
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} Saturday and Sunday of this weekend (today on a Sunday). */
    private static function weekend(CarbonImmutable $today): array
    {
        $saturday = $today->isSunday() ? $today->subDay() : ($today->isSaturday() ? $today : $today->next(CarbonImmutable::SATURDAY));

        return [$today->isSunday() ? $today : $saturday, $saturday->addDay()];
    }

    /**
     * Only the municipalities and categories that have upcoming events: short lists, not the 5.570 of Brazil.
     *
     * @return array{municipalities: list<array{code: string, name: string, state: string}>, categories: list<array{name: string, count: int}>}
     */
    private static function facets(): array
    {
        return Cache::remember('agenda:facets', 600, function (): array {
            $upcoming = fn () => RegionalEvent::query()->where('status', 'published')->whereRaw('COALESCE(ends_on, starts_on) >= ?', [now(config('agenda.timezone'))->toDateString()]);

            return [
                'municipalities' => array_values($upcoming()->whereNotNull('municipality_code')->distinct()->orderBy('municipality')->get(['municipality_code', 'municipality', 'state'])
                    ->map(fn (RegionalEvent $event) => ['code' => (string) $event->municipality_code, 'name' => (string) $event->municipality, 'state' => (string) $event->state])->unique('code')->all()),
                'categories' => array_values($upcoming()->selectRaw('category as name, count(*) as total')->groupBy('category')->orderBy('category')->get()
                    ->map(fn ($row) => ['name' => (string) $row->getAttribute('name'), 'count' => (int) $row->getAttribute('total')])->all()),
            ];
        });
    }
}
