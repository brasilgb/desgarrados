<?php

declare(strict_types=1);

namespace App\Http\Requests\Games;

use App\Enums\GameEndReason;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Batch sent by the game server; its signature was already checked by VerifyGameServer. */
class CommitMatchProgressRequest extends FormRequest
{
    public const MAX_ITEMS = 200;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'list', 'max:'.self::MAX_ITEMS],
            'items.*.match' => ['required', 'uuid'],
            'items.*.entry' => ['sometimes', 'array'],
            'items.*.entry.seq' => ['required_with:items.*.entry', 'integer', 'min:1'],
            'items.*.entry.seat' => ['required_with:items.*.entry', 'integer', 'between:0,5'],
            'items.*.entry.action_id' => ['required_with:items.*.entry', 'string', 'max:64'],
            'items.*.entry.automatic' => ['required_with:items.*.entry', 'boolean'],
            'items.*.entry.action' => ['required_with:items.*.entry', 'array'],
            'items.*.entry.events' => ['present_with:items.*.entry', 'array', 'list'],
            'items.*.finish' => ['sometimes', 'array'],
            'items.*.finish.reason' => ['required_with:items.*.finish', Rule::enum(GameEndReason::class)],
            'items.*.finish.winner' => ['present_with:items.*.finish', 'nullable', 'integer', 'between:0,1'],
            'items.*.finish.left' => ['sometimes', 'nullable', 'integer', 'between:0,5'],
            // By seat: actions that no page of the portal sends, refused during the match.
            'items.*.finish.refused' => ['sometimes', 'array', 'list', 'max:6'],
            'items.*.finish.refused.*' => ['integer', 'min:0'],
            'items.*.finish.score' => ['present_with:items.*.finish', 'nullable', 'array', 'list'],
            'items.*.finish.score.*' => ['integer'],
        ];
    }
}
