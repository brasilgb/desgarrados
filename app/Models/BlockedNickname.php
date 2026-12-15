<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A nickname the administration refused, by its key. It does not say whose it was.
 *
 * @property string $nickname_key
 */
class BlockedNickname extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['nickname_key'];
}
