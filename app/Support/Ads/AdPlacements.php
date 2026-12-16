<?php

declare(strict_types=1);

namespace App\Support\Ads;

/**
 * Every place of the portal that may show an ad. Must match resources/js/lib/ads/placements.ts
 * (tests/js/ads.test.mjs compares both). None is on a page of games
 * or inside a calculator or a form, by decision of the person responsible (2026-12-16).
 */
final class AdPlacements
{
    /** @var array<string, array{label: string, pages: string, position: string, example: string|null}> */
    public const ALL = [
        'home-inline' => ['label' => 'Início, entre seções', 'pages' => 'Página inicial', 'position' => 'Depois dos acessos, jogos e ferramentas, antes da cultura regional', 'example' => '/'],
        'tools-directory' => ['label' => 'Catálogo de ferramentas', 'pages' => '/ferramentas', 'position' => 'Entre a segunda e a terceira categoria', 'example' => '/ferramentas'],
        'tool-after-content' => ['label' => 'Fim da ferramenta', 'pages' => 'Cada ferramenta e calculadora', 'position' => 'Depois do texto explicativo', 'example' => '/ferramentas/calculadora-de-porcentagem'],
        'article-inline' => ['label' => 'Artigo, entre parágrafos', 'pages' => 'Publicações com oito parágrafos ou mais', 'position' => 'No meio do texto', 'example' => null],
        'article-sidebar' => ['label' => 'Artigo, lateral', 'pages' => 'Publicações, só em telas largas', 'position' => 'Coluna ao lado do texto', 'example' => null],
        'article-after-content' => ['label' => 'Fim do artigo', 'pages' => 'Publicações com oito parágrafos ou mais', 'position' => 'Depois do texto e das fontes', 'example' => null],
        'agenda-inline' => ['label' => 'Agenda, entre eventos', 'pages' => '/agenda-regional, em meses com mais de seis eventos', 'position' => 'Depois do sexto evento', 'example' => '/agenda-regional'],
        'event-after-content' => ['label' => 'Fim do evento', 'pages' => 'Página de cada evento da agenda', 'position' => 'Depois das informações e dos links oficiais', 'example' => null],
        'flavors-inline' => ['label' => 'Sabores da Terra, entre receitas', 'pages' => '/sabores-da-terra, em listas com mais de seis receitas', 'position' => 'Depois da sexta receita', 'example' => '/sabores-da-terra'],
        'recipe-after-content' => ['label' => 'Fim da receita', 'pages' => 'Cada receita, menos as que contêm álcool ou vieram da comunidade', 'position' => 'Depois do modo de preparo e das dicas, antes da história do prato', 'example' => null],
    ];

    /** @return list<string> */
    public static function ids(): array
    {
        return array_keys(self::ALL);
    }
}
