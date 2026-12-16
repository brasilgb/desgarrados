<?php

namespace App\Models;

use App\Support\CulturalRegion;
use App\Support\Recipes\Flavors;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = ['name', 'slug', 'description', 'parent_id'];

    protected static function booted(): void
    {
        static::saved(function (): void {
            CulturalRegion::forget();
            Flavors::forget();
        });
        static::deleted(function (): void {
            CulturalRegion::forget();
            Flavors::forget();
        });
    }

    /** @return BelongsTo<Category, $this> */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'parent_id');
    }

    /** @return HasMany<Category, $this> */
    public function children(): HasMany
    {
        return $this->hasMany(Category::class, 'parent_id')->orderBy('name');
    }

    /** @return HasMany<Publication, $this> */
    public function publications(): HasMany
    {
        return $this->hasMany(Publication::class);
    }

    /** @return BelongsToMany<Publication, $this> */
    public function categorizedPublications(): BelongsToMany
    {
        return $this->belongsToMany(Publication::class, 'publication_category');
    }
}
