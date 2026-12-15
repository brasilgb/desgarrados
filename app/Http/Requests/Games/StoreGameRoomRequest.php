<?php

declare(strict_types=1);

namespace App\Http\Requests\Games;

use App\Models\GameRoom;
use App\Support\Games\GameCatalog;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGameRoomRequest extends FormRequest
{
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
            ...(is_string($game) && in_array($game, GameCatalog::slugs(), true) ? GameCatalog::configRules($game) : []),
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['game' => 'jogo', 'target' => 'tentos da partida', 'flor' => 'flor'];
    }
}
