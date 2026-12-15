<?php

declare(strict_types=1);

namespace App\Enums;

enum PlayerReportReason: string
{
    case Offensive = 'offensive';
    case Impersonation = 'impersonation';
    case PersonalData = 'personal_data';
    case Advertising = 'advertising';

    public function label(): string
    {
        return match ($this) {
            self::Offensive => 'Ofensivo, sexual ou discriminatório',
            self::Impersonation => 'Finge ser outra pessoa',
            self::PersonalData => 'Mostra dado pessoal de alguém',
            self::Advertising => 'Propaganda ou golpe',
        };
    }

    /** @return list<array{value: string, label: string}> */
    public static function options(): array
    {
        return array_map(fn (self $reason): array => ['value' => $reason->value, 'label' => $reason->label()], self::cases());
    }
}
