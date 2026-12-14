<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\PlayerProfile;
use Illuminate\Foundation\Http\FormRequest;

class ChangePlayerStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        $player = $this->route('player');

        return $player instanceof PlayerProfile && ($this->user()?->can('moderate', $player) ?? false);
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['reason' => ['nullable', 'string', 'max:500']];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['reason' => 'motivo'];
    }
}
