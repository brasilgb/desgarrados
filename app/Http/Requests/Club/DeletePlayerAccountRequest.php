<?php

declare(strict_types=1);

namespace App\Http\Requests\Club;

use App\Concerns\PasswordValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class DeletePlayerAccountRequest extends FormRequest
{
    use PasswordValidationRules;

    protected $errorBag = 'deletion';

    public function authorize(): bool
    {
        return $this->user()?->isPlayer() ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['password' => $this->currentPasswordRules()];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['password' => 'senha'];
    }
}
