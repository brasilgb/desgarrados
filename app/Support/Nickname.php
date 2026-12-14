<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Support\Str;

/** Public nickname of a player: format, reserved words and the key used for uniqueness. */
final class Nickname
{
    public const MIN = 3;

    public const MAX = 20;

    /** Letters, digits and single separators (. _ -), starting and ending with a letter or digit. */
    public const PATTERN = '/^[A-Za-z0-9](?:[A-Za-z0-9]|[._-](?=[A-Za-z0-9]))*$/';

    /** Nicknames that could pass for the portal, its staff or the game itself (compared by key). */
    private const RESERVED = [
        'admin', 'administrador', 'administracao', 'adm', 'root', 'sistema', 'system', 'suporte', 'support',
        'moderador', 'moderadora', 'moderacao', 'mod', 'staff', 'equipe', 'redacao', 'editor', 'editora',
        'oficial', 'official', 'desgarrados', 'clube', 'clubedesgarrados', 'mtg', 'ctg', 'contato',
        'computador', 'bot', 'robo', 'cpu', 'convidado', 'guest', 'anonimo', 'jogador', 'player',
        'null', 'undefined', 'login', 'logout', 'cadastro', 'perfil', 'conta', 'jogos', 'truco', 'canastra',
    ];

    /** Fragments that may not appear anywhere in a nickname. */
    private const RESERVED_FRAGMENTS = ['desgarrados', 'admin', 'moderador', 'moderacao', 'suporte'];

    public static function key(string $nickname): string
    {
        return Str::lower((string) preg_replace('/[._-]/', '', Str::ascii($nickname)));
    }

    public static function isReserved(string $nickname): bool
    {
        $key = self::key($nickname);

        return in_array($key, self::RESERVED, true) || Str::contains($key, self::RESERVED_FRAGMENTS);
    }

    /** Two upper-case letters for the default avatar ("Gaucho.Velho" → "GV", "peao" → "PE"). */
    public static function initials(string $nickname): string
    {
        $parts = array_values(array_filter(preg_split('/[._-]+/', $nickname) ?: []));
        $initials = count($parts) > 1 ? mb_substr($parts[0], 0, 1).mb_substr($parts[1], 0, 1) : mb_substr($nickname, 0, 2);

        return mb_strtoupper($initials);
    }
}
