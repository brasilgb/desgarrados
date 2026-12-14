<?php

declare(strict_types=1);

namespace App\Http\Requests\Club;

use App\Concerns\PasswordValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class UpdatePlayerPasswordRequest extends FormRequest
{
    use PasswordValidationRules;

    protected $errorBag = 'password';

    public function authorize(): bool
    {
        return $this->user()?->isPlayer() ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['current_password' => $this->currentPasswordRules(), 'password' => $this->passwordRules()];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['current_password' => 'senha atual', 'password' => 'nova senha'];
    }
}
