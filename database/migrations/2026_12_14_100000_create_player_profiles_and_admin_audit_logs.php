<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * DESG-08: the games club. A player is an ordinary `users` row with the `player` role and one
 * `player_profiles` row; nothing here is specific to a single game. Matches, ratings and
 * tournaments get their own tables in the stages that implement them.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            // Updated at most every few minutes by TrackLastSeen; shown to administrators only.
            $table->timestamp('last_seen_at')->nullable()->after('is_active');
        });

        Schema::create('player_profiles', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('nickname', 20);
            // Lower case without separators: "Gaucho.Velho" and "gaucho_velho" are the same nickname.
            $table->string('nickname_key', 20)->unique();
            $table->char('state_code', 2)->nullable();
            $table->unsignedBigInteger('municipality_code')->nullable();
            $table->boolean('show_location')->default(false);
            $table->boolean('is_public')->default(true);
            $table->timestamp('terms_accepted_at');
            $table->timestamps();

            $table->foreign('municipality_code')->references('ibge_code')->on('territorial_units')->nullOnDelete();
            $table->index(['state_code', 'municipality_code']);
        });

        Schema::create('admin_audit_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 60);
            $table->string('subject_type', 60)->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('properties')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['subject_type', 'subject_id', 'created_at']);
            $table->index(['action', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_audit_logs');
        Schema::dropIfExists('player_profiles');
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('last_seen_at');
        });
    }
};
