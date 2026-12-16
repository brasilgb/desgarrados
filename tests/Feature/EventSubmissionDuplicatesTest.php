<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\EventSubmission;
use App\Models\RegionalEvent;
use App\Models\User;
use App\Services\Agenda\DuplicateFinder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** DESG-23.1: the same specific place on the same days is worth a look, even with another name. */
class EventSubmissionDuplicatesTest extends TestCase
{
    use RefreshDatabase;

    /** @param array<string, mixed> $attributes */
    private function event(array $attributes = []): RegionalEvent
    {
        return RegionalEvent::query()->forceCreate(['name' => 'Festa do Pinhão', 'slug' => (string) Str::uuid(), 'category' => 'Feiras e exposições', 'municipality' => 'Vacaria', 'municipality_code' => 4322509, 'state' => 'RS', 'venue' => 'Parque Nicanor Kramer da Luz', 'starts_on' => '2027-01-10', 'ends_on' => '2027-01-12', 'source_name' => 'Prefeitura', 'source_url' => 'https://exemplo.test', 'verified_at' => '2026-12-01', 'status' => 'published', ...$attributes]);
    }

    /**
     * @param  array<string, mixed>  $changes
     * @return array<string, mixed>
     */
    private function data(array $changes = []): array
    {
        return ['name' => 'Encontro de Gaiteiros', 'municipality_code' => 4322509, 'municipality' => 'Vacaria', 'state' => 'RS', 'category' => 'Festivais culturais', 'starts_on' => '2027-01-12', 'starts_at_time' => '20:00', 'ends_on' => null, 'venue' => 'Parque Nicanor Kramer da Luz', ...$changes];
    }

    /** @return list<list<string>> */
    private function reasons(array $data): array
    {
        return (new DuplicateFinder)->candidates($data)->pluck('reasons')->all();
    }

    /** @return array<string, array{0: array<string, mixed>, 1: list<list<string>>}> */
    public static function cases(): array
    {
        return [
            'another name, same place' => [[], [['venue']]],
            'accents, case and spaces' => [['venue' => '  PARQUE  NICÂNOR KRÂMER DA LUZ '], [['venue']]],
            'the municipality after the place' => [['venue' => 'Parque Nicanor Kramer da Luz, Vacaria - RS'], [['venue']]],
            'similar name, other place' => [['name' => '3ª Festa do Pinhão', 'venue' => 'CTG Porteira Fictícia'], [['name']]],
            'both' => [['name' => 'Festa do Pinhao'], [['name', 'venue']]],
            'other place and name' => [['venue' => 'CTG Porteira Fictícia'], []],
            'no place' => [['venue' => null], []],
            'another municipality' => [['municipality' => 'Pelotas', 'municipality_code' => 4314407], []],
            'the next edition' => [['starts_on' => '2028-01-10', 'ends_on' => '2028-01-12'], []],
            'the day after' => [['starts_on' => '2027-01-13'], []],
            'the last day' => [['starts_on' => '2027-01-12'], [['venue']]],
        ];
    }

    /**
     * @param  array<string, mixed>  $changes
     * @param  list<list<string>>  $expected
     */
    #[DataProvider('cases')]
    public function test_the_place_adds_candidates_without_changing_the_old_rule(array $changes, array $expected): void
    {
        $this->event();
        $this->assertSame($expected, $this->reasons($this->data($changes)));
    }

    public function test_generic_places_and_homonyms_say_nothing(): void
    {
        foreach (['Parque Municipal', 'Parque de Eventos de Vacaria', 'A definir', 'Centro', 'Salão Paroquial', 'Vacaria - RS', 'Pavilhão 2', '—'] as $venue) {
            $this->assertNull(DuplicateFinder::venueKey($venue, 'Vacaria'), $venue);
        }
        $this->assertSame('ctg 20 de setembro', DuplicateFinder::venueKey('CTG 20 de Setembro', 'Vacaria'));
        $this->assertNotSame(DuplicateFinder::venueKey('Pavilhão Serrano 1', 'Vacaria'), DuplicateFinder::venueKey('Pavilhão Serrano 2', 'Vacaria'));
        $this->event(['venue' => 'Parque Municipal']);
        $this->assertSame([], $this->reasons($this->data(['venue' => 'Parque Municipal'])));
        // Two towns with one name, in two states.
        $this->event(['municipality_code' => 4200000, 'state' => 'SC']);
        $this->assertSame([], $this->reasons($this->data()));
    }

    public function test_the_editor_sees_the_reasons_and_the_differences_and_decides(): void
    {
        $event = $this->event();
        $this->event(['name' => 'Evento rejeitado', 'status' => 'rejected']);
        $make = fn (array $changes = []) => EventSubmission::query()->create(['uuid' => (string) Str::uuid(), 'type' => 'event', 'state' => 'review', 'proposed' => $this->data(['address' => null, 'ends_at_time' => null, 'organizer' => null, 'description' => null, 'admission' => null, 'additional_url' => null, ...$changes]), 'confirmed_at' => now()]);
        $submission = $make();
        $same = $make(['name' => 'Baile de Encerramento']);
        $make(['name' => 'Outra cidade', 'municipality_code' => 4314407, 'municipality' => 'Pelotas']);
        $make(['name' => 'Outro ano', 'starts_on' => '2028-01-12']);
        $editor = User::factory()->create();
        $editor->forceFill(['role' => UserRole::Editor, 'email_verified_at' => now()])->save();

        $this->actingAs($editor->refresh())->get("/admin/agenda/envios/{$submission->id}")->assertInertia(fn ($page) => $page
            ->has('duplicates', 1)->where('duplicates.0.id', $event->id)->where('duplicates.0.reasons', ['Mesmo local'])
            ->where('duplicates.0.differences.name', ['Encontro de Gaiteiros', 'Festa do Pinhão'])->where('duplicates.0.differences.starts_on', ['2027-01-12', '2027-01-10'])->missing('duplicates.0.differences.venue')
            ->has('similarRequests', 1)->where('similarRequests.0.id', $same->id)->where('similarRequests.0.reasons', ['Mesmo local']));
        $this->assertSame(['review', 'review'], [$submission->refresh()->state, $same->refresh()->state], 'nothing is rejected by itself');
    }

    public function test_more_events_do_not_mean_more_queries(): void
    {
        $count = function (): int {
            DB::enableQueryLog();
            DB::flushQueryLog();
            (new DuplicateFinder)->candidates($this->data());

            return count(DB::getQueryLog());
        };
        $this->event();
        $one = $count();
        foreach (range(1, 30) as $number) {
            $this->event(['name' => 'Evento '.Str::random(12)]);
        }
        $this->assertSame([1, 1], [$one, $count()]);
        $this->assertCount(31, (new DuplicateFinder)->candidates($this->data()));
    }
}
