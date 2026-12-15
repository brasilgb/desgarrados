<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * DESG-10: private online tables. A room keeps the invite and the rules; each match of the room (the first
 * one and its rematches) has its own players and its own append-only list of actions. Nothing here is
 * specific to Truco: `game`, `format`, `config` and the JSON of actions and events belong to each game.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_rooms', function (Blueprint $table): void {
            $table->id();
            $table->uuid()->unique();
            $table->string('game', 40);
            $table->string('format', 20);
            $table->string('rules_id', 60);
            $table->string('rules_version', 20);
            $table->json('config');
            $table->foreignId('created_by')->nullable()->constrained('player_profiles')->nullOnDelete();
            // The invite is looked up by its hash; the encrypted copy lets the creator see the link again.
            $table->char('invite_hash', 64)->unique();
            $table->text('invite_code')->nullable();
            $table->timestamp('invite_used_at')->nullable();
            // Until when the room waits for its first match to start.
            $table->timestamp('expires_at');
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();

            $table->index(['game', 'created_at']);
        });

        Schema::create('game_matches', function (Blueprint $table): void {
            $table->id();
            $table->uuid()->unique();
            $table->foreignId('game_room_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('number');
            $table->string('status', 20);
            $table->string('end_reason', 30)->nullable();
            $table->string('module_version', 20)->nullable();
            $table->unsignedTinyInteger('first_seat')->nullable();
            // Encrypted: reveals every card of the match.
            $table->text('seed')->nullable();
            $table->unsignedInteger('last_seq')->default(0);
            $table->unsignedTinyInteger('winner_seat')->nullable();
            $table->json('score')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('last_action_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();

            $table->unique(['game_room_id', 'number']);
            $table->index(['status', 'created_at']);
            $table->index('ended_at');
        });

        Schema::create('game_match_players', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('game_match_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('seat');
            // Null for guests and for deleted accounts.
            $table->foreignId('player_profile_id')->nullable()->constrained()->nullOnDelete();
            $table->char('guest_hash', 64)->nullable();
            $table->boolean('is_guest')->default(false);
            $table->string('nickname', 30);
            $table->timestamps();

            $table->unique(['game_match_id', 'seat']);
            $table->unique(['game_match_id', 'player_profile_id']);
            $table->index('guest_hash');
        });

        Schema::create('game_match_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('game_match_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('seq');
            $table->unsignedTinyInteger('seat');
            $table->string('action_id', 64);
            // Played by the server because the time of the seat ran out.
            $table->boolean('automatic')->default(false);
            $table->json('action');
            $table->json('events');
            $table->timestamp('created_at', 3)->useCurrent();

            // The order of the match: two servers can never store the same position.
            $table->unique(['game_match_id', 'seq']);
            $table->unique(['game_match_id', 'seat', 'action_id']);
        });

        Schema::create('game_connection_tickets', function (Blueprint $table): void {
            $table->char('hash', 64)->primary();
            $table->foreignId('game_match_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('seat');
            $table->timestamp('expires_at')->index();
            $table->timestamp('used_at')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_connection_tickets');
        Schema::dropIfExists('game_match_events');
        Schema::dropIfExists('game_match_players');
        Schema::dropIfExists('game_matches');
        Schema::dropIfExists('game_rooms');
    }
};
