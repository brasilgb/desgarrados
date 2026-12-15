<?php

declare(strict_types=1);

namespace App\Http\Requests\Games;

use App\Concerns\RequiresAdult;
use App\Models\GameRoom;
use App\Support\Games\GameCatalog;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Sitting at a table of the hall: one chosen in the list, or the first with the preferences given. */
class JoinPublicTableRequest extends FormRequest
{
    use RequiresAdult;

    public function authorize(): bool
    {
        return $this->user()?->can('create', GameRoom::class) ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'game' => ['sometimes', 'string', Rule::in(GameCatalog::slugs())],
            'format' => ['nullable', 'string', Rule::in(GameCatalog::formats())],
            'target' => ['nullable', 'integer', Rule::in([12, 24])],
            'flor' => ['nullable', 'boolean'],
            ...$this->adultRules($this->user()?->playerProfile),
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return $this->adultMessages();
    }

    /** @return array<string, int|bool> Only what the person chose; the rest matches any table. */
    public function preferences(): array
    {
        $chosen = [];
        if ($this->validated('target') !== null) {
            $chosen['target'] = (int) $this->validated('target');
        }
        if ($this->validated('flor') !== null) {
            $chosen['flor'] = (bool) $this->validated('flor');
        }

        return $chosen;
    }
}
