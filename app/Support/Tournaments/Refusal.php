<?php

declare(strict_types=1);

namespace App\Support\Tournaments;

use Illuminate\Validation\ValidationException;

/** A request that the rules of the championship do not allow, told to the person as an error of the form. */
final class Refusal
{
    public static function because(string $message): never
    {
        throw ValidationException::withMessages(['tournament' => $message]);
    }

    public static function when(bool $condition, string $message): void
    {
        if ($condition) {
            self::because($message);
        }
    }
}
