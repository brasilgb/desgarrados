<?php

namespace App\Support\Recipes;

use Illuminate\Validation\Rule;

/** What a recipe must carry, the same for the panel and for the importer. */
final class RecipeRules
{
    /** @return array<string, list<mixed>> */
    public static function rules(string $prefix = 'recipe'): array
    {
        return [
            $prefix => ['required', 'array'],
            "{$prefix}.prep_minutes" => ['nullable', 'integer', 'min:0', 'max:2880'],
            "{$prefix}.cook_minutes" => ['nullable', 'integer', 'min:0', 'max:2880'],
            "{$prefix}.total_minutes" => ['nullable', 'integer', 'min:0', 'max:4320'],
            "{$prefix}.yield_quantity" => ['nullable', 'numeric', 'min:0.25', 'max:1000'],
            "{$prefix}.yield_unit" => ['nullable', 'string', 'max:40', "required_with:{$prefix}.yield_quantity"],
            "{$prefix}.difficulty" => ['nullable', Rule::in(array_keys(Flavors::DIFFICULTIES))],
            "{$prefix}.alcoholic" => ['nullable', 'boolean'],
            "{$prefix}.ingredients" => ['required', 'array', 'min:1', 'max:80'],
            "{$prefix}.ingredients.*.group" => ['nullable', 'string', 'max:80'],
            "{$prefix}.ingredients.*.quantity" => ['nullable', 'numeric', 'min:0', 'max:100000'],
            "{$prefix}.ingredients.*.unit" => ['nullable', 'string', 'max:30'],
            "{$prefix}.ingredients.*.name" => ['required', 'string', 'max:160'],
            "{$prefix}.ingredients.*.note" => ['nullable', 'string', 'max:160'],
            "{$prefix}.ingredients.*.scalable" => ['nullable', 'boolean'],
            "{$prefix}.steps" => ['required', 'array', 'min:1', 'max:60'],
            "{$prefix}.steps.*" => ['required', 'string', 'max:2000'],
            "{$prefix}.tips" => ['nullable', 'array', 'max:20'],
            "{$prefix}.tips.*" => ['nullable', 'string', 'max:1000'],
            "{$prefix}.variations" => ['nullable', 'array', 'max:20'],
            "{$prefix}.variations.*" => ['nullable', 'string', 'max:1000'],
        ];
    }
}
