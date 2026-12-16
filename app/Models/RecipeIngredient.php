<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RecipeIngredient extends Model
{
    public $timestamps = false;

    protected $fillable = ['position', 'group', 'quantity', 'unit', 'name', 'note', 'scalable'];

    protected function casts(): array
    {
        return ['position' => 'integer', 'quantity' => 'float', 'scalable' => 'boolean'];
    }
}
