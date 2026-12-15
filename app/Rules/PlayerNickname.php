<?php

declare(strict_types=1);

namespace App\Rules;

use App\Models\BlockedNickname;
use App\Models\PlayerProfile;
use App\Support\Nickname;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** Format, reserved words and uniqueness (by key, so "joao.silva" and "JoaoSilva" collide). */
final class PlayerNickname implements ValidationRule
{
    public function __construct(private readonly ?int $ignoreProfileId = null) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || mb_strlen($value) < Nickname::MIN || mb_strlen($value) > Nickname::MAX) {
            $fail('O apelido deve ter entre '.Nickname::MIN.' e '.Nickname::MAX.' caracteres.');

            return;
        }

        if (preg_match(Nickname::PATTERN, $value) !== 1) {
            $fail('Use só letras sem acento, números e os separadores ponto, hífen ou sublinhado, sem começar ou terminar com eles.');

            return;
        }

        if (Nickname::isReserved($value)) {
            $fail('Este apelido é reservado. Escolha outro.');

            return;
        }

        if (BlockedNickname::query()->where('nickname_key', Nickname::key($value))->exists()) {
            $fail('Este apelido não pode ser usado. Escolha outro.');

            return;
        }

        $taken = PlayerProfile::query()
            ->where('nickname_key', Nickname::key($value))
            ->when($this->ignoreProfileId, fn ($query, int $id) => $query->whereKeyNot($id))
            ->exists();

        if ($taken) {
            $fail('Este apelido já está em uso. Escolha outro.');
        }
    }
}
