<?php

namespace App\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case Editor = 'editor';
    case User = 'user';
    /** Public account of the games club: never reaches the admin panel. */
    case Player = 'player';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Administrador',
            self::Editor => 'Editor',
            self::User => 'Usuário',
            self::Player => 'Jogador',
        };
    }

    /**
     * Roles the "Usuários e permissões" screen may assign. Players have their own section.
     *
     * @return list<self>
     */
    public static function staffAssignable(): array
    {
        return [self::Admin, self::Editor, self::User];
    }
}
