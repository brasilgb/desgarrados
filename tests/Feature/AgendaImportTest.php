<?php

namespace Tests\Feature;

use App\Actions\Agenda\ImportEventSource;
use App\Enums\UserRole;
use App\Jobs\ImportEventSourceJob;
use App\Models\EventImport;
use App\Models\EventSource;
use App\Models\RegionalEvent;
use App\Models\RegionalEventChange;
use App\Models\TerritorialUnit;
use App\Models\User;
use App\Services\Agenda\Adapters\CsvAdapter;
use App\Services\Agenda\Adapters\JsonLdAdapter;
use App\Services\Agenda\Adapters\RssAdapter;
use App\Services\Agenda\FetchFailed;
use App\Services\Agenda\SafeFetcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Tests\TestCase;

/** DESG-22: the import engine of the Agenda Regional, its safety and its review queues. */
class AgendaImportTest extends TestCase
{
    use RefreshDatabase;

    private const FEED = 'https://agenda.exemplo.gov.br/eventos.ics';

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->travelTo(now('America/Sao_Paulo')->setDate(2026, 12, 16)->setTime(10, 0));
        // No real network in tests: every name resolves to one public documentation-free address.
        $this->app->instance(SafeFetcher::class, new SafeFetcher(fn (string $host): array => ['93.184.216.34']));
        foreach ([[4314902, 'Porto Alegre'], [4322509, 'Vacaria'], [4305108, 'Caxias do Sul']] as [$code, $name]) {
            TerritorialUnit::query()->forceCreate(['ibge_code' => $code, 'unit_type' => 'municipality', 'name' => $name, 'state_code' => 'RS']);
        }
    }

    private function source(array $attributes = []): EventSource
    {
        return EventSource::query()->forceCreate(['name' => 'Prefeitura de Teste', 'slug' => 'prefeitura-'.Str::random(6), 'adapter' => 'ics', 'url' => self::FEED, 'state' => 'RS', 'active' => true, 'official' => true, 'frequency_minutes' => 1440, 'timeout_seconds' => 10, ...$attributes]);
    }

    private function ics(string ...$events): string
    {
        return "BEGIN:VCALENDAR\r\nVERSION:2.0\r\n".implode('', $events)."END:VCALENDAR\r\n";
    }

    private function vevent(string $uid, string $summary, string $start, string $extra = ''): string
    {
        $location = str_contains($extra, 'LOCATION:') ? '' : "LOCATION:Parque da Harmonia\\, Porto Alegre - RS\r\n";

        return "BEGIN:VEVENT\r\nUID:{$uid}\r\nSUMMARY:{$summary}\r\nDTSTART;VALUE=DATE:{$start}\r\n{$location}{$extra}END:VEVENT\r\n";
    }

    private function import(EventSource $source, bool $dryRun = false): EventImport
    {
        RateLimiter::clear('agenda-host:'.parse_url($source->url, PHP_URL_HOST));

        return app(ImportEventSource::class)->run($source->refresh(), 'cli', $dryRun);
    }

    private function user(UserRole $role): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => $role, 'email_verified_at' => now()])->save();

        return $user->refresh();
    }

    public function test_an_import_brings_events_for_review_and_a_second_one_changes_nothing(): void
    {
        Http::fake([self::FEED => Http::response($this->ics(
            $this->vevent('a1', 'Rodeio Crioulo da Harmonia', '20270110', "DTEND;VALUE=DATE:20270113\r\nURL:https://agenda.exemplo.gov.br/rodeio\r\n"),
            "BEGIN:VEVENT\r\nUID:a2\r\nSUMMARY:Festival nativista\r\nDTSTART:20270201T023000Z\r\nDTEND:20270201T050000Z\r\nLOCATION:Vacaria\r\nEND:VEVENT\r\n",
        ), 200, ['Content-Type' => 'text/calendar; charset=utf-8'])]);
        $source = $this->source();

        $first = $this->import($source);
        $this->assertSame(['success', 2, 2, 0], [$first->status, $first->found, $first->created, $first->invalid]);
        $rodeio = RegionalEvent::query()->where('external_id', 'a1')->firstOrFail();
        $this->assertSame(['review', 4314902, 'Porto Alegre', '2027-01-10', '2027-01-12', 'Rodeios crioulos', 'https://agenda.exemplo.gov.br/rodeio'], [$rodeio->status, $rodeio->municipality_code, $rodeio->municipality, $rodeio->starts_on->toDateString(), $rodeio->ends_on?->toDateString(), $rodeio->category, $rodeio->additional_url]);
        // 02:30 UTC on the 1st is 23:30 of January 31st in São Paulo: the day turns with the time zone.
        $festival = RegionalEvent::query()->where('external_id', 'a2')->firstOrFail();
        $this->assertSame(['2027-01-31', '23:30', 4322509], [$festival->starts_on->toDateString(), substr((string) $festival->starts_at_time, 0, 5), $festival->municipality_code]);
        $this->get('/agenda-regional')->assertInertia(fn ($page) => $page->has('events.data', 0));

        $second = $this->import($source);
        $this->assertSame([0, 0, 2], [$second->created, $second->updated, $second->unchanged]);
        $this->assertSame(2, RegionalEvent::query()->count());
    }

    public function test_date_changes_cancellations_and_manual_corrections(): void
    {
        $source = $this->source();
        Http::fake([self::FEED => Http::sequence()
            ->push($this->ics($this->vevent('b1', 'Feira da Uva', '20270215'), $this->vevent('b2', 'Cavalgada da Serra', '20270220')), 200, ['Content-Type' => 'text/calendar'])
            ->push($this->ics($this->vevent('b1', 'Feira da Uva', '20270222'), $this->vevent('b2', 'Cavalgada da Serra', '20270220', "STATUS:CANCELLED\r\n")), 200, ['Content-Type' => 'text/calendar'])
            ->push($this->ics($this->vevent('b1', 'FEIRA DA UVA 2027', '20270222'), $this->vevent('b2', 'Cavalgada da Serra', '20270220', "STATUS:CANCELLED\r\n")), 200, ['Content-Type' => 'text/calendar'])]);
        $this->import($source);
        $editor = $this->user(UserRole::Editor);
        $feira = RegionalEvent::query()->where('external_id', 'b1')->firstOrFail();
        // A person corrects the name: the importer must keep it.
        $this->actingAs($editor)->put("/admin/regional-events/{$feira->id}", [...$feira->only(['description', 'category', 'municipality', 'state', 'venue', 'address', 'organizer', 'source_name', 'source_url', 'additional_url', 'event_status', 'admission']),
            'name' => 'Festa Nacional da Uva (conferido)', 'starts_on' => '2027-02-15', 'verified_at' => now()->toDateString(), 'status' => 'review', 'is_featured' => false])->assertSessionHasNoErrors();
        $this->assertSame(['name'], $feira->refresh()->locked_fields);

        $run = $this->import($source);
        $this->assertSame([1, 1], [$run->rescheduled, $run->cancelled]);
        $feira->refresh();
        $this->assertSame(['2027-02-22', 'rescheduled', 'Festa Nacional da Uva (conferido)'], [$feira->starts_on->toDateString(), $feira->event_status, $feira->name]);
        $this->assertSame('cancelled', RegionalEvent::query()->where('external_id', 'b2')->value('event_status'));

        $this->import($source);
        $this->assertSame('Festa Nacional da Uva (conferido)', $feira->refresh()->name, 'manual correction kept');
        $held = RegionalEventChange::query()->where('regional_event_id', $feira->id)->latest('id')->firstOrFail();
        $this->assertFalse($held->applied);
        $this->assertSame(['Feira da Uva', 'FEIRA DA UVA 2027'], $held->changes['name']);

        $this->actingAs($editor)->get('/admin/regional-events?fila=alteracoes')->assertOk()->assertInertia(fn ($page) => $page->where('changes.total', 3));
        $this->actingAs($editor)->post("/admin/regional-events/alteracoes/{$held->id}/conferida")->assertSessionHasNoErrors();
        $this->assertNotNull($held->refresh()->reviewed_at);
    }

    public function test_a_failing_source_keeps_the_events_and_waits_longer(): void
    {
        $source = $this->source();
        Http::fake([self::FEED => Http::sequence()
            ->push($this->ics($this->vevent('c1', 'Rodeio de Vacaria', '20270301')), 200, ['Content-Type' => 'text/calendar'])
            ->push('falha', 503)->push('não existe', 404)->push('<html>não é calendário</html>', 200, ['Content-Type' => 'text/html'])]);
        $this->import($source);

        try {
            $this->import($source);
            $this->fail('A 503 is transient and must be retried later.');
        } catch (FetchFailed $failure) {
            $this->assertTrue($failure->transient);
        }
        $after404 = $this->import($source);
        $this->assertSame('failed', $after404->status);
        $wrong = $this->import($source);
        $this->assertSame('failed', $wrong->status);
        $this->assertStringContainsString('Tipo de conteúdo inesperado', (string) $wrong->error);

        $source->refresh();
        $this->assertSame(3, $source->consecutive_failures);
        $this->assertTrue($source->next_run_at->gte(now()->addMinutes(1440 * 4 - 1)), 'third failure in a row waits four times the frequency');
        $this->assertSame(1, RegionalEvent::query()->count(), 'nothing was deleted');
    }

    public function test_a_dry_run_writes_no_event_and_keeps_its_record(): void
    {
        Http::fake([self::FEED => Http::response($this->ics($this->vevent('d1', 'Festa do Pinhão', '20270605')), 200, ['Content-Type' => 'text/calendar'])]);
        $run = $this->import($this->source(), dryRun: true);

        $this->assertSame([true, 'success', 1, 1], [$run->dry_run, $run->status, $run->found, $run->created]);
        $this->assertSame(0, RegionalEvent::query()->count());
        $this->assertSame(0, RegionalEventChange::query()->count());
    }

    public function test_only_one_run_per_source_at_a_time_and_a_pause_per_domain(): void
    {
        Http::fake([self::FEED => Http::response($this->ics(), 200, ['Content-Type' => 'text/calendar'])]);
        $source = $this->source();
        $lock = Cache::lock('agenda-source:'.$source->id, 60);
        $lock->get();
        $this->assertSame('skipped', $this->import($source)->status);
        $lock->release();

        $this->assertSame('success', $this->import($source)->status);
        // Right after, the same domain is not asked again.
        $this->expectException(FetchFailed::class);
        app(ImportEventSource::class)->run($source->refresh(), 'cli');
    }

    public function test_internal_addresses_are_refused_in_every_form(): void
    {
        $fetcher = new SafeFetcher(fn (string $host): array => match ($host) {
            'interno.exemplo' => ['10.0.0.5'], 'misto.exemplo' => ['93.184.216.34', '192.168.0.10'], 'v6.exemplo' => ['fd00::1'], default => ['93.184.216.34'],
        });
        foreach (['http://127.0.0.1/', 'http://10.1.2.3/', 'http://169.254.169.254/latest/meta-data', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://0.0.0.0/', 'http://100.64.0.1/',
            'https://interno.exemplo/', 'https://misto.exemplo/', 'https://v6.exemplo/', 'https://agenda.exemplo:8080/', 'https://user:senha@agenda.exemplo/', 'ftp://agenda.exemplo/', 'file:///etc/passwd', 'gopher://agenda.exemplo/'] as $url) {
            try {
                $fetcher->check($url);
                $this->fail("Accepted {$url}");
            } catch (FetchFailed $failure) {
                $this->assertFalse($failure->transient, $url);
            }
        }
        $this->assertSame(['agenda.exemplo', 443, '93.184.216.34'], $fetcher->check('https://agenda.exemplo/feed.ics'));

        // A redirect to an internal address is refused like the address itself.
        Http::fake(['https://agenda.exemplo/*' => Http::response('', 302, ['Location' => 'http://169.254.169.254/latest/meta-data'])]);
        $this->expectException(FetchFailed::class);
        $fetcher->fetch('https://agenda.exemplo/feed.ics');
    }

    public function test_findings_of_the_security_review_stay_fixed(): void
    {
        // A1: "host." is pinned and requested as "host", so the checked address is the one reached.
        Http::fake(['https://agenda.exemplo/*' => Http::response($this->ics(), 200, ['Content-Type' => 'text/calendar'])]);
        (new SafeFetcher(fn (): array => ['93.184.216.34']))->fetch('https://agenda.exemplo./feed.ics');
        Http::assertSent(fn ($request) => str_starts_with($request->url(), 'https://agenda.exemplo/feed.ics'));
        // B5: reserved ranges that are not "private" for PHP.
        foreach (['::7f00:1', '2002:7f00:1::', '2001::1', '100::1', 'fec0::1', 'ff02::1', '224.0.0.1', '192.0.2.10', '198.51.100.1', '203.0.113.9'] as $ip) {
            $this->assertFalse(SafeFetcher::isPublic($ip), $ip);
        }
        $this->assertTrue(SafeFetcher::isPublic('2804:14c::1'));
        // I1: a feed in UTF-16 is refused before any XML parsing.
        try {
            (new RssAdapter)->parse(mb_convert_encoding('<?xml version="1.0" encoding="UTF-16"?><rss/>', 'UTF-16'), 'https://x.exemplo');
            $this->fail('UTF-16 accepted');
        } catch (FetchFailed) {
        }
    }

    public function test_a_published_event_is_not_changed_by_the_source_without_review(): void
    {
        $source = $this->source();
        Http::fake([self::FEED => Http::sequence()
            ->push($this->ics($this->vevent('p1', 'Festa do Chimarrão', '20270410', "URL:https://agenda.exemplo.gov.br/festa\r\n")), 200, ['Content-Type' => 'text/calendar'])
            ->push($this->ics($this->vevent('p1', 'Festa do Chimarrão', '20270417', "URL:https://phishing.exemplo/festa\r\n")), 200, ['Content-Type' => 'text/calendar'])]);
        $this->import($source);
        $event = RegionalEvent::query()->firstOrFail();
        $event->forceFill(['status' => 'published'])->save();

        $run = $this->import($source);
        $this->assertSame(1, $run->rescheduled);
        $event->refresh();
        $this->assertSame(['2027-04-10', 'https://agenda.exemplo.gov.br/festa', 'scheduled'], [$event->starts_on->toDateString(), $event->additional_url, $event->event_status], 'nothing applied by itself');
        $change = RegionalEventChange::query()->where('kind', 'rescheduled')->firstOrFail();
        $this->assertFalse($change->applied);

        $this->actingAs($this->user(UserRole::Editor))->post("/admin/regional-events/alteracoes/{$change->id}/conferida", ['apply' => '1'])->assertSessionHasNoErrors();
        $this->assertSame(['2027-04-17', 'rescheduled'], [$event->refresh()->starts_on->toDateString(), $event->event_status]);
        $this->assertTrue($change->refresh()->applied);
    }

    public function test_one_bad_item_does_not_stop_the_others_and_deleted_imports_stay_out(): void
    {
        $source = $this->source();
        Http::fake([self::FEED => Http::response($this->ics(
            "BEGIN:VEVENT\r\nUID:".str_repeat('u', 300)."\r\nSUMMARY:".str_repeat('Nome muito longo ', 40)."\r\nDTSTART;VALUE=DATE:20270501\r\nLOCATION:Vacaria\r\nURL:javascript:x\rATTACH:https://mal.exemplo/x\r\nEND:VEVENT\r\n",
            $this->vevent('q2', 'Rodeio bom', '20270502'),
        ), 200, ['Content-Type' => 'text/calendar'])]);
        $run = $this->import($source);
        $this->assertSame(2, $run->created);
        $odd = RegionalEvent::query()->where('name', 'like', 'Nome muito%')->firstOrFail();
        $this->assertSame($source->url, $odd->source_url, 'an address that is not http(s) never becomes the link of the source');
        $odd->forceFill(['status' => 'published'])->save();
        $this->assertStringNotContainsString("\rATTACH", (string) $this->get("/agenda-regional/{$odd->slug}/calendario.ics")->getContent());

        $good = RegionalEvent::query()->where('external_id', 'q2')->firstOrFail();
        $this->actingAs($this->user(UserRole::Editor))->delete("/admin/regional-events/{$good->id}");
        $this->assertSame('rejected', $good->refresh()->status, 'an imported event is rejected, not deleted');
        $this->import($source);
        $this->assertSame(1, RegionalEvent::query()->where('external_id', 'q2')->count());
    }

    public function test_an_oversized_answer_is_refused(): void
    {
        config(['agenda.max_bytes' => 1000]);
        Http::fake([self::FEED => Http::response(str_repeat('A', 5000), 200, ['Content-Type' => 'text/calendar'])]);
        $run = $this->import($this->source());

        $this->assertSame('failed', $run->status);
        $this->assertStringContainsString('grande demais', (string) $run->error);
    }

    public function test_the_same_event_from_another_source_waits_for_a_decision(): void
    {
        $other = 'https://outra.exemplo/agenda.ics';
        Http::fake([
            self::FEED => Http::response($this->ics($this->vevent('e1', 'Rodeio Crioulo Internacional de Vacaria', '20270320', "DTEND;VALUE=DATE:20270323\r\nLOCATION:Parque de Rodeios\\, Vacaria\r\n")), 200, ['Content-Type' => 'text/calendar']),
            $other => Http::response($this->ics($this->vevent('x9', '35º Rodeio Crioulo Internacional Vacaria', '20270321', "LOCATION:Vacaria - RS\r\n")), 200, ['Content-Type' => 'text/calendar']),
        ]);
        $this->import($this->source());
        $run = $this->import($this->source(['name' => 'Outra fonte', 'url' => $other]));

        $this->assertSame(1, $run->duplicates);
        $copy = RegionalEvent::query()->where('external_id', 'x9')->firstOrFail();
        $this->assertSame(['suspected', 'review'], [$copy->duplicate_status, $copy->status]);
        $this->assertNotNull($copy->duplicate_of_id);
        $editor = $this->user(UserRole::Editor);
        $this->actingAs($editor)->post("/admin/regional-events/{$copy->id}/aprovar")->assertSessionHasErrors('event');
        $this->actingAs($editor)->post("/admin/regional-events/{$copy->id}/duplicidade", ['decision' => 'same'])->assertSessionHasNoErrors();
        $this->assertSame(['confirmed', 'rejected'], [$copy->refresh()->duplicate_status, $copy->status]);
        $this->assertSame(2, RegionalEvent::query()->count(), 'nothing is merged or deleted');
    }

    public function test_untrusted_content_is_reduced_to_plain_facts(): void
    {
        Http::fake([self::FEED => Http::response($this->ics($this->vevent('f1', '<b>Baile</b> de <script>alert(1)</script>Fandango', '20270410', 'DESCRIPTION:'.str_repeat('Texto longo ', 80)."<img src=x onerror=alert(1)>\r\nURL:javascript:alert(document.cookie)\r\n")), 200, ['Content-Type' => 'text/calendar'])]);
        $this->import($this->source());
        $event = RegionalEvent::query()->firstOrFail();

        $this->assertStringNotContainsString('<', $event->name.$event->description);
        $this->assertLessThanOrEqual(400, mb_strlen((string) $event->description));
        $this->assertNull($event->additional_url, 'only http(s) links are kept');
        $this->assertSame('Bailes e fandangos', $event->category);
    }

    public function test_the_adapters_read_their_formats_and_refuse_dangerous_ones(): void
    {
        $html = '<html><head><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"MusicEvent","name":"Festival Nativista","startDate":"2027-05-01T20:00:00-03:00","eventStatus":"https://schema.org/EventCancelled","isAccessibleForFree":true,"location":{"@type":"Place","name":"Ginásio","address":{"addressLocality":"Caxias do Sul","addressRegion":"RS"}},"url":"/festival"}]}</script></head></html>';
        $event = (new JsonLdAdapter)->parse($html, 'https://cultura.exemplo')[0];
        $this->assertSame(['Festival Nativista', '2027-05-01', '20:00', 'cancelled', 'free', 'Caxias do Sul', 'https://cultura.exemplo/festival'], [$event->title, $event->startDate?->toDateString(), $event->startTime, $event->status, $event->admission, $event->municipality, $event->url]);

        $rss = '<?xml version="1.0"?><rss version="2.0" xmlns:ev="http://purl.org/rss/1.0/modules/event/"><channel><item><title>Com data</title><ev:startdate>2027-06-10</ev:startdate><link>https://x.exemplo/1</link></item><item><title>Notícia sem data do evento</title><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>';
        $items = (new RssAdapter)->parse($rss, 'https://x.exemplo');
        $this->assertSame(['2027-06-10', null], [$items[0]->startDate?->toDateString(), $items[1]->startDate], 'the publication date is never taken as the event date');

        $this->expectException(FetchFailed::class);
        (new RssAdapter)->parse('<?xml version="1.0"?><!DOCTYPE r [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss><channel><item><title>&x;</title></item></channel></rss>', 'https://x.exemplo');
    }

    public function test_the_mtg_spreadsheet_format(): void
    {
        $csv = "Calendário de Rodeios 2026,,,\nEVENTO,MUNICÍPIO,RT,DATA DO EVENTO\nCTG Querência,Vacaria,1ª RT,06 A 08 FEVEREIRO\nCTG Galpão,Porto Alegre,2ª RT,31 de janeiro e 01 de fevereiro\nReunião do conselho,Porto Alegre,,10/02\nCTG Sem Data,Vacaria,1ª RT,a definir\n";
        $events = (new CsvAdapter(['columns' => ['title' => 'EVENTO', 'municipality' => 'MUNICÍPIO', 'date' => 'DATA DO EVENTO', 'region' => 'RT'], 'year' => 2027, 'exclude' => ['reuniao']]))->parse($csv, 'https://docs.exemplo');

        $this->assertCount(3, $events);
        $this->assertSame(['2027-02-06', '2027-02-08', 'Vacaria'], [$events[0]->startDate?->toDateString(), $events[0]->endDate?->toDateString(), $events[0]->municipality]);
        $this->assertSame(['2027-01-31', '2027-02-01'], [$events[1]->startDate?->toDateString(), $events[1]->endDate?->toDateString()]);
        $this->assertNull($events[2]->startDate, 'unclear dates are never guessed');
        $this->assertSame([null, null], CsvAdapter::dates('30 de janero a 01 de fevereiro', 2027));
        foreach (['19 a 22/mar' => ['2027-03-19', '2027-03-22'], '23/fev a 01/mar' => ['2027-02-23', '2027-03-01'], '16,17 e 18/abr' => ['2027-04-16', '2027-04-18'], '17 e 18 /out' => ['2027-10-17', '2027-10-18'], '7-fev.' => ['2027-02-07', null], 'TRANSFERIDO' => [null, null]] as $text => $expected) {
            $this->assertSame($expected, array_map(fn ($date) => $date?->toDateString(), CsvAdapter::dates($text, 2027)), $text);
        }
    }

    public function test_sources_are_for_administrators_and_events_for_the_editorial_team(): void
    {
        $editor = $this->user(UserRole::Editor);
        $admin = $this->user(UserRole::Admin);
        $source = $this->source(['active' => false]);
        foreach (['get:/admin/agenda/fontes', 'get:/admin/agenda/importacoes', "post:/admin/agenda/fontes/{$source->id}/ativar", "post:/admin/agenda/fontes/{$source->id}/simular"] as $request) {
            [$method, $url] = explode(':', $request, 2);
            $this->actingAs($editor)->{$method}($url)->assertForbidden();
        }
        $this->actingAs($admin)->get('/admin/agenda/fontes')->assertOk()->assertInertia(fn ($page) => $page->has('sources', 1));
        $data = ['name' => 'Interna', 'adapter' => 'ics', 'url' => 'http://127.0.0.1/feed.ics', 'state' => 'RS', 'official' => false, 'auto_publish' => false, 'frequency_minutes' => 1440, 'timeout_seconds' => 20];
        $this->actingAs($admin)->post('/admin/agenda/fontes', $data)->assertSessionHasErrors('url');
        $this->actingAs($admin)->post('/admin/agenda/fontes', [...$data, 'url' => self::FEED, 'auto_publish' => true])->assertSessionHasErrors('auto_publish');
        $this->actingAs($admin)->post('/admin/agenda/fontes', [...$data, 'url' => self::FEED])->assertSessionHasNoErrors();
        $this->assertFalse(EventSource::query()->where('name', 'Interna')->firstOrFail()->active, 'new sources start inactive');

        // No municipality in the feed: the event cannot be published until a person fills it.
        Http::fake([self::FEED => Http::response($this->ics("BEGIN:VEVENT\r\nUID:g1\r\nSUMMARY:Encontro de CTGs\r\nDTSTART;VALUE=DATE:20270505\r\nLOCATION:Salão paroquial\r\nEND:VEVENT\r\n"), 200, ['Content-Type' => 'text/calendar'])]);
        $this->import($source);
        $event = RegionalEvent::query()->firstOrFail();
        $this->actingAs($editor)->post("/admin/regional-events/{$event->id}/aprovar")->assertSessionHasErrors('event');
        $this->actingAs($editor)->put("/admin/regional-events/{$event->id}", [...$event->only(['name', 'description', 'category', 'venue', 'address', 'organizer', 'source_name', 'source_url', 'additional_url', 'event_status', 'admission']),
            'municipality' => 'Caxias do Sul', 'state' => 'RS', 'starts_on' => '2027-05-05', 'verified_at' => now()->toDateString(), 'status' => 'review', 'is_featured' => false])->assertSessionHasNoErrors();
        $this->actingAs($editor)->post("/admin/regional-events/{$event->id}/aprovar")->assertSessionHasNoErrors();
        $this->assertSame(['published', 4305108], [$event->refresh()->status, $event->municipality_code]);
    }

    public function test_nothing_is_published_automatically_unless_everything_allows_it(): void
    {
        Http::fake([self::FEED => Http::response($this->ics($this->vevent('h1', 'Rodeio de Porto Alegre', '20270707')), 200, ['Content-Type' => 'text/calendar'])]);
        $this->import($this->source(['auto_publish' => true]));
        $this->assertSame('review', RegionalEvent::query()->value('status'), 'the server switch is off by default');

        config(['agenda.auto_publish_enabled' => true]);
        RegionalEvent::query()->delete();
        $this->import($this->source(['auto_publish' => true, 'name' => 'Oficial']));
        $this->assertSame('published', RegionalEvent::query()->value('status'));
    }

    public function test_the_scheduler_queues_only_active_sources_that_are_due(): void
    {
        Queue::fake();
        $due = $this->source(['next_run_at' => now()->subMinute()]);
        $this->source(['next_run_at' => now()->addHour()]);
        $this->source(['active' => false, 'next_run_at' => null]);
        $this->artisan('agenda:importar --devidas')->assertSuccessful();

        Queue::assertPushed(ImportEventSourceJob::class, 1);
        Queue::assertPushed(ImportEventSourceJob::class, fn (ImportEventSourceJob $job) => $job->sourceId === $due->id);
    }

    public function test_the_public_agenda_its_filters_the_calendar_file_and_the_sitemap(): void
    {
        $base = ['category' => 'Rodeios crioulos', 'state' => 'RS', 'source_name' => 'MTG', 'source_url' => 'https://www.mtg.org.br/', 'verified_at' => '2026-12-10', 'status' => 'published'];
        RegionalEvent::query()->forceCreate([...$base, 'name' => 'Rodeio, de Vacaria; edição especial', 'slug' => 'rodeio-vacaria', 'municipality' => 'Vacaria', 'municipality_code' => 4322509, 'starts_on' => '2026-12-19', 'starts_at_time' => '20:00', 'ends_on' => '2026-12-20']);
        RegionalEvent::query()->forceCreate([...$base, 'name' => 'Baile cancelado', 'slug' => 'baile-cancelado', 'municipality' => 'Porto Alegre', 'municipality_code' => 4314902, 'starts_on' => '2027-01-15', 'event_status' => 'cancelled']);
        RegionalEvent::query()->forceCreate([...$base, 'name' => 'Ontem', 'slug' => 'ontem', 'municipality' => 'Porto Alegre', 'municipality_code' => 4314902, 'starts_on' => '2026-12-15']);
        RegionalEvent::query()->forceCreate([...$base, 'name' => 'Em revisão', 'slug' => 'em-revisao', 'municipality' => 'Porto Alegre', 'municipality_code' => 4314902, 'starts_on' => '2026-12-20', 'status' => 'review']);

        $this->get('/agenda-regional')->assertOk()->assertInertia(fn ($page) => $page->has('events.data', 2)->where('events.data.0.slug', 'rodeio-vacaria')->has('municipalities', 2));
        $this->get('/agenda-regional?periodo=fim-de-semana')->assertInertia(fn ($page) => $page->has('events.data', 1)->where('range', ['from' => '2026-12-19', 'to' => '2026-12-20']));
        $this->get('/agenda-regional?municipio=4314902')->assertInertia(fn ($page) => $page->has('events.data', 1)->where('place.name', 'Porto Alegre'));
        $this->get('/agenda-regional?municipality_code=4322509&month=2026-12')->assertOk()->assertInertia(fn ($page) => $page->has('events.data', 1)->where('filters.periodo', 'mes'));
        $this->get('/agenda-regional/em-revisao')->assertNotFound();

        $ics = $this->get('/agenda-regional/rodeio-vacaria/calendario.ics')->assertOk()->assertHeader('Content-Type', 'text/calendar; charset=utf-8')->getContent();
        $this->assertStringContainsString("SUMMARY:Rodeio\\, de Vacaria\\; edição especial\r\n", (string) $ics);
        $this->assertStringContainsString('DTSTART;TZID=America/Sao_Paulo:20261219T200000', (string) $ics);
        $this->assertStringContainsString('STATUS:CANCELLED', (string) $this->get('/agenda-regional/baile-cancelado/calendario.ics')->getContent());

        $sitemap = (string) $this->get('/sitemap.xml')->getContent();
        $this->assertStringContainsString('/agenda-regional/rodeio-vacaria</loc>', $sitemap);
        $this->assertStringNotContainsString('em-revisao', $sitemap);
        $this->get('/')->assertInertia(fn ($page) => $page->has('upcomingEvents', 2)->where('navigation.areas.agenda', true));
    }
}
