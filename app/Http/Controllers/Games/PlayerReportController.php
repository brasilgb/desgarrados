<?php

declare(strict_types=1);

namespace App\Http\Controllers\Games;

use App\Http\Controllers\Controller;
use App\Http\Requests\Games\ReportNicknameRequest;
use App\Models\GameMatchPlayer;
use App\Models\GameRoom;
use App\Models\PlayerReport;
use App\Support\Games\GameParticipant;
use App\Support\Nickname;
use Illuminate\Http\RedirectResponse;

/**
 * Reports the nickname of someone at a table. At a public table, any player account may; at a private one,
 * only who sits there, guests included. Repeating changes nothing and gets the same answer.
 */
class PlayerReportController extends Controller
{
    public function store(ReportNicknameRequest $request, GameRoom $room): RedirectResponse
    {
        $participant = GameParticipant::fromRequest($request);
        $match = $room->currentMatch;
        $own = $participant->seatIn($match);
        abort_if($own === null && ! ($room->isPublic() && $participant->profile !== null), 404);

        $target = $match->players->firstWhere('seat', (int) $request->validated('seat'));
        // Nobody reports an empty seat, themselves, or someone whose account no longer exists.
        abort_if($target === null || $target->is($own) || ($target->player_profile_id === null && ! $target->is_guest), 404);

        PlayerReport::query()->createOrFirst([
            'reporter_key' => $own?->key() ?? GameMatchPlayer::keyOf($participant->profile->id),
            'nickname_key' => Nickname::key($target->nickname),
        ], [
            'reporter_id' => $own === null ? $participant->profile->id : $own->player_profile_id,
            'reported_id' => $target->player_profile_id,
            'nickname' => $target->nickname,
            'game_room_id' => $room->id,
            'reason' => $request->validated('reason'),
        ]);

        return back()->with('success', 'Denúncia enviada. A administração vai analisar o apelido.');
    }
}
