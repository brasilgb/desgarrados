<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
 * DESG-13: tables of pairs. A result belongs to a team (the seat modulo 2, so in 1×1 the number is the same
 * as before), and who left is stored apart: in pairs the partner loses too, but did not abandon anything.
 * `team` in the players and `completed` in the totals are what a future classification needs to read.
 */
return new class extends Migration
{
    private const LEFT = ['forfeit', 'inactivity', 'disconnected'];

    public function up(): void
    {
        Schema::table('game_matches', function (Blueprint $table): void {
            $table->renameColumn('winner_seat', 'winner_team');
            $table->unsignedTinyInteger('left_seat')->nullable()->after('last_seq');
        });
        Schema::table('game_match_players', fn (Blueprint $table) => $table->unsignedTinyInteger('team')->default(0)->after('seat'));
        // Ended by the rules, and not because someone left.
        Schema::table('player_game_stats', fn (Blueprint $table) => $table->unsignedInteger('completed')->default(0)->after('won'));

        // Only 1×1 existed until here.
        DB::table('game_match_players')->update(['team' => DB::raw('seat % 2')]);
        DB::table('game_matches')->whereIn('end_reason', self::LEFT)->whereNotNull('winner_team')->update(['left_seat' => DB::raw('1 - winner_team')]);
        // The detailed history is younger than its retention, so it still has every match of the totals.
        DB::table('game_match_players as p')->join('game_matches as m', 'm.id', '=', 'p.game_match_id')->join('game_rooms as r', 'r.id', '=', 'm.game_room_id')
            ->where('m.end_reason', 'completed')->whereNotNull('m.stats_recorded_at')->whereNotNull('p.player_profile_id')
            ->selectRaw('p.player_profile_id, r.game, r.format, exists(select 1 from game_match_players g where g.game_match_id = m.id and g.is_guest = 1) as against_guests, count(*) as total')
            ->groupBy('p.player_profile_id', 'r.game', 'r.format', 'against_guests')->get()
            ->each(fn (object $row) => DB::table('player_game_stats')->where([
                'player_profile_id' => $row->player_profile_id, 'game' => $row->game, 'format' => $row->format, 'against_guests' => $row->against_guests,
            ])->update(['completed' => $row->total]));
    }

    public function down(): void
    {
        Schema::table('player_game_stats', fn (Blueprint $table) => $table->dropColumn('completed'));
        Schema::table('game_match_players', fn (Blueprint $table) => $table->dropColumn('team'));
        Schema::table('game_matches', function (Blueprint $table): void {
            $table->dropColumn('left_seat');
            $table->renameColumn('winner_team', 'winner_seat');
        });
    }
};
