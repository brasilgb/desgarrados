<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * DESG-11: the detailed history of online matches is deleted after 30 days. What stays is the total of each
 * registered player, added once per match (`stats_recorded_at`). Matches against guests are counted apart,
 * because anyone can be a guest: a future ranking must not read them.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('player_game_stats', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('player_profile_id')->constrained()->cascadeOnDelete();
            $table->string('game', 40);
            $table->string('format', 20);
            $table->boolean('against_guests');
            $table->unsignedInteger('played')->default(0);
            $table->unsignedInteger('won')->default(0);
            // Lost by leaving: gave up, ran out of time or did not come back.
            $table->unsignedInteger('abandoned')->default(0);
            $table->unsignedInteger('points_for')->default(0);
            $table->unsignedInteger('points_against')->default(0);
            $table->timestamps();

            $table->unique(['player_profile_id', 'game', 'format', 'against_guests'], 'player_game_stats_unique');
        });

        Schema::table('game_matches', function (Blueprint $table): void {
            $table->timestamp('stats_recorded_at')->nullable()->after('ended_at');
        });
    }

    public function down(): void
    {
        Schema::table('game_matches', fn (Blueprint $table) => $table->dropColumn('stats_recorded_at'));
        Schema::dropIfExists('player_game_stats');
    }
};
