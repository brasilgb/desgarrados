<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RecipeStep extends Model
{
    public $timestamps = false;

    protected $fillable = ['position', 'text'];

    protected function casts(): array
    {
        return ['position' => 'integer'];
    }
}
