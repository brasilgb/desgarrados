<?php

namespace App\Support;

use App\Http\Controllers\RegionalHubController;
use App\Models\ProductionGuide;
use App\Models\Publication;
use App\Support\Recipes\Flavors;

/**
 * "Veja também": up to three links from a text, a recipe or an event to another area of the portal (DESG-24).
 * The editorial choices are the list below, by subject; docs/seo.md explains how to change them. Only
 * addresses open to the public now are shown, and no page exists because of this list.
 */
final class ContextualLinks
{
    private const LIMIT = 3;

    /**
     * Titles of what has no row in the database. Tools may get another title in the panel.
     *
     * @var array<string, string>
     */
    private const TITLES = [
        '/jogos/quiz-cultura-gaucha' => 'Quiz de cultura gaúcha', '/jogos/truco-gaucho' => 'Jogar Truco Gaúcho', '/jogos/caca-palavras' => 'Caça-palavras',
        '/agenda-regional' => 'Agenda Regional', '/calendario-rural' => 'Calendário rural', Flavors::PATH => 'Sabores da Terra',
        'tool:arroba' => 'Calculadora de arrobas', 'tool:stocking' => 'Lotação por área', 'tool:weight' => 'Conversor de peso', 'tool:volume' => 'Conversor de volume',
        'tool:travel' => 'Custo da viagem', 'tool:fuel' => 'Custo de combustível', 'tool:moving' => 'Estimativa de mudança', 'tool:wool' => 'Produção de lã',
    ];

    /**
     * Subject => places, the closest first. "texto:" is a publication and "guia:" a production guide, by slug.
     *
     * @var array<string, list<string>>
     */
    private const BY_SUBJECT = [
        // Sabores da Terra
        'churrasco-e-carnes' => ['texto:o-churrasco-como-encontro', 'tool:weight', 'guia:bovinos-de-corte-no-pampa'],
        'cozinha-campeira' => ['texto:a-mesa-do-galpao-e-a-comida-de-tropa', 'tool:weight', 'guia:arroz-irrigado-no-rio-grande-do-sul'],
        'comida-de-panela' => ['texto:o-almoco-de-domingo-em-familia', 'tool:weight', 'guia:milho-no-rio-grande-do-sul'],
        'paes-cucas-e-massas' => ['texto:o-cafe-colonial-e-a-mesa-farta', 'tool:weight', 'guia:trigo-no-rio-grande-do-sul'],
        'doces-e-sobremesas' => ['texto:receitas-de-familia-o-caderno-da-avo', 'tool:weight', 'tool:volume'],
        'conservas-e-acompanhamentos' => ['texto:o-almoco-de-domingo-em-familia', 'tool:weight', 'tool:volume'],
        'bebidas-tradicionais' => ['tool:volume', 'guia:uva-e-vinho-na-serra-gaucha'],
        'chimarrao-e-cafe' => ['texto:chimarrao-a-roda-de-mate', 'guia:erva-mate-no-rio-grande-do-sul', '/jogos/truco-gaucho'],
        'costumes-a-mesa' => [Flavors::PATH, 'texto:chimarrao-a-roda-de-mate', '/jogos/truco-gaucho'],
        'culinaria' => [Flavors::PATH, 'guia:bovinos-de-corte-no-pampa', 'tool:weight'],
        // Cultura
        'vida-campeira' => ['guia:bovinos-de-corte-no-pampa', 'tool:arroba', '/calendario-rural'],
        'producao-rural' => ['/calendario-rural', 'tool:arroba', 'tool:stocking'],
        'causos-de-galpao' => ['/jogos/truco-gaucho', 'texto:chimarrao-a-roda-de-mate'],
        'humor-campeiro' => ['/jogos/truco-gaucho', '/jogos/quiz-cultura-gaucha'],
        'costumes-gauchos' => ['texto:chimarrao-a-roda-de-mate', 'guia:erva-mate-no-rio-grande-do-sul', '/jogos/quiz-cultura-gaucha'],
        'tradicionalismo' => ['/agenda-regional', '/jogos/quiz-cultura-gaucha', Flavors::PATH],
        'festas-populares' => ['/agenda-regional', 'guia:uva-e-vinho-na-serra-gaucha', 'tool:travel'],
        'imigracao' => ['guia:uva-e-vinho-na-serra-gaucha', 'texto:talian-a-lingua-das-colonias-italianas', Flavors::PATH],
        'memorias-e-pertencimento' => ['/contribua', 'tool:moving'],
        'lendas-e-folclore' => ['/jogos/quiz-cultura-gaucha'],
        'lendas-e-assombracoes' => ['/jogos/quiz-cultura-gaucha'],
        'ritmos-e-dancas' => ['/agenda-regional', '/jogos/quiz-cultura-gaucha'],
        // Agenda: where the event is, how to get there and what surrounds it.
        'evento' => ['tool:travel', 'tool:fuel', 'texto:pilcha-e-vestido-de-prenda'],
    ];

    /** @return list<array{href: string, title: string}> */
    public static function forPublication(Publication $publication): array
    {
        $category = $publication->category;

        return self::resolve([$category?->slug, ...$publication->categories->pluck('slug')->all(), $category?->parent?->slug], $publication->slug);
    }

    /** @return list<array{href: string, title: string}> */
    public static function forEvent(): array
    {
        return self::resolve(['evento']);
    }

    /**
     * @param  array<int, string|null>  $subjects
     * @return list<array{href: string, title: string}>
     */
    private static function resolve(array $subjects, ?string $current = null): array
    {
        $wanted = array_values(array_unique(array_merge(...array_map(fn (?string $subject) => self::BY_SUBJECT[$subject ?? ''] ?? [], $subjects))));
        if ($wanted === []) {
            return [];
        }
        $slugs = fn (string $kind): array => array_map(fn (string $item) => substr($item, strlen($kind)), array_values(array_filter($wanted, fn (string $item) => str_starts_with($item, $kind))));
        $texts = Publication::query()->publiclyVisible()->whereIn('slug', $slugs('texto:'))->where('type', '!=', Flavors::TYPE)->pluck('title', 'slug');
        $guides = ProductionGuide::query()->where('status', 'published')->whereIn('slug', $slugs('guia:'))->pluck('title', 'slug');
        $tools = RegionalHubController::publicTools();

        $links = [];
        foreach ($wanted as $item) {
            [$kind, $id] = array_pad(explode(':', $item, 2), 2, '');
            $link = match ($kind) {
                'texto' => $texts->has($id) && $id !== $current ? ["/publicacao/{$id}", $texts[$id]] : null,
                'guia' => $guides->has($id) ? ["/nossa-terra/producao/{$id}", $guides[$id]] : null,
                'tool' => in_array($id, $tools['enabled'], true) ? [RegionalHubController::toolPath($id), $tools['titles'][$id] ?? self::TITLES[$item] ?? $id] : null,
                '/contribua' => [$item, 'Conte a sua história'],
                '/agenda-regional' => PublicNavigation::agendaHasEvents() ? [$item, self::TITLES[$item] ?? $item] : null,
                Flavors::PATH => Flavors::hasContent() ? [$item, self::TITLES[$item] ?? $item] : null,
                default => [$item, self::TITLES[$item] ?? $item],
            };
            if ($link !== null) {
                $links[] = ['href' => $link[0], 'title' => (string) $link[1]];
            }
        }

        return array_slice($links, 0, self::LIMIT);
    }
}
