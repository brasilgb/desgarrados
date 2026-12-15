<?php

declare(strict_types=1);

namespace App\Enums;

/** What the administration may want to look at. None of these punishes anyone. */
enum TournamentIncidentKind: string
{
    case Walkover = 'walkover';
    case DoubleWalkover = 'double_walkover';
    case Abandonment = 'abandonment';
    case NoWinner = 'no_winner';
    case RefusedActions = 'refused_actions';
    case ConflictingResult = 'conflicting_result';
    case ServiceFailure = 'service_failure';

    public function label(): string
    {
        return match ($this) {
            self::Walkover => 'W.O. por ausência',
            self::DoubleWalkover => 'W.O. duplo: ninguém avançou',
            self::Abandonment => 'Partida abandonada',
            self::NoWinner => 'Partida sem vencedor: será repetida',
            self::RefusedActions => 'Jogadas que a página do portal não envia',
            self::ConflictingResult => 'Segundo resultado diferente para a mesma partida',
            self::ServiceFailure => 'Prazo estendido por falha do serviço',
        };
    }
}
