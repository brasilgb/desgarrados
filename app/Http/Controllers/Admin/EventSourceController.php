<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Agenda\ImportEventSource;
use App\Http\Controllers\Controller;
use App\Jobs\ImportEventSourceJob;
use App\Models\EventImport;
use App\Models\EventSource;
use App\Services\Agenda\EventNormalizer;
use App\Services\Agenda\FetchFailed;
use App\Services\Agenda\SafeFetcher;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Sources of the agenda and their import runs. Only administrators: a source makes the server read an address. */
class EventSourceController extends Controller
{
    public function index(): Response
    {
        $sources = EventSource::query()->withCount(['events', 'events as review_count' => fn ($query) => $query->where('status', 'review')])
            ->orderByDesc('active')->orderBy('name')->get()
            ->each(fn (EventSource $source) => $source->setAttribute('coverage_state', $source->coverageState())->setAttribute('last_read_complete', $source->completeness()));

        return Inertia::render('admin/agenda/sources', [
            'sources' => $sources,
            'adapters' => EventSource::ADAPTERS,
            'autoPublishEnabled' => (bool) config('agenda.auto_publish_enabled'),
        ]);
    }

    public function imports(Request $request): Response
    {
        $source = $request->integer('fonte') ?: null;

        return Inertia::render('admin/agenda/imports', [
            'imports' => EventImport::query()->with('source:id,name,slug')->when($source, fn ($query, $id) => $query->where('event_source_id', $id))
                ->latest('started_at')->paginate(25)->withQueryString(),
            'sources' => EventSource::query()->orderBy('name')->get(['id', 'name']),
            'filters' => ['fonte' => $source],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/agenda/source-form', ['source' => null, ...$this->options()]);
    }

    public function store(Request $request): RedirectResponse
    {
        $source = EventSource::query()->create([...$this->validated($request), 'slug' => $this->slug((string) $request->input('name'))]);

        return to_route('admin.agenda.sources.edit', $source)->with('success', 'Fonte cadastrada, inativa. Faça uma simulação antes de ativar.');
    }

    public function edit(EventSource $source): Response
    {
        return Inertia::render('admin/agenda/source-form', ['source' => $source, 'lastImports' => $source->imports()->limit(5)->get(), ...$this->options()]);
    }

    public function update(Request $request, EventSource $source): RedirectResponse
    {
        $data = $this->validated($request, $source);
        // A new address is read from scratch: what the old one said about caching no longer applies.
        if ($data['url'] !== $source->url) {
            $source->forceFill(['etag' => null, 'last_modified' => null, 'next_run_at' => null]);
        }
        $source->fill($data)->save();

        return back()->with('success', 'Fonte atualizada.');
    }

    public function toggle(EventSource $source): RedirectResponse
    {
        $source->forceFill(['active' => ! $source->active, 'next_run_at' => $source->active ? $source->next_run_at : null])->save();

        return back()->with('success', $source->active ? 'Fonte ativada: será lida na próxima rodada do agendador.' : 'Fonte desativada. Os eventos já importados continuam.');
    }

    /** Reads now, through the queue: a slow source does not hold the panel. */
    public function run(EventSource $source): RedirectResponse
    {
        ImportEventSourceJob::dispatch($source->id, 'manual');

        return back()->with('success', 'Leitura colocada na fila. O resultado aparece no histórico de importações.');
    }

    /** Reads now and compares, without writing any event. */
    public function dryRun(EventSource $source, ImportEventSource $import): RedirectResponse
    {
        try {
            $run = $import->run($source, 'manual', dryRun: true);
        } catch (FetchFailed $failure) {
            return back()->with('error', 'Simulação não concluída: '.$failure->getMessage());
        }
        if ($run->status !== 'success') {
            return back()->with('error', 'Simulação com falha: '.($run->error ?? $run->status));
        }

        return back()->with('success', "Simulação: {$run->found} itens lidos, {$run->created} seriam novos, ".($run->updated + $run->rescheduled + $run->cancelled)." alterados, {$run->duplicates} possíveis duplicidades e {$run->invalid} ignorados".(($held = (int) ($run->stats['held'] ?? 0)) > 0 ? ", {$held} deles com nome a analisar" : '').'. Nada foi gravado.');
    }

    public function destroy(EventSource $source): RedirectResponse
    {
        abort_if($source->events()->exists(), 422, 'Esta fonte já trouxe eventos. Desative-a em vez de excluir, para manter a origem registrada.');
        $source->delete();

        return to_route('admin.agenda.sources.index')->with('success', 'Fonte excluída.');
    }

    /** @return array<string, mixed> */
    private function options(): array
    {
        return ['adapters' => EventSource::ADAPTERS, 'categories' => EventNormalizer::categories(), 'autoPublishEnabled' => (bool) config('agenda.auto_publish_enabled')];
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?EventSource $source = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'adapter' => ['required', Rule::in(array_keys(EventSource::ADAPTERS))],
            'url' => ['required', 'url', 'max:2048', 'regex:/^https?:\/\//i'],
            'homepage_url' => ['nullable', 'url', 'max:2048', 'regex:/^https?:\/\//i'],
            'state' => ['required', 'string', 'size:2', 'alpha'],
            'default_category' => ['nullable', Rule::in(EventNormalizer::categories())],
            'default_municipality' => ['nullable', 'string', 'max:120'],
            'official' => ['required', 'boolean'],
            'auto_publish' => ['required', 'boolean'],
            'frequency_minutes' => ['required', 'integer', 'min:60', 'max:43200'],
            'timeout_seconds' => ['required', 'integer', 'min:5', 'max:60'],
            'coverage_ends_on' => ['nullable', 'date_format:Y-m-d'],
            'settings' => ['nullable', 'string', 'max:5000'],
            'terms_note' => ['nullable', 'string', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);
        // The same check as the importer, before saving: an internal address is refused at once.
        try {
            app(SafeFetcher::class)->check($data['url']);
        } catch (FetchFailed $failure) {
            if (! $failure->transient) {
                throw ValidationException::withMessages(['url' => $failure->getMessage()]);
            }
        }
        $settings = null;
        if (filled($data['settings'] ?? null)) {
            $settings = json_decode((string) $data['settings'], true, 16);
            if (! is_array($settings)) {
                throw ValidationException::withMessages(['settings' => 'As configurações precisam ser um JSON válido.']);
            }
        }
        if ($data['auto_publish'] && ! $data['official']) {
            throw ValidationException::withMessages(['auto_publish' => 'Só fontes oficiais aprovadas podem publicar sem revisão.']);
        }

        return [...$data, 'state' => strtoupper($data['state']), 'settings' => $settings];
    }

    private function slug(string $name): string
    {
        $base = Str::limit(Str::slug($name), 100, '') ?: 'fonte';
        $slug = $base;
        for ($suffix = 2; EventSource::query()->where('slug', $slug)->exists(); $suffix++) {
            $slug = $base.'-'.$suffix;
        }

        return $slug;
    }
}
