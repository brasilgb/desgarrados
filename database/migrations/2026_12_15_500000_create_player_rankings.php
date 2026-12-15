<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
 * DESG-14: the classification. Each game and format is a ladder of its own, and points belong to people, never
 * to pairs. `ranked_matches` keeps what each match moved for as long as the match itself exists (30 days); before
 * it is deleted, its effect goes into the `base_*` columns, so a ladder can always be calculated again from them.
 */
return new class extends Migration
{
    public function up(): void
    {
        // One row per ladder, locked by whoever changes it: results and recalculations never mix.
        Schema::create('rating_ladders', function (Blueprint $table): void {
            $table->id();
            $table->string('game', 40);
            $table->string('format', 20);
            $table->timestamp('rebuilt_at')->nullable();
            $table->timestamps();

            $table->unique(['game', 'format']);
        });
        foreach (['individual', 'duplas'] as $format) {
            DB::table('rating_ladders')->insert(['game' => 'truco-gaucho', 'format' => $format, 'created_at' => now(), 'updated_at' => now()]);
        }

        Schema::create('player_ratings', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('rating_ladder_id')->constrained()->cascadeOnDelete();
            $table->foreignId('player_profile_id')->constrained()->cascadeOnDelete();
            $table->integer('rating');
            $table->unsignedInteger('played')->default(0);
            $table->unsignedInteger('won')->default(0);
            // State right after the last match whose details were deleted.
            $table->integer('base_rating');
            $table->unsignedInteger('base_played')->default(0);
            $table->unsignedInteger('base_won')->default(0);
            $table->timestamps();

            $table->unique(['rating_ladder_id', 'player_profile_id']);
            $table->index(['rating_ladder_id', 'rating']);
        });

        Schema::create('ranked_matches', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('rating_ladder_id')->constrained()->cascadeOnDelete();
            // A match enters once, and cannot be deleted before its points are consolidated.
            $table->foreignId('game_match_id')->unique()->constrained()->restrictOnDelete();
            $table->unsignedTinyInteger('winner_team');
            $table->unsignedSmallInteger('k_factor');
            // Over the limit of matches between the same opponents: on record, but worth nothing.
            $table->boolean('limited')->default(false);
            $table->timestamp('ended_at');
            $table->timestamp('invalidated_at')->nullable();
            $table->foreignId('invalidated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('invalidation_reason', 500)->nullable();
            $table->timestamps();

            $table->index(['rating_ladder_id', 'ended_at']);
        });

        Schema::create('ranked_match_players', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('ranked_match_id')->constrained()->cascadeOnDelete();
            // Null when the account was deleted; the opponents keep their points.
            $table->foreignId('player_profile_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedTinyInteger('seat');
            $table->unsignedTinyInteger('team');
            $table->integer('rating_before');
            $table->smallInteger('change');

            $table->unique(['ranked_match_id', 'seat']);
            $table->unique(['player_profile_id', 'ranked_match_id']);
        });

        Schema::create('ranking_alerts', function (Blueprint $table): void {
            $table->id();
            $table->string('kind', 30);
            $table->foreignId('rating_ladder_id')->constrained()->cascadeOnDelete();
            $table->foreignId('player_profile_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('other_profile_id')->nullable()->constrained('player_profiles')->cascadeOnDelete();
            // The last match that raised it.
            $table->foreignId('game_match_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('occurrences')->default(1);
            $table->json('details')->nullable();
            $table->string('status', 20)->default('pending');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'updated_at']);
            $table->index(['rating_ladder_id', 'kind', 'player_profile_id', 'other_profile_id'], 'ranking_alerts_subject_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ranking_alerts');
        Schema::dropIfExists('ranked_match_players');
        Schema::dropIfExists('ranked_matches');
        Schema::dropIfExists('player_ratings');
        Schema::dropIfExists('rating_ladders');
    }
};
