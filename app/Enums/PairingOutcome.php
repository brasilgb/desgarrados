<?php

declare(strict_types=1);

namespace App\Enums;

/** How a pairing got its winner, or why it has none. */
enum PairingOutcome: string
{
    case Played = 'played';
    /** Drawn without an opponent in the first round. */
    case Bye = 'bye';
    case Walkover = 'walkover';
    /** Neither side was there: nobody advances. */
    case DoubleWalkover = 'double_walkover';
    /** Nobody came from the other side of the bracket. */
    case NoOpponent = 'no_opponent';
    case Corrected = 'corrected';

    public function label(): string
    {
        return match ($this) {
            self::Played => 'Decidido na mesa',
            self::Bye => 'Folga',
            self::Walkover => 'W.O.',
            self::DoubleWalkover => 'W.O. duplo',
            self::NoOpponent => 'Sem adversário',
            self::Corrected => 'Corrigido pela organização',
        };
    }
}
