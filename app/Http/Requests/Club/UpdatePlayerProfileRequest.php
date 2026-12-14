<?php

declare(strict_types=1);

namespace App\Http\Requests\Club;

use App\Models\PlayerProfile;
use App\Rules\PlayerNickname;
use App\Support\BrazilianStates;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePlayerProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        $profile = $this->user()?->playerProfile;

        return $profile instanceof PlayerProfile && $this->user()->can('update', $profile);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'nickname' => ['required', 'string', new PlayerNickname($this->user()?->playerProfile?->id)],
            'state_code' => ['nullable', 'string', Rule::in(array_keys(BrazilianStates::ALL))],
            'municipality_code' => [
                'nullable', 'integer',
                Rule::exists('territorial_units', 'ibge_code')->where('unit_type', 'municipality')->where('state_code', (string) $this->input('state_code')),
            ],
            'show_location' => ['required', 'boolean'],
            'is_public' => ['required', 'boolean'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'municipality_code.exists' => 'Escolha um município da UF selecionada.',
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['nickname' => 'apelido', 'state_code' => 'UF', 'municipality_code' => 'município'];
    }

    protected function prepareForValidation(): void
    {
        $state = $this->input('state_code');
        $this->merge([
            'nickname' => is_string($this->input('nickname')) ? trim($this->input('nickname')) : $this->input('nickname'),
            'state_code' => is_string($state) && $state !== '' ? strtoupper($state) : null,
            'municipality_code' => $this->filled('municipality_code') ? $this->input('municipality_code') : null,
        ]);
    }
}
