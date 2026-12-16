<?php

namespace App\Actions\Recipes;

use App\Models\Publication;
use App\Models\Recipe;
use App\Support\Recipes\Flavors;
use Illuminate\Support\Facades\DB;

/** Writes the recipe part of a publication: details, then ingredients and steps in the order given. */
final class SaveRecipe
{
    /** @param  array<mixed>  $data  validated by RecipeRules */
    public function handle(Publication $publication, array $data): Recipe
    {
        return DB::transaction(function () use ($publication, $data): Recipe {
            $prep = $this->minutes($data['prep_minutes'] ?? null);
            $cook = $this->minutes($data['cook_minutes'] ?? null);
            // The total is what the editor wrote; without it, preparation plus cooking. Never invented.
            $total = $this->minutes($data['total_minutes'] ?? null) ?? ($prep !== null || $cook !== null ? (int) $prep + (int) $cook : null);

            $recipe = $publication->recipe()->updateOrCreate([], [
                'prep_minutes' => $prep, 'cook_minutes' => $cook, 'total_minutes' => $total,
                'yield_quantity' => filled($data['yield_quantity'] ?? null) ? (float) $data['yield_quantity'] : null,
                'yield_unit' => filled($data['yield_unit'] ?? null) ? trim((string) $data['yield_unit']) : null,
                'difficulty' => $data['difficulty'] ?? null,
                'alcoholic' => (bool) ($data['alcoholic'] ?? false),
                'tips' => $this->lines(is_array($data['tips'] ?? null) ? $data['tips'] : []),
                'variations' => $this->lines(is_array($data['variations'] ?? null) ? $data['variations'] : []),
            ]);

            /** @var list<array<string, mixed>> $ingredients */
            $ingredients = array_values(is_array($data['ingredients'] ?? null) ? $data['ingredients'] : []);
            /** @var list<string> $steps */
            $steps = array_values(is_array($data['steps'] ?? null) ? $data['steps'] : []);
            $recipe->ingredients()->delete();
            $recipe->ingredients()->createMany(array_map(fn (array $item, int $index) => [
                'position' => $index + 1,
                'group' => filled($item['group'] ?? null) ? trim((string) $item['group']) : null,
                'quantity' => filled($item['quantity'] ?? null) ? (float) $item['quantity'] : null,
                'unit' => filled($item['unit'] ?? null) ? trim((string) $item['unit']) : null,
                'name' => trim((string) $item['name']),
                'note' => filled($item['note'] ?? null) ? trim((string) $item['note']) : null,
                // "a gosto" and friends never scale, whatever the form says.
                'scalable' => filled($item['quantity'] ?? null) && ($item['scalable'] ?? true),
            ], $ingredients, array_keys($ingredients)));

            $recipe->steps()->delete();
            $recipe->steps()->createMany(array_map(fn (string $text, int $index) => ['position' => $index + 1, 'text' => trim($text)], $steps, array_keys($steps)));

            Flavors::forget();

            return $recipe->load(['ingredients', 'steps']);
        });
    }

    private function minutes(mixed $value): ?int
    {
        return filled($value) ? max(0, (int) $value) : null;
    }

    /**
     * @param  array<mixed>|null  $lines
     * @return list<string>
     */
    private function lines(?array $lines): array
    {
        return array_values(array_filter(array_map(fn ($line) => trim((string) $line), $lines ?? []), fn (string $line) => $line !== ''));
    }
}
