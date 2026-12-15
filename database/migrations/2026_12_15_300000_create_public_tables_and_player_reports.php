<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * DESG-12: public tables of the hall ("salão"), the declaration of age of the online tables and the reports
 * of nicknames. Public rooms have no invite, so nothing in them can open a private one.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_rooms', function (Blueprint $table): void {
            $table->string('visibility', 10)->default('private')->after('format');
            $table->char('invite_hash', 64)->nullable()->change();
            $table->index(['visibility', 'closed_at']);
        });

        // Declared once per account; a guest declares at every table.
        Schema::table('player_profiles', fn (Blueprint $table) => $table->timestamp('adult_declared_at')->nullable()->after('terms_accepted_at'));
        Schema::table('game_match_players', fn (Blueprint $table) => $table->timestamp('adult_declared_at')->nullable()->after('nickname'));

        Schema::create('player_reports', function (Blueprint $table): void {
            $table->id();
            // Null when a guest reports. The key is a hash: one report per person and nickname.
            $table->foreignId('reporter_id')->nullable()->constrained('player_profiles')->nullOnDelete();
            $table->char('reporter_key', 64);
            // Null when the reported person is a guest. The reports leave with the reported account.
            $table->foreignId('reported_id')->nullable()->constrained('player_profiles')->cascadeOnDelete();
            $table->string('nickname', 30);
            $table->string('nickname_key', 30);
            $table->foreignId('game_room_id')->nullable()->constrained()->nullOnDelete();
            $table->string('reason', 20);
            $table->string('status', 20)->default('pending');
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->unique(['reporter_key', 'nickname_key']);
            $table->index(['status', 'created_at']);
        });

        // Nicknames the administration refused, by key and without saying whose they were.
        Schema::create('blocked_nicknames', function (Blueprint $table): void {
            $table->id();
            $table->string('nickname_key', 30)->unique();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('blocked_nicknames');
        Schema::dropIfExists('player_reports');
        Schema::table('game_match_players', fn (Blueprint $table) => $table->dropColumn('adult_declared_at'));
        Schema::table('player_profiles', fn (Blueprint $table) => $table->dropColumn('adult_declared_at'));
        // `invite_hash` stays nullable: public rooms may exist, and they have none.
        Schema::table('game_rooms', function (Blueprint $table): void {
            $table->dropIndex(['visibility', 'closed_at']);
            $table->dropColumn('visibility');
        });
    }
};
