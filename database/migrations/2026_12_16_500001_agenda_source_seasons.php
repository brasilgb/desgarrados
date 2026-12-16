<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** DESG-22.1: absences are judged only between reads of the same source and the same season of its calendar. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_imports', fn (Blueprint $table) => $table->string('season', 80)->nullable()->after('complete'));
        Schema::table('regional_events', fn (Blueprint $table) => $table->string('source_season', 80)->nullable()->after('external_id'));

        // Events imported before this stage belong to the season their source has today. Same formula as
        // EventSource::season(), copied because a migration must not depend on the model.
        foreach (DB::table('event_sources')->get(['id', 'url', 'settings']) as $source) {
            $settings = json_decode((string) $source->settings, true);
            $season = ($settings['year'] ?? 'continua').'|'.substr(hash('sha256', (string) $source->url), 0, 16);
            DB::table('regional_events')->where('event_source_id', $source->id)->update(['source_season' => $season]);
        }
    }

    public function down(): void
    {
        Schema::table('regional_events', fn (Blueprint $table) => $table->dropColumn('source_season'));
        Schema::table('event_imports', fn (Blueprint $table) => $table->dropColumn('season'));
    }
};
