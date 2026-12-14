<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Public addresses of the free tools and games. Must match resources/js/lib/features/catalog.ts
 * (tests/js/features-catalog.test.mjs compares both). Reused Central Campeira tools are not listed:
 * they keep their own /nossa-terra/ferramentas address.
 */
final class FreeFeatures
{
    public const TOOLS = [
        'calculadora-de-porcentagem', 'calculadora-de-desconto', 'calculadora-de-juros', 'calculadora-de-idade',
        'diferenca-entre-datas', 'calculadora-de-horas-trabalhadas', 'calculadora-de-imc', 'conversor-de-temperatura',
        'conversor-de-comprimento', 'gerador-de-senhas', 'contador-de-palavras',
    ];

    public const GAMES = [
        'truco-gaucho', 'jogo-da-memoria', 'jogo-da-velha', 'desafios-matematicos', 'jogo-da-forca', 'caca-palavras',
        'quiz-cultura-gaucha', 'quiz-conhecimentos-gerais',
    ];

    /** @return list<string> */
    public static function paths(): array
    {
        return [
            '/ferramentas',
            ...array_map(fn (string $slug): string => "/ferramentas/{$slug}", self::TOOLS),
            '/jogos',
            ...array_map(fn (string $slug): string => "/jogos/{$slug}", self::GAMES),
        ];
    }
}
