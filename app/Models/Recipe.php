<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** What a recipe adds to its publication: times, yield, difficulty, ingredients and steps. */
class Recipe extends Model
{
    protected $fillable = ['prep_minutes', 'cook_minutes', 'total_minutes', 'yield_quantity', 'yield_unit', 'difficulty', 'alcoholic', 'tips', 'variations'];

    protected function casts(): array
    {
        return ['prep_minutes' => 'integer', 'cook_minutes' => 'integer', 'total_minutes' => 'integer', 'yield_quantity' => 'float', 'alcoholic' => 'boolean', 'tips' => 'array', 'variations' => 'array'];
    }

    /**
     * The recipe as the panel form and the revisions keep it.
     *
     * @return array<string, mixed>
     */
    public function toEditor(): array
    {
        return [
            ...$this->only(['prep_minutes', 'cook_minutes', 'total_minutes', 'yield_quantity', 'yield_unit', 'difficulty', 'alcoholic']),
            'tips' => $this->tips ?? [], 'variations' => $this->variations ?? [],
            'ingredients' => $this->ingredients->map(fn (RecipeIngredient $item) => $item->only(['group', 'quantity', 'unit', 'name', 'note', 'scalable']))->values()->all(),
            'steps' => $this->steps->pluck('text')->values()->all(),
        ];
    }

    /** @return BelongsTo<Publication, $this> */
    public function publication(): BelongsTo
    {
        return $this->belongsTo(Publication::class);
    }

    /** @return HasMany<RecipeIngredient, $this> */
    public function ingredients(): HasMany
    {
        return $this->hasMany(RecipeIngredient::class)->orderBy('position');
    }

    /** @return HasMany<RecipeStep, $this> */
    public function steps(): HasMany
    {
        return $this->hasMany(RecipeStep::class)->orderBy('position');
    }
}
