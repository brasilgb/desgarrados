<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** DESG-16: a connection ticket belongs to who asked for it, not to the seat, which may change hands before the match. */
return new class extends Migration
{
    public function up(): void
    {
        // They live for a minute: the pages ask for new ones by themselves.
        DB::table('game_connection_tickets')->delete();
        Schema::table('game_connection_tickets', function (Blueprint $table): void {
            $table->dropColumn('seat');
            $table->foreignId('game_match_player_id')->after('game_match_id')->constrained()->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        DB::table('game_connection_tickets')->delete();
        Schema::table('game_connection_tickets', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('game_match_player_id');
            $table->unsignedTinyInteger('seat')->after('game_match_id');
        });
    }
};
