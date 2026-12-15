<?php

declare(strict_types=1);

namespace App\Enums;

enum GameMatchStatus: string
{
    case Waiting = 'waiting';
    case Playing = 'playing';
    /** Played to the end. */
    case Finished = 'finished';
    /** One side left: the other wins, unless both were gone. */
    case Abandoned = 'abandoned';
    /** Ended without a result. */
    case Cancelled = 'cancelled';

    public function isActive(): bool
    {
        return $this === self::Waiting || $this === self::Playing;
    }

    public function label(): string
    {
        return match ($this) {
            self::Waiting => 'Aguardando',
            self::Playing => 'Em andamento',
            self::Finished => 'Concluída',
            self::Abandoned => 'Abandonada',
            self::Cancelled => 'Cancelada',
        };
    }
}
