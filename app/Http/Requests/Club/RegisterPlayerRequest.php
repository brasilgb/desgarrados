<?php

declare(strict_types=1);

namespace App\Http\Requests\Club;

use App\Concerns\PasswordValidationRules;
use App\Rules\PlayerNickname;
use Illuminate\Foundation\Http\FormRequest;

/** Public sign-up. The e-mail is deliberately not checked for uniqueness here (see RegisterPlayer). */
class RegisterPlayerRequest extends FormRequest
{
    use PasswordValidationRules;

    public function authorize(): bool
    {
        return $this->user() === null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'nickname' => ['required', 'string', new PlayerNickname],
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => $this->passwordRules(),
            'terms' => ['accepted'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['terms.accepted' => 'Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.'];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['name' => 'nome', 'nickname' => 'apelido', 'email' => 'e-mail', 'password' => 'senha'];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'name' => is_string($this->input('name')) ? trim($this->input('name')) : $this->input('name'),
            'nickname' => is_string($this->input('nickname')) ? trim($this->input('nickname')) : $this->input('nickname'),
        ]);
    }
}
