<?php

declare(strict_types=1);

namespace App\Support\Ads;

/**
 * Every place of the portal that may show an ad. Must match resources/js/lib/ads/placements.ts
 * (tests/js/ads.test.mjs compares both). None is inside a game, a calculator or a form.
 */
final class AdPlacements
{
    /** @var array<string, array{label: string, pages: string, position: string, example: string|null}> */
    public const ALL = [
        'home-inline' => ['label' => 'Início, entre seções', 'pages' => 'Página inicial', 'position' => 'Depois dos acessos, jogos e ferramentas, antes da cultura regional', 'example' => '/'],
        'home-sidebar' => ['label' => 'Início, lateral', 'pages' => 'Página inicial, só no computador', 'position' => 'Ao lado das histórias', 'example' => '/'],
        'games-directory' => ['label' => 'Catálogo de jogos', 'pages' => '/jogos', 'position' => 'Entre a grade de jogos e o Clube', 'example' => '/jogos'],
        'tools-directory' => ['label' => 'Catálogo de ferramentas', 'pages' => '/ferramentas', 'position' => 'Entre a segunda e a terceira categoria', 'example' => '/ferramentas'],
        'tool-after-content' => ['label' => 'Fim da ferramenta', 'pages' => 'Cada ferramenta e calculadora', 'position' => 'Depois do texto explicativo', 'example' => '/ferramentas/calculadora-de-porcentagem'],
        'article-inline' => ['label' => 'Artigo, entre parágrafos', 'pages' => 'Publicações com oito parágrafos ou mais', 'position' => 'No meio do texto', 'example' => null],
        'article-sidebar' => ['label' => 'Artigo, lateral', 'pages' => 'Publicações, só em telas largas', 'position' => 'Coluna ao lado do texto', 'example' => null],
        'article-after-content' => ['label' => 'Fim do artigo', 'pages' => 'Publicações com oito parágrafos ou mais', 'position' => 'Depois do texto e das fontes', 'example' => null],
        'agenda-inline' => ['label' => 'Agenda, entre eventos', 'pages' => '/agenda-regional, em meses com mais de seis eventos', 'position' => 'Depois do sexto evento', 'example' => '/agenda-regional'],
        'game-after-content' => ['label' => 'Fim do jogo', 'pages' => 'Cada jogo individual', 'position' => 'Depois das regras, longe da área de jogo', 'example' => '/jogos/jogo-da-velha'],
    ];

    /** @return list<string> */
    public static function ids(): array
    {
        return array_keys(self::ALL);
    }
}
