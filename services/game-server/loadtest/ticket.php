<?php

declare(strict_types=1);

/* What the page of the table asks the portal before connecting: one ticket. Exists only in this compose project. */

use App\Actions\Games\IssueConnectionTicket;
use App\Models\GameRoom;

require __DIR__.'/bench.php';

$match = GameRoom::query()->where('uuid', $_GET['room'] ?? '')->firstOrFail()->currentMatch;
echo app(IssueConnectionTicket::class)->handle($match->players()->where('seat', (int) ($_GET['seat'] ?? 0))->firstOrFail());
