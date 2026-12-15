<?php

declare(strict_types=1);

namespace App\Enums;

enum TournamentEntryStatus: string
{
    /** A pair that still waits for the partner: it holds no place. */
    case Pending = 'pending';
    case Confirmed = 'confirmed';
    /** Gave up after the draw. */
    case Withdrawn = 'withdrawn';
    case Disqualified = 'disqualified';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Aguardando o parceiro',
            self::Confirmed => 'Confirmada',
            self::Withdrawn => 'Desistência',
            self::Disqualified => 'Desclassificação',
        };
    }
}
