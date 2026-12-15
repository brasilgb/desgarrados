<?php

declare(strict_types=1);

namespace App\Enums;

/** Something in the classification for a person to look at. Never a verdict. */
enum RankingAlertKind: string
{
    case RepeatedOpponents = 'repeated_opponents';
    case OneSided = 'one_sided';
    case FrequentAbandons = 'frequent_abandons';
    case EarlyAbandon = 'early_abandon';
    case RefusedActions = 'refused_actions';
    case ConflictingResult = 'conflicting_result';

    public function label(): string
    {
        return match ($this) {
            self::RepeatedOpponents => 'Muitas partidas entre os mesmos adversários',
            self::OneSided => 'Vitórias sempre do mesmo lado',
            self::FrequentAbandons => 'Abandonos frequentes',
            self::EarlyAbandon => 'Abandono no começo da partida',
            self::RefusedActions => 'Jogadas irregulares recusadas',
            self::ConflictingResult => 'Resultado diferente do já registrado',
        };
    }
}
