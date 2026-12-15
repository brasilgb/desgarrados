<?php

declare(strict_types=1);

namespace App\Enums;

enum GameRoomVisibility: string
{
    /** Only who has the invite. Never listed anywhere. */
    case Private = 'private';
    /** Listed in the hall; any player account may sit. */
    case Public = 'public';

    public function label(): string
    {
        return $this === self::Public ? 'Pública' : 'Privada';
    }
}
