<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * DESG-15: championships. Nothing here is specific to Truco: `game`, `format` and `config` are the ones of
 * GameCatalog, and a result is only "which side won". The plays belong to the game tables and leave after
 * 30 days as always; what stays here is the consolidated result of each game.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tournaments', function (Blueprint $table): void {
            $table->id();
            $table->string('slug', 140)->unique();
            $table->string('name', 80);
            $table->string('edition', 40)->nullable();
            $table->text('description')->nullable();
            $table->string('game', 40);
            $table->string('format', 20);
            $table->json('config');
            $table->unsignedTinyInteger('best_of')->default(1);
            // People in 1×1, pairs in 2×2.
            $table->unsignedSmallInteger('capacity');
            $table->string('status', 20)->default('draft');
            $table->timestamp('registration_opens_at');
            $table->timestamp('registration_closes_at');
            $table->timestamp('starts_at');
            $table->unsignedSmallInteger('round_minutes');
            $table->unsignedSmallInteger('tolerance_minutes');
            $table->unsignedSmallInteger('interval_minutes');
            $table->text('extra_rules')->nullable();
            $table->unsignedSmallInteger('rules_version')->default(0);
            // The seed is chosen before anyone registers; its hash is public from the start, and the seed after the draw.
            $table->text('draw_seed')->nullable();
            $table->char('draw_commitment', 64)->nullable();
            $table->timestamp('drawn_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('suspended_at')->nullable();
            $table->timestamp('finished_at')->nullable();
            $table->string('closing_reason', 500)->nullable();
            // Last time the deadlines were looked at: a long silence means that the service was away.
            $table->timestamp('ticked_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['status', 'starts_at']);
        });

        // Never changed after it is written: a new text is a new version.
        Schema::create('tournament_rules', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('version');
            $table->text('body');
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['tournament_id', 'version']);
        });

        Schema::create('tournament_rounds', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('round');
            $table->timestamp('starts_at');
            $table->unique(['tournament_id', 'round']);
        });

        // One person or one pair.
        Schema::create('tournament_entries', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->string('status', 20);
            // Order of registration, given by the draw.
            $table->unsignedSmallInteger('number')->nullable();
            $table->unsignedSmallInteger('rules_version');
            $table->unsignedTinyInteger('placement')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamps();
            $table->unique(['tournament_id', 'number']);
            $table->index(['tournament_id', 'status']);
        });

        Schema::create('tournament_members', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tournament_entry_id')->constrained()->cascadeOnDelete();
            // Null when the account was deleted. The nickname is always the one of the profile, never a copy.
            $table->foreignId('player_profile_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedTinyInteger('slot');
            $table->timestamps();
            $table->unique(['tournament_id', 'player_profile_id']);
            $table->unique(['tournament_entry_id', 'slot']);
        });

        Schema::create('tournament_invitations', function (Blueprint $table): void {
            $table->id();
            // One open invitation per pair. Several pairs may invite the same person, who chooses one.
            $table->foreignId('tournament_entry_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('player_profile_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
        });

        Schema::create('tournament_pairings', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('round');
            // The winner goes to position / 2 of the next round.
            $table->unsignedSmallInteger('position');
            $table->foreignId('home_entry_id')->nullable()->constrained('tournament_entries')->restrictOnDelete();
            $table->foreignId('away_entry_id')->nullable()->constrained('tournament_entries')->restrictOnDelete();
            $table->foreignId('winner_entry_id')->nullable()->constrained('tournament_entries')->restrictOnDelete();
            $table->string('status', 20)->default('pending');
            $table->string('outcome', 20)->nullable();
            $table->unsignedTinyInteger('home_wins')->default(0);
            $table->unsignedTinyInteger('away_wins')->default(0);
            $table->foreignId('game_room_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->timestamp('scheduled_at')->nullable();
            // Until when both sides must be there. Null while a game is being played.
            $table->timestamp('deadline_at')->nullable();
            $table->timestamp('announced_at')->nullable();
            $table->timestamp('decided_at')->nullable();
            $table->string('note', 500)->nullable();
            $table->timestamps();
            $table->unique(['tournament_id', 'round', 'position']);
            // Nobody is twice in the same round.
            $table->unique(['tournament_id', 'round', 'home_entry_id']);
            $table->unique(['tournament_id', 'round', 'away_entry_id']);
            $table->index(['status', 'deadline_at']);
        });

        Schema::create('tournament_checkins', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_pairing_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tournament_member_id')->constrained()->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['tournament_pairing_id', 'tournament_member_id'], 'tournament_checkins_once_unique');
        });

        Schema::create('tournament_games', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_pairing_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('number');
            // The same match never counts twice. Null after the plays are deleted.
            $table->foreignId('game_match_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->unsignedTinyInteger('winner_side')->nullable();
            $table->json('score')->nullable();
            $table->string('end_reason', 30);
            $table->timestamp('ended_at');
            // Taken back by a correction of an earlier round.
            $table->timestamp('voided_at')->nullable();
            $table->unique(['tournament_pairing_id', 'number']);
        });

        Schema::create('tournament_incidents', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tournament_pairing_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('kind', 30);
            $table->json('details')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('note', 500)->nullable();
            $table->timestamps();
            $table->index(['tournament_id', 'reviewed_at']);
        });

        Schema::create('player_achievements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('player_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tournament_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 20);
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['player_profile_id', 'tournament_id']);
        });

        // Laravel's own table of internal notices.
        Schema::create('notifications', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        foreach (['notifications', 'player_achievements', 'tournament_incidents', 'tournament_games', 'tournament_checkins', 'tournament_pairings', 'tournament_invitations', 'tournament_members', 'tournament_entries', 'tournament_rounds', 'tournament_rules', 'tournaments'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
