<?php

declare(strict_types=1);

namespace App\Enums;

/** Why a match ended. Mirrors `EndReason` in packages/games-core/transports/protocol.ts. */
enum GameEndReason: string
{
    case Completed = 'completed';
    case Forfeit = 'forfeit';
    case Inactivity = 'inactivity';
    case Disconnected = 'disconnected';
    case BothAbsent = 'both_absent';
    case Cancelled = 'cancelled';
    case Expired = 'expired';
    case Admin = 'admin';
    case AccountRemoved = 'account_removed';
    case Infrastructure = 'infrastructure';

    public function status(): GameMatchStatus
    {
        return match ($this) {
            self::Completed => GameMatchStatus::Finished,
            self::Forfeit, self::Inactivity, self::Disconnected, self::BothAbsent, self::AccountRemoved => GameMatchStatus::Abandoned,
            self::Cancelled, self::Expired, self::Admin, self::Infrastructure => GameMatchStatus::Cancelled,
        };
    }

    public function hasWinner(): bool
    {
        return in_array($this, [self::Completed, self::Forfeit, self::Inactivity, self::Disconnected, self::AccountRemoved], true);
    }

    public function label(): string
    {
        return match ($this) {
            self::Completed => 'Jogada até o fim',
            self::Forfeit => 'Desistência',
            self::Inactivity => 'Tempo esgotado várias vezes',
            self::Disconnected => 'Não voltou a tempo (W.O.)',
            self::BothAbsent => 'Os dois saíram',
            self::Cancelled => 'Cancelada antes de começar',
            self::Expired => 'Convite expirado',
            self::Admin => 'Encerrada pela administração',
            self::AccountRemoved => 'Conta suspensa ou excluída',
            self::Infrastructure => 'Falha do serviço',
        };
    }
}
