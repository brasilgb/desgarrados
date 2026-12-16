<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * DESG-22.1: what each read saw (bytes, per-row decisions, completeness), events missing from complete
 * reads, and the end of the coverage of yearly sources.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_imports', function (Blueprint $table) {
            $table->string('payload_sha256', 64)->nullable()->after('bytes');
            $table->string('payload_path', 255)->nullable()->after('payload_sha256');
            $table->boolean('complete')->nullable()->after('payload_path');
            $table->json('stats')->nullable()->after('issues');
            $table->json('decisions')->nullable()->after('stats');
        });

        Schema::table('event_sources', function (Blueprint $table) {
            $table->date('coverage_ends_on')->nullable()->after('frequency_minutes');
        });

        Schema::table('regional_events', function (Blueprint $table) {
            $table->unsignedSmallInteger('absent_reads')->default(0)->after('last_seen_at');
            $table->timestamp('absent_since')->nullable()->after('absent_reads');
        });

        Schema::table('regional_event_changes', function (Blueprint $table) {
            $table->timestamp('resolved_at')->nullable()->after('reviewed_by');
            $table->index(['kind', 'resolved_at']);
        });
    }

    public function down(): void
    {
        Schema::table('regional_event_changes', function (Blueprint $table) {
            $table->dropIndex(['kind', 'resolved_at']);
            $table->dropColumn('resolved_at');
        });
        Schema::table('regional_events', fn (Blueprint $table) => $table->dropColumn(['absent_reads', 'absent_since']));
        Schema::table('event_sources', fn (Blueprint $table) => $table->dropColumn('coverage_ends_on'));
        Schema::table('event_imports', fn (Blueprint $table) => $table->dropColumn(['payload_sha256', 'payload_path', 'complete', 'stats', 'decisions']));
    }
};
