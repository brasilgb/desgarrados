<?php

namespace Tests\Feature;

use App\Actions\Agenda\ImportEventSource;
use App\Enums\UserRole;
use App\Models\EventImport;
use App\Models\EventSource;
use App\Models\RegionalEvent;
use App\Models\RegionalEventChange;
use App\Models\TerritorialUnit;
use App\Models\User;
use App\Services\Agenda\SafeFetcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** DESG-22.1: same decisions in dry runs and imports, absences from the source and yearly coverage. */
class AgendaReliabilityTest extends TestCase
{
    use RefreshDatabase;

    private const URL = 'https://agenda.exemplo.gov.br/calendario.csv';

    private const HEADER = "Calendário,,\nEVENTO,MUNICÍPIO,DATA\n";

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        Storage::fake('local');
        $this->travelTo(now('America/Sao_Paulo')->setDate(2026, 12, 16)->setTime(17, 25));
        $this->app->instance(SafeFetcher::class, new SafeFetcher(fn (string $host): array => ['93.184.216.34']));
        TerritorialUnit::query()->forceCreate(['ibge_code' => 4322509, 'unit_type' => 'municipality', 'name' => 'Vacaria', 'state_code' => 'RS']);
    }

    /** @param array<string, mixed> $attributes */
    private function source(array $attributes = []): EventSource
    {
        return EventSource::query()->forceCreate(['name' => 'Calendário de teste', 'slug' => 'calendario-de-teste', 'adapter' => 'csv', 'url' => self::URL, 'state' => 'RS', 'active' => true, 'official' => true, 'default_category' => 'Rodeios crioulos', 'frequency_minutes' => 1440, 'timeout_seconds' => 10,
            'settings' => ['columns' => ['title' => 'EVENTO', 'municipality' => 'MUNICÍPIO', 'date' => 'DATA'], 'year' => 2027, 'force_category' => true], ...$attributes]);
    }

    /** @param list<string|array{0: string, 1: int}> $answers rows of each read, or [body, status] */
    private function answers(array $answers): void
    {
        $sequence = Http::sequence();
        foreach ($answers as $answer) {
            is_array($answer) ? $sequence->push(...[...$answer, ['Content-Type' => 'text/csv']]) : $sequence->push(self::HEADER.$answer, 200, ['Content-Type' => 'text/csv', 'ETag' => '"v1"']);
        }
        Http::fake([self::URL => $sequence]);
    }

    private function read(EventSource $source, bool $dryRun = false): EventImport
    {
        RateLimiter::clear('agenda-host:agenda.exemplo.gov.br');

        return app(ImportEventSource::class)->run($source->refresh(), 'cli', $dryRun);
    }

    public function test_a_dry_run_and_an_import_decide_the_same_for_every_row(): void
    {
        $rows = "Rodeio A,Vacaria,10/01\nRodeio B,Vacaria,28/02 a 02/03\nRodeio A,Vacaria,10/01\nRodeio C,Vacaria,TRANSFERIDO\nRodeio D,Vacaria,31/02\n";
        $this->answers([$rows, $rows, $rows]);
        $source = $this->source();
        $before = $source->refresh()->getAttributes();

        $dry = $this->read($source, dryRun: true);
        $this->assertSame($before, $source->refresh()->getAttributes(), 'a dry run does not touch the source');
        $this->assertSame([0, 0], [RegionalEvent::query()->count(), RegionalEventChange::query()->count()]);

        $real = $this->read($source);
        $this->assertSame($dry->payload_sha256, $real->payload_sha256);
        $this->assertSame($dry->decisions, $real->decisions);
        $this->assertSame(['create', 'create', 'skip', 'skip', 'skip'], array_column($real->decisions ?? [], 'action'));
        $this->assertStringContainsString('igual à linha 3', (string) $real->decisions[2]['reason']);
        $this->assertSame('2027-03-02', RegionalEvent::query()->where('name', 'Rodeio B')->firstOrFail()->ends_on?->toDateString());

        $second = $this->read($source);
        $this->assertSame([0, 2, 3], [$second->created, $second->unchanged, $second->invalid]);
        $this->assertSame(2, RegionalEvent::query()->count());
    }

    public function test_a_saved_read_can_be_replayed_with_a_frozen_clock(): void
    {
        $this->answers(["Rodeio A,Vacaria,10/01\n"]);
        $source = $this->source();
        $read = $this->read($source, dryRun: true);
        $this->travelTo(now()->addMonths(3));

        $this->artisan('agenda:reprocessar', ['fonte' => $source->slug, '--leitura' => (string) $read->id, '--data' => '2026-12-16T17:25'])->assertSuccessful();
        $replay = EventImport::query()->latest('id')->firstOrFail();
        $this->assertSame([$read->payload_sha256, 1, true], [$replay->payload_sha256, $replay->created, $replay->dry_run]);
        $this->assertSame(0, RegionalEvent::query()->count());

        $this->travelTo(now()->addMonths(3));
        $this->artisan('agenda:limpar-leituras')->assertSuccessful();
        Storage::disk('local')->assertMissing((string) $read->payload_path);
        $this->assertNull($read->refresh()->payload_path);
    }

    public function test_an_event_absent_from_two_complete_reads_alerts_once_and_is_resolved_when_it_returns(): void
    {
        $all = "Rodeio A,Vacaria,10/01\nRodeio B,Vacaria,20/01\n";
        $without = "Rodeio A,Vacaria,10/01\n";
        $this->answers([$all, $without, $without, ['falha', 503], $without, $without, $all]);
        $source = $this->source();
        $this->read($source);
        $event = RegionalEvent::query()->where('name', 'Rodeio B')->firstOrFail();
        $event->forceFill(['status' => 'published'])->save();

        $this->read($source);
        $this->read($source, dryRun: true);
        try {
            $this->read($source);
        } catch (\Throwable) {
            // a 503 is retried later
        }
        $this->assertSame([1, 0], [$event->refresh()->absent_reads, RegionalEventChange::query()->where('kind', 'missing')->count()], 'dry runs and failures do not count');

        $this->read($source);
        $this->read($source);
        $this->assertSame(1, RegionalEventChange::query()->where('kind', 'missing')->count(), 'one alert only');
        $this->assertSame(['published', 'scheduled'], [$event->refresh()->status, $event->event_status], 'never cancelled or unpublished');
        $editor = User::factory()->create();
        $editor->forceFill(['role' => UserRole::Editor, 'email_verified_at' => now()])->save();
        $this->actingAs($editor)->get('/admin/regional-events?fila=alteracoes')->assertInertia(fn ($page) => $page->where('changes.total', 1)->where('changes.data.0.kind', 'missing'));

        $this->read($source);
        $this->assertSame(0, $event->refresh()->absent_reads);
        $this->assertNotNull(RegionalEventChange::query()->where('kind', 'missing')->firstOrFail()->resolved_at);
        $this->assertSame(1, RegionalEventChange::query()->where('kind', 'reappeared')->count(), 'history kept');
        $this->actingAs($editor)->get('/admin/regional-events?fila=alteracoes')->assertInertia(fn ($page) => $page->where('changes.total', 0));
    }

    public function test_unchanged_answers_count_but_filters_small_reads_and_new_seasons_do_not(): void
    {
        $rows = fn (int $count): string => implode('', array_map(fn (int $n) => 'Rodeio '.chr(64 + $n).",Vacaria,{$n}/02\n", range(1, $count)));
        $this->answers([$rows(6), $rows(6), $rows(2), $rows(2), $rows(5), ['', 304], $rows(5)]);
        $source = $this->source();
        $this->read($source);
        // The editor filters out a word: the row is still in the source, so its event is not absent.
        $source->refresh()->forceFill(['settings' => [...$source->settings ?? [], 'exclude' => ['rodeio f']]])->save();
        $this->read($source);
        $this->assertSame(0, (int) RegionalEvent::query()->max('absent_reads'));

        $small = $this->read($source);
        $this->assertFalse($small->complete);
        $this->assertStringContainsString('revise a fonte', (string) collect($small->issues)->pluck('problem')->last());
        $this->assertSame(0, (int) RegionalEvent::query()->max('absent_reads'));
        $this->assertFalse($source->completeness());
        // The smaller size repeated is taken as the calendar now.
        $this->assertTrue($this->read($source)->complete);
        $this->assertSame(4, RegionalEvent::query()->where('absent_reads', 1)->count());
        $this->read($source);
        $this->assertSame(1, RegionalEvent::query()->where('absent_reads', 2)->count());

        $this->read($source);
        $this->assertSame(3, RegionalEvent::query()->where('name', 'Rodeio F')->value('absent_reads'), 'nothing changed (304) repeats the last read');
        $source->refresh()->forceFill(['settings' => [...$source->settings ?? [], 'year' => 2028]])->save();
        $this->read($source);
        $this->assertSame(3, RegionalEvent::query()->where('name', 'Rodeio F')->value('absent_reads'), 'another season says nothing about this one');
    }

    public function test_yearly_sources_warn_thirty_days_before_the_end(): void
    {
        $source = $this->source(['coverage_ends_on' => '2027-01-16']);
        $this->travelTo(now('America/Sao_Paulo')->setDate(2026, 12, 16)->setTime(23, 30));
        $this->assertSame('ok', $source->coverageState());
        $this->travelTo(now('America/Sao_Paulo')->setDate(2026, 12, 17)->setTime(0, 30));
        $this->assertSame('ending', $source->coverageState());
        $this->travelTo(now('America/Sao_Paulo')->setDate(2027, 1, 16)->setTime(23, 0));
        $this->assertSame('ending', $source->coverageState());
        $this->travelTo(now('America/Sao_Paulo')->setDate(2027, 1, 17)->setTime(1, 0));
        $this->assertSame('expired', $source->coverageState());
        $this->assertSame([['source' => 'Calendário de teste', 'kind' => 'expired', 'date' => '2027-01-16']], EventSource::alerts());
    }

    public function test_only_seminars_with_a_recognized_theme_enter_and_the_others_wait_for_a_person(): void
    {
        $rows = "SEMINÁRIO DE CULTURA CAMPEIRA,Vacaria,10/01\n5º Seminário Estadual de Prendas Mirins e Piás,Vacaria,11/01\nSeminário Estadual de Pendas,Vacaria,12/01\nSeminário de Cultura da Soja,Vacaria,13/01\n"
            ."Inscrições para o Seminário de Cultura Campeira,Vacaria,14/01\nReunião do Seminário Tradicionalista,Vacaria,15/01\nSeminário Cultural,Vacaria,TRANSFERIDO\nRodeio A,Vacaria,16/01\n";
        $this->answers([$rows, $rows, $rows]);
        $source = $this->source(['settings' => ['columns' => ['title' => 'EVENTO', 'municipality' => 'MUNICÍPIO', 'date' => 'DATA'], 'year' => 2027, 'exclude' => ['inscricoes', 'reuniao'], 'only_with' => ['seminário' => ['cultural', 'tradicionalista', 'campeira', 'prendas']]]]);

        $dry = $this->read($source, dryRun: true);
        $this->assertSame(['create', 'create', 'skip', 'skip', 'skip', 'create'], array_column($dry->decisions ?? [], 'action'));
        $this->assertSame([2, 2, 6], [$dry->stats['held'] ?? null, $dry->stats['excluded_by_words'] ?? null, $dry->stats['items'] ?? null]);
        foreach ([2, 3] as $held) {
            $this->assertStringContainsString('Para análise', (string) $dry->decisions[$held]['reason']);
        }
        $this->assertStringContainsString('Para análise', (string) json_encode($dry->issues, JSON_UNESCAPED_UNICODE), 'the editor sees them in the simulation');

        $real = $this->read($source);
        $this->assertSame($dry->decisions, $real->decisions);
        $this->assertSame(3, RegionalEvent::query()->where('status', 'review')->count());
        $this->assertSame([0, 3], [$this->read($source)->created, RegionalEvent::query()->count()]);
    }

    public function test_a_past_seminar_stays_out_and_the_verified_source_uses_the_narrow_rule(): void
    {
        $this->artisan('agenda:fontes')->assertSuccessful();
        $source = EventSource::query()->where('slug', 'mtg-calendario-geral-2026')->firstOrFail();
        $this->assertFalse($source->active);
        $this->assertNotContains('seminario', $source->settings['exclude']);
        $csv = "DATA,DIA,HORÁRIO,EVENTO,LOCAL\n21-mar.,SÁB,,25º SEMINÁRIO DE CULTURA CAMPEIRA,VACARIA\n20-dez.,DOM,,SEMINÁRIO TRADICIONALISTA FICTÍCIO,VACARIA\n";
        file_put_contents($path = tempnam(sys_get_temp_dir(), 'agenda'), $csv);
        $this->artisan('agenda:reprocessar', ['fonte' => $source->slug, '--arquivo' => $path, '--data' => '2026-12-16T17:25'])->assertSuccessful();
        unlink($path);
        $decisions = EventImport::query()->latest('id')->firstOrFail()->decisions ?? [];
        $this->assertSame([['skip', 'Evento já encerrado.'], ['create', null]], array_map(fn (array $item) => [$item['action'], $item['reason']], $decisions));
    }

    public function test_the_migration_of_the_seminars_keeps_what_an_administrator_changed(): void
    {
        $this->artisan('agenda:fontes')->assertSuccessful();
        $old = ['year' => 2026, 'columns' => ['title' => 'EVENTO', 'date' => 'DATA'], 'exclude' => ['reuniao', 'palavra propria', 'seminario']];
        $row = fn () => EventSource::query()->where('slug', 'mtg-calendario-geral-2026')->firstOrFail();
        $row()->forceFill(['settings' => $old])->save();
        $migration = require database_path('migrations/2026_12_16_700002_restrict_agenda_seminars.php');

        $migration->up();
        $migration->up();
        $this->assertSame(['reuniao', 'palavra propria'], $row()->settings['exclude']);
        $this->assertContains('campeira', $row()->settings['only_with']['seminario']);
        $migration->down();
        $this->assertEquals($old, $row()->settings);
    }
}
