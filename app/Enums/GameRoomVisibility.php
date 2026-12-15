<?php

declare(strict_types=1);

namespace App\Enums;

enum GameRoomVisibility: string
{
    /** Only who has the invite. Never listed anywhere. */
    case Private = 'private';
    /** Listed in the hall; any player account may sit. */
    case Public = 'public';

    /** Opened by a championship for the people of one pairing. Never listed, and nobody else can sit. */
    case Tournament = 'tournament';

    public function label(): string
    {
        return match ($this) {
            self::Private => 'Privada',
            self::Public => 'Pública',
            self::Tournament => 'Campeonato',
        };
    }
}
