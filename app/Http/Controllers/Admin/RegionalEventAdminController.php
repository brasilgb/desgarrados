<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\EventSource;
use App\Models\EventSubmission;
use App\Models\RegionalEvent;
use App\Models\RegionalEventChange;
use App\Models\TerritorialUnit;
use App\Services\Agenda\DuplicateFinder;
use App\Services\Agenda\EventNormalizer;
use App\Support\Agenda\EventImage;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Events of the agenda and the queues of the importer (DESG-22): awaiting review, possible duplicates,
 * detected changes and cancelled events. Nothing imported is published without a person here.
 */
class RegionalEventAdminController extends Controller
{
    private const STATES = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

    /** Categories used before DESG-22. Events that already have one keep it; new ones use the subjects. */
    private const LEGACY_CATEGORIES = ['Festa municipal', 'Festa da uva e vitivinicultura', 'Feira agropecuária', 'Exposição rural', 'Rodeio e tradicionalismo', 'Evento cultural', 'Festa comunitária', 'Feriado'];

    private const QUEUES = ['revisao' => 'Aguardando revisão', 'comunidade' => 'Enviados pelo público', 'duplicidades' => 'Possíveis duplicidades', 'alteracoes' => 'Alterações detectadas', 'cancelados' => 'Cancelados', 'publicados' => 'Publicados', 'todos' => 'Todos'];

    public function index(Request $request): Response
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:120'], 'state' => ['nullable', Rule::in(self::STATES)], 'municipality' => ['nullable', 'string', 'max:120'], 'category' => ['nullable', 'string', 'max:120'], 'fila' => ['nullable', Rule::in(array_keys(self::QUEUES))]]);
        $queue = $filters['fila'] ?? (RegionalEvent::query()->where('status', 'review')->exists() ? 'revisao' : 'todos');

        $changes = null;
        $events = null;
        $submissions = null;
        if ($queue === 'comunidade') {
            // Oldest first: the order in which people are waiting. The private contact is only on its own page.
            $submissions = EventSubmission::query()->with('event:id,name')->where('state', 'review')->orderBy('confirmed_at')->orderBy('id')->paginate(20, ['id', 'type', 'proposed', 'regional_event_id', 'confirmed_at'])->withQueryString();
        } elseif ($queue === 'alteracoes') {
            $changes = $this->pendingChanges()->with(['event:id,name,slug,starts_on,status,event_status,municipality,state', 'import.source:id,name'])
                ->latest('created_at')->paginate(20)->withQueryString();
        } else {
            $events = $this->queue($queue)->with('source:id,name')
                ->when($filters['q'] ?? null, fn (Builder $query, $term) => $query->where('name', 'like', '%'.addcslashes((string) $term, '\\%_').'%'))
                ->when($filters['state'] ?? null, fn (Builder $query, $state) => $query->where('state', $state))
                ->when($filters['municipality'] ?? null, fn (Builder $query, $city) => $query->where('municipality', $city))
                ->when($filters['category'] ?? null, fn (Builder $query, $category) => $query->where('category', $category))
                ->with('duplicateOf:id,name,slug,category,starts_on,starts_at_time,ends_on,ends_at_time,municipality,municipality_code,state,venue,address,organizer,source_name,status')
                ->orderBy($queue === 'revisao' ? 'starts_on' : 'id', $queue === 'revisao' ? 'asc' : 'desc')
                ->paginate(20, ['id', 'name', 'slug', 'category', 'municipality', 'municipality_code', 'state', 'venue', 'address', 'organizer', 'starts_on', 'starts_at_time', 'ends_on', 'ends_at_time', 'status', 'event_status', 'is_featured', 'source_name', 'event_source_id', 'duplicate_of_id', 'duplicate_status', 'last_seen_at', 'locked_fields'])
                ->withQueryString();
            foreach ($events->items() as $event) {
                if ($event->duplicate_status === 'suspected' && $event->duplicateOf !== null) {
                    [$one, $other] = [$event->attributesToArray(), $event->duplicateOf->attributesToArray()];
                    $event->setAttribute('comparison', ['reasons' => array_map(fn (string $reason) => DuplicateFinder::REASONS[$reason], DuplicateFinder::reasons($one, $other)), 'differences' => DuplicateFinder::differences($one, $other)]);
                }
            }
        }

        return Inertia::render('admin/regional-events/index', [
            'queue' => $queue,
            'queues' => collect(self::QUEUES)->map(fn (string $label, string $key) => ['key' => $key, 'label' => $label, 'count' => match ($key) {
                'alteracoes' => $this->pendingChanges()->count(), 'comunidade' => EventSubmission::query()->where('state', 'review')->count(), default => $this->queue($key)->count(),
            }])->values(),
            'events' => $events,
            'changes' => $changes,
            'submissions' => $submissions,
            'sourceAlerts' => EventSource::alerts(),
            'filters' => $filters,
            'states' => self::STATES,
            'categories' => self::categories(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/regional-events/form', ['event' => null, ...$this->formOptions()]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $data['slug'] = $this->slug($data['name']);
        $data['updated_by'] = $request->user()->id;
        $event = RegionalEvent::create($data);

        return to_route('admin.regional-events.edit', $event)->with('success', 'Evento criado. Confira fonte e datas antes de publicar.');
    }

    public function edit(RegionalEvent $event): Response
    {
        // Editors see which source brought the event, not the address the server reads.
        $event->load(['source:id,name', 'duplicateOf:id,name,slug,starts_on,municipality,state,source_name']);

        return Inertia::render('admin/regional-events/form', [
            'event' => $event,
            'image' => $event->image_path !== null ? ['url' => $event->status === 'published' ? '/storage/'.$event->image_path : null] : null,
            'changes' => $event->changes()->limit(20)->get(['id', 'kind', 'changes', 'applied', 'reviewed_at', 'resolved_at', 'created_at']),
            ...$this->formOptions(),
        ]);
    }

    public function update(Request $request, RegionalEvent $event): RedirectResponse
    {
        $data = $this->validated($request, $event);
        $data['slug'] = $this->slug($data['name'], $event->id);
        // A person's correction of an imported event is kept: the importer will not overwrite these fields.
        if ($event->event_source_id !== null) {
            $corrected = array_keys(array_filter(array_intersect_key($data, array_flip(RegionalEvent::IMPORTED_FIELDS)), fn ($value, string $field) => (string) $value !== (string) ($event->imported_data[$field] ?? ''), ARRAY_FILTER_USE_BOTH));
            $data['locked_fields'] = array_values(array_unique([...($event->locked_fields ?? []), ...$corrected]));
        }
        $image = $event->image_path;
        if ($image !== null && $request->boolean('remove_image')) {
            $data = [...$data, 'image_path' => null, 'image_width' => null, 'image_height' => null];
        }
        $event->forceFill([...$data, 'updated_by' => $request->user()->id])->save();
        if ($event->image_path === null) {
            EventImage::delete($image);
        }

        return back()->with('success', 'Evento atualizado.');
    }

    /** Publishes an event of the review queue. Date, municipality and category must be real by now. */
    public function approve(Request $request, RegionalEvent $event): RedirectResponse
    {
        abort_unless(in_array($event->status, ['review', 'draft', 'unconfirmed'], true), 422, 'Só eventos em revisão ou rascunho podem ser publicados por aqui.');
        $problems = [];
        if (blank($event->municipality) || $event->municipality_code === null) {
            $problems[] = 'informe o município (do catálogo do IBGE)';
        }
        if ($event->category === EventNormalizer::UNCLASSIFIED || blank($event->category)) {
            $problems[] = 'escolha a categoria';
        }
        if ($event->duplicate_status === 'suspected') {
            $problems[] = 'resolva a possível duplicidade';
        }
        if ($problems !== []) {
            throw ValidationException::withMessages(['event' => 'Antes de publicar, '.implode(', ', $problems).'.']);
        }
        $event->forceFill(['status' => 'published', 'verified_at' => now()->toDateString(), 'updated_by' => $request->user()->id])->save();

        return back()->with('success', 'Evento publicado.');
    }

    public function reject(Request $request, RegionalEvent $event): RedirectResponse
    {
        $event->forceFill(['status' => 'rejected', 'is_featured' => false, 'updated_by' => $request->user()->id])->save();

        return back()->with('success', 'Evento rejeitado. Ele não volta à fila em novas importações.');
    }

    /** Decides a possible duplicate: "distinct" keeps both; "same" rejects this one and keeps the other. */
    public function resolveDuplicate(Request $request, RegionalEvent $event): RedirectResponse
    {
        $decision = $request->validate(['decision' => ['required', 'in:distinct,same']])['decision'];
        abort_if($event->duplicate_status !== 'suspected', 422, 'Este evento não está marcado como possível duplicidade.');
        $event->forceFill($decision === 'distinct'
            ? ['duplicate_status' => 'dismissed', 'updated_by' => $request->user()->id]
            : ['duplicate_status' => 'confirmed', 'status' => 'rejected', 'is_featured' => false, 'updated_by' => $request->user()->id])->save();

        return back()->with('success', $decision === 'distinct' ? 'Marcado como evento diferente.' : 'Marcado como o mesmo evento. Esta cópia foi rejeitada; a outra continua.');
    }

    /** Marks a detected change as seen; with "apply", copies the new values the importer held back. */
    public function reviewChange(Request $request, RegionalEventChange $change): RedirectResponse
    {
        $apply = $request->boolean('apply');
        $event = $change->event;
        if ($apply && $event !== null && ! $change->applied && ! in_array($change->kind, RegionalEventChange::NOTICES, true)) {
            $values = [];
            foreach ($change->changes as $field => $pair) {
                if (in_array($field, RegionalEvent::IMPORTED_FIELDS, true) && is_array($pair) && ! in_array($field, $event->locked_fields ?? [], true)) {
                    $values[$field] = $pair[1] ?? null;
                }
            }
            if (isset($values['starts_on']) && ($values['event_status'] ?? $event->event_status) === 'scheduled') {
                $values['event_status'] = 'rescheduled';
            }
            $event->forceFill([...$values, 'verified_at' => now()->toDateString(), 'updated_by' => $request->user()->id])->save();
        }
        $change->forceFill(['reviewed_at' => now(), 'reviewed_by' => $request->user()->id, 'applied' => $change->applied || $apply])->save();

        return back()->with('success', $apply ? 'Alteração aplicada ao evento.' : 'Alteração conferida.');
    }

    public function duplicate(RegionalEvent $event): RedirectResponse
    {
        $copy = $event->replicate(['event_source_id', 'external_id', 'fingerprint', 'imported_data', 'locked_fields', 'duplicate_of_id', 'duplicate_status', 'last_checked_at', 'last_seen_at', 'source_season', 'absent_reads', 'absent_since', 'origin', 'image_path', 'image_width', 'image_height']);
        $copy->forceFill(['name' => Str::limit($event->name.' (nova edição)', 180, ''), 'slug' => $this->slug($event->name.' nova edicao'), 'status' => 'draft', 'event_status' => 'scheduled', 'is_featured' => false])->save();

        return to_route('admin.regional-events.edit', $copy)->with('success', 'Cópia criada como rascunho. Revise datas, fonte e local antes de publicar.');
    }

    public function destroy(RegionalEvent $event): RedirectResponse
    {
        // An imported event would come back with the next import: it is rejected instead, and stays out.
        if ($event->event_source_id !== null) {
            $event->forceFill(['status' => 'rejected', 'is_featured' => false])->save();

            return to_route('admin.regional-events.index')->with('success', 'Evento importado rejeitado: ele não volta em novas importações.');
        }
        $event->delete();

        return to_route('admin.regional-events.index')->with('success', 'Evento removido.');
    }

    /**
     * What waits for an editor. An event that came back to its source solves its own alert: both stay in
     * the history of the event only.
     *
     * @return Builder<RegionalEventChange>
     */
    private function pendingChanges(): Builder
    {
        return RegionalEventChange::query()->whereNull('reviewed_at')->whereNull('resolved_at')->whereNotIn('kind', ['created', 'reappeared']);
    }

    /** @return Builder<RegionalEvent> */
    private function queue(string $queue): Builder
    {
        $query = RegionalEvent::query();

        return match ($queue) {
            'revisao' => $query->where('status', 'review')->where(fn (Builder $builder) => $builder->whereNull('duplicate_status')->orWhere('duplicate_status', '!=', 'suspected')),
            'duplicidades' => $query->where('duplicate_status', 'suspected')->where('status', '!=', 'rejected'),
            'cancelados' => $query->where('event_status', 'cancelled')->where('status', '!=', 'rejected'),
            'publicados' => $query->where('status', 'published'),
            default => $query,
        };
    }

    /** @return list<string> */
    private static function categories(): array
    {
        return array_values(array_unique([...EventNormalizer::categories(), ...self::LEGACY_CATEGORIES]));
    }

    /** @return array<string, mixed> */
    private function formOptions(): array
    {
        return ['states' => self::STATES, 'categories' => self::categories(), 'statuses' => RegionalEvent::STATUSES, 'eventStatuses' => RegionalEvent::EVENT_STATUSES];
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?RegionalEvent $event = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => ['required', Rule::in([...self::categories(), ...($event ? [$event->category] : [])])],
            'municipality' => ['required', 'string', 'max:120'],
            'state' => ['required', Rule::in(self::STATES)],
            'venue' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'starts_on' => ['required', 'date'],
            'starts_at_time' => ['nullable', 'date_format:H:i'],
            'ends_on' => ['nullable', 'date', 'after_or_equal:starts_on'],
            'ends_at_time' => ['nullable', 'date_format:H:i'],
            'organizer' => ['nullable', 'string', 'max:180'],
            'source_name' => ['required', 'string', 'max:180'],
            // An event of the community may have no page of its own.
            'source_url' => [$event?->origin === 'community' ? 'nullable' : 'required', 'url', 'max:2048', 'regex:/^https?:\/\//i'],
            'verified_at' => ['required', 'date', 'before_or_equal:today'],
            'additional_url' => ['nullable', 'url', 'max:2048', 'regex:/^https?:\/\//i'],
            'status' => ['required', Rule::in(array_keys(RegionalEvent::STATUSES))],
            'event_status' => ['required', Rule::in(array_keys(RegionalEvent::EVENT_STATUSES))],
            'admission' => ['nullable', 'in:free,paid'],
            'is_featured' => ['required', 'boolean'],
        ]);
        $data['is_featured'] = (bool) $data['is_featured'];
        // The IBGE code follows the name and the state typed, when the catalogue knows them.
        $data['municipality_code'] = TerritorialUnit::query()->where('unit_type', 'municipality')->where('state_code', $data['state'])
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($data['municipality']))])->value('ibge_code');
        if ($data['status'] === 'published' && $data['category'] === EventNormalizer::UNCLASSIFIED) {
            throw ValidationException::withMessages(['category' => 'Escolha a categoria antes de publicar.']);
        }

        return $data;
    }

    private function slug(string $name, ?int $ignore = null): string
    {
        $base = Str::slug($name);
        $slug = $base;
        for ($suffix = 2; RegionalEvent::query()->where('slug', $slug)->when($ignore, fn ($query) => $query->whereKeyNot($ignore))->exists(); $suffix++) {
            $slug = $base.'-'.$suffix;
        }

        return $slug;
    }
}
