<?php

namespace Tests\Feature;

use App\Models\RegionalEvent;
use App\Support\Games\Multiplayer;
use App\Support\Games\RankingSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class HomeRedesignTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_truco_highlight_follows_the_switches_of_the_panel(): void
    {
        foreach (['/', '/jogos'] as $path) {
            $this->get($path)->assertOk()->assertInertia(fn (Assert $page) => $page->where('truco', ['onlineTables' => false, 'hall' => false, 'ranking' => false, 'tournaments' => false]));
        }
        app(Multiplayer::class)->setEnabled(true);
        app(Multiplayer::class)->setLobbyEnabled(true);
        app(RankingSettings::class)->setEnabled(true);
        foreach (['/', '/jogos'] as $path) {
            $this->get($path)->assertInertia(fn (Assert $page) => $page->where('truco', ['onlineTables' => true, 'hall' => true, 'ranking' => true, 'tournaments' => false]));
        }
    }

    public function test_the_home_shows_at_most_three_published_events_that_did_not_end(): void
    {
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('upcomingEvents', []));
        $this->event('Encerrado', -5, -2);
        $this->event('Rascunho', 1, null, 'draft');
        foreach (['Quarto' => 9, 'Terceiro' => 5, 'Segundo' => 0] as $name => $day) {
            $this->event($name, $day);
        }
        $this->event('Em andamento', -3, 2);
        $this->get('/')->assertInertia(fn (Assert $page) => $page->has('upcomingEvents', 3)
            ->where('upcomingEvents.0.name', 'Em andamento')->where('upcomingEvents.1.name', 'Segundo')->where('upcomingEvents.2.name', 'Terceiro')
            ->where('upcomingEvents.1.starts_on', now()->toDateString())->missing('upcomingEvents.0.description'));
    }

    private function event(string $name, int $start, ?int $end = null, string $status = 'published'): void
    {
        RegionalEvent::query()->create([
            'name' => $name, 'slug' => str($name)->slug()->toString(), 'category' => 'Festa', 'municipality' => 'Vacaria', 'state' => 'RS',
            'starts_on' => now()->addDays($start)->toDateString(), 'ends_on' => $end === null ? null : now()->addDays($end)->toDateString(),
            'source_name' => 'Prefeitura', 'source_url' => 'https://example.com', 'verified_at' => now()->toDateString(), 'status' => $status,
        ]);
    }
}
