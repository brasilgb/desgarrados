<?php

declare(strict_types=1);

namespace App\Http\Requests\Games;

use App\Rules\PlayerNickname;
use App\Support\Games\GameParticipant;
use Illuminate\Foundation\Http\FormRequest;

/** Anyone with the invite may sit. Players use their own nickname; guests choose one nobody has registered. */
class JoinGameRoomRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return GameParticipant::fromRequest($this)->profile !== null ? [] : ['nickname' => ['required', 'string', new PlayerNickname]];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['nickname' => 'apelido'];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('nickname'))) {
            $this->merge(['nickname' => trim($this->input('nickname'))]);
        }
    }
}
