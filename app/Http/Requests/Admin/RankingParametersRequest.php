<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\GameRoom;
use Illuminate\Foundation\Http\FormRequest;

class RankingParametersRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('configure', GameRoom::class) ?? false;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'initial_rating' => ['required', 'integer', 'between:100,5000'],
            'k_factor' => ['required', 'integer', 'between:1,100'],
            'min_matches' => ['required', 'integer', 'between:1,100'],
            'opponent_limit' => ['present', 'nullable', 'integer', 'between:1,100'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['initial_rating' => 'pontuação inicial', 'k_factor' => 'fator K', 'min_matches' => 'mínimo de partidas', 'opponent_limit' => 'limite contra o mesmo adversário'];
    }

    /** @return array{initial_rating: int, k_factor: int, min_matches: int, opponent_limit: int|null} */
    public function parameters(): array
    {
        $data = $this->validated();

        return [
            'initial_rating' => (int) $data['initial_rating'], 'k_factor' => (int) $data['k_factor'], 'min_matches' => (int) $data['min_matches'],
            'opponent_limit' => $data['opponent_limit'] === null ? null : (int) $data['opponent_limit'],
        ];
    }
}
