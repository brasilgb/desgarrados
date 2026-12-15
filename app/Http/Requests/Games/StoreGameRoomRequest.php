<?php

declare(strict_types=1);

namespace App\Http\Requests\Games;

use App\Concerns\RequiresAdult;
use App\Enums\GameRoomVisibility;
use App\Models\GameRoom;
use App\Support\Games\GameCatalog;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGameRoomRequest extends FormRequest
{
    use RequiresAdult;

    public function authorize(): bool
    {
        return $this->user()?->can('create', GameRoom::class) ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $game = $this->input('game');

        return [
            'game' => ['required', 'string', Rule::in(GameCatalog::slugs())],
            'format' => ['sometimes', 'string', Rule::in(is_string($game) && in_array($game, GameCatalog::slugs(), true) ? GameCatalog::formats($game) : [])],
            'partner' => ['sometimes', 'boolean'],
            'visibility' => ['sometimes', Rule::enum(GameRoomVisibility::class)->except(GameRoomVisibility::Tournament)],
            ...$this->adultRules($this->user()?->playerProfile),
            ...(is_string($game) && in_array($game, GameCatalog::slugs(), true) ? GameCatalog::configRules($game) : []),
        ];
    }

    public function visibility(): GameRoomVisibility
    {
        return GameRoomVisibility::from($this->validated('visibility') ?? GameRoomVisibility::Private->value);
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return $this->adultMessages();
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['game' => 'jogo', 'format' => 'modalidade', 'target' => 'tentos da partida', 'flor' => 'flor'];
    }
}
