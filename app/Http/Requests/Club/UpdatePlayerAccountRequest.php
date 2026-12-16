<?php

declare(strict_types=1);

namespace App\Http\Requests\Club;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Personal data of the player: name and e-mail, never shown publicly. */
class UpdatePlayerAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isPlayer() ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique(User::class)->ignore($this->user()?->id)],
            // Changing the e-mail of the account asks for the current password: a stolen session alone cannot take the account.
            'current_password' => [Rule::requiredIf(fn () => mb_strtolower(trim((string) $this->input('email'))) !== mb_strtolower((string) $this->user()?->email)), 'nullable', 'string', 'current_password'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['name' => 'nome', 'email' => 'e-mail', 'current_password' => 'senha atual'];
    }
}
