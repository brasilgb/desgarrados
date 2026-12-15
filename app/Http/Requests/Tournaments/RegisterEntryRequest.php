<?php

declare(strict_types=1);

namespace App\Http\Requests\Tournaments;

use App\Concerns\RequiresAdult;
use App\Models\Tournament;
use Illuminate\Foundation\Http\FormRequest;

/** Registration of a person or a pair, and the answer to an invitation: both accept the rules being shown. */
class RegisterEntryRequest extends FormRequest
{
    use RequiresAdult;

    public function authorize(): bool
    {
        return $this->user()?->can('register', Tournament::class) ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $tournament = $this->route('tournament');

        return [
            'rules_accepted' => ['accepted'],
            'rules_version' => ['required', 'integer', 'min:1'],
            ...($tournament instanceof Tournament && $tournament->teamSize() > 1 ? ['partner' => ['required', 'string', 'max:40']] : []),
            ...$this->adultRules($this->user()?->playerProfile),
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['rules_accepted.accepted' => 'Leia e aceite o regulamento para continuar.', 'partner.required' => 'Informe o apelido do parceiro.'] + $this->adultMessages();
    }
}
