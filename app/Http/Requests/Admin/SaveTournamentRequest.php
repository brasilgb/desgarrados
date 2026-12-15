<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\Tournament;
use App\Support\Games\GameCatalog;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Date;
use Illuminate\Validation\Rule;

class SaveTournamentRequest extends FormRequest
{
    private const TIMEZONE = 'America/Sao_Paulo';

    public function authorize(): bool
    {
        return $this->user()?->can('manage', Tournament::class) ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $game = $this->input('game');
        $known = is_string($game) && in_array($game, GameCatalog::slugs(), true);

        return [
            'name' => ['required', 'string', 'max:80'],
            'edition' => ['nullable', 'string', 'max:40'],
            'description' => ['nullable', 'string', 'max:3000'],
            'game' => ['required', 'string', Rule::in(GameCatalog::slugs())],
            'format' => ['required', 'string', Rule::in($known ? GameCatalog::formats($game) : [])],
            ...($known ? GameCatalog::configRules($game) : []),
            'best_of' => ['required', 'integer', Rule::in([1, 3])],
            'capacity' => ['required', 'integer', 'min:2', 'max:'.config('games.tournaments.max_capacity')],
            'registration_opens_at' => ['required', 'date_format:Y-m-d\TH:i'],
            'registration_closes_at' => ['required', 'date_format:Y-m-d\TH:i', 'after:registration_opens_at'],
            'starts_at' => ['required', 'date_format:Y-m-d\TH:i', 'after_or_equal:registration_closes_at'],
            'round_minutes' => ['required', 'integer', 'between:5,20160'],
            'tolerance_minutes' => ['required', 'integer', 'between:2,120'],
            'interval_minutes' => ['required', 'integer', 'between:0,1440'],
            'extra_rules' => ['nullable', 'string', 'max:5000'],
        ];
    }

    /** @return array<string, mixed> The times of the form are the ones of Brasília. */
    public function tournament(): array
    {
        $data = $this->validated();
        $game = (string) $data['game'];
        foreach (['registration_opens_at', 'registration_closes_at', 'starts_at'] as $moment) {
            $data[$moment] = Date::createFromFormat('Y-m-d\TH:i', $data[$moment], self::TIMEZONE)->startOfMinute()->utc();
        }
        foreach (['best_of', 'capacity', 'round_minutes', 'tolerance_minutes', 'interval_minutes'] as $number) {
            $data[$number] = (int) $data[$number];
        }

        return Arr::except($data, array_keys(GameCatalog::configRules($game))) + ['config' => GameCatalog::config($game, $data)];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'name' => 'nome', 'edition' => 'edição', 'description' => 'descrição', 'game' => 'jogo', 'format' => 'modalidade', 'target' => 'tentos', 'flor' => 'flor', 'best_of' => 'partidas por confronto', 'capacity' => 'vagas',
            'registration_opens_at' => 'abertura das inscrições', 'registration_closes_at' => 'fim das inscrições', 'starts_at' => 'início', 'round_minutes' => 'tempo entre rodadas', 'tolerance_minutes' => 'tolerância', 'interval_minutes' => 'intervalo mínimo', 'extra_rules' => 'disposições próprias',
        ];
    }
}
