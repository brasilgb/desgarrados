<?php

namespace App\Http\Requests\Settings;

use App\Concerns\ProfileValidationRules;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProfileUpdateRequest extends FormRequest
{
    use ProfileValidationRules;

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            ...$this->profileRules($this->user()->id),
            // Changing the e-mail of the account asks for the current password: a stolen session alone cannot take the account.
            'current_password' => [Rule::requiredIf(fn () => mb_strtolower(trim((string) $this->input('email'))) !== mb_strtolower((string) $this->user()?->email)), 'nullable', 'string', 'current_password'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['current_password' => 'senha atual'];
    }
}
