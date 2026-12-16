<?php

declare(strict_types=1);

namespace App\Http\Responses;

use Illuminate\Support\Facades\Password;
use Laravel\Fortify\Http\Responses\FailedPasswordResetResponse;

/** An address without an account gets the answer of an expired link: no enumeration. */
class PasswordResetFailedResponse extends FailedPasswordResetResponse
{
    public function __construct(string $status)
    {
        parent::__construct($status === Password::INVALID_USER ? Password::INVALID_TOKEN : $status);
    }
}
