<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;

abstract class Controller
{
    use AuthorizesRequests;

    /**
     * A page past the last one does not exist: an empty list with status 200 could enter the search engines.
     *
     * @template TPaginator of LengthAwarePaginator
     *
     * @param  TPaginator  $paginator
     * @return TPaginator
     */
    protected static function existingPage(LengthAwarePaginator $paginator): LengthAwarePaginator
    {
        abort_if($paginator->currentPage() > max(1, $paginator->lastPage()), 404);

        return $paginator;
    }
}
