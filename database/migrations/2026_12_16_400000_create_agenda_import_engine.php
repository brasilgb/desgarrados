<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Agenda Regional Inteligente (DESG-22), on the existing regional_events table:
 * - events gain the IBGE code of the municipality, times, address, situation (cancelled, rescheduled),
 *   whether entry is free, and where they came from;
 * - sources, import runs and detected changes get their own tables;
 * - event categories become subjects under "Agenda Regional", managed in the panel.
 */
return new class extends Migration
{
    private const CATEGORIES = [
        ['Rodeios crioulos', 'rodeios-crioulos'], ['Campereadas', 'campereadas'], ['Festivais tradicionalistas', 'festivais-tradicionalistas'],
        ['Encontros de CTGs', 'encontros-de-ctgs'], ['Bailes e fandangos', 'bailes-e-fandangos'], ['Festas municipais', 'festas-municipais'],
        ['Festas gastronômicas', 'festas-gastronomicas'], ['Feiras e exposições', 'feiras-e-exposicoes'], ['Acampamentos farroupilhas', 'acampamentos-farroupilhas'],
        ['Cavalgadas', 'cavalgadas'], ['Competições campeiras', 'competicoes-campeiras'], ['Festivais culturais', 'festivais-culturais'],
        ['Eventos turísticos', 'eventos-turisticos'], ['Festivais de música nativista', 'festivais-de-musica-nativista'], ['Encontros de danças tradicionais', 'encontros-de-dancas-tradicionais'],
    ];

    public function up(): void
    {
        Schema::create('event_sources', function (Blueprint $table) {
            $table->id();
            $table->string('name', 180);
            $table->string('slug', 120)->unique();
            $table->string('adapter', 20);
            $table->string('url', 2048);
            $table->string('homepage_url', 2048)->nullable();
            $table->char('state', 2)->default('RS');
            $table->string('default_category', 120)->nullable();
            $table->string('default_municipality', 120)->nullable();
            $table->boolean('active')->default(false);
            $table->boolean('official')->default(false);
            $table->boolean('auto_publish')->default(false);
            $table->unsignedInteger('frequency_minutes')->default(1440);
            $table->unsignedSmallInteger('timeout_seconds')->default(20);
            // Per-source reading options (CSV columns, year of the calendar, words that mark non-public items).
            $table->json('settings')->nullable();
            $table->text('terms_note')->nullable();
            $table->text('notes')->nullable();
            $table->string('etag', 255)->nullable();
            $table->string('last_modified', 120)->nullable();
            $table->timestamp('last_run_at')->nullable();
            $table->timestamp('last_success_at')->nullable();
            $table->timestamp('next_run_at')->nullable()->index();
            $table->unsignedSmallInteger('consecutive_failures')->default(0);
            $table->text('last_error')->nullable();
            $table->timestamps();
        });

        Schema::create('event_imports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_source_id')->constrained()->cascadeOnDelete();
            $table->string('trigger', 20);
            $table->boolean('dry_run')->default(false);
            $table->string('status', 20)->default('running');
            $table->timestamp('started_at');
            $table->timestamp('finished_at')->nullable();
            $table->unsignedSmallInteger('http_status')->nullable();
            $table->unsignedInteger('bytes')->nullable();
            foreach (['found', 'created', 'updated', 'unchanged', 'cancelled', 'rescheduled', 'duplicates', 'invalid'] as $counter) {
                $table->unsignedInteger($counter)->default(0);
            }
            $table->text('error')->nullable();
            $table->json('issues')->nullable();
            $table->timestamps();
            $table->index(['event_source_id', 'started_at']);
            $table->index(['status', 'started_at']);
        });

        Schema::table('regional_events', function (Blueprint $table) {
            $table->unsignedBigInteger('municipality_code')->nullable()->after('municipality')->index();
            $table->time('starts_at_time')->nullable()->after('starts_on');
            $table->time('ends_at_time')->nullable()->after('ends_on');
            $table->string('address', 255)->nullable()->after('venue');
            $table->string('event_status', 20)->default('scheduled')->after('status')->index();
            $table->string('admission', 10)->nullable()->after('event_status');
            $table->foreignId('event_source_id')->nullable()->after('updated_by')->constrained()->nullOnDelete();
            $table->string('external_id', 191)->nullable()->after('event_source_id');
            $table->string('fingerprint', 64)->nullable()->after('external_id')->index();
            $table->timestamp('last_checked_at')->nullable()->after('fingerprint');
            $table->timestamp('last_seen_at')->nullable()->after('last_checked_at');
            $table->foreignId('duplicate_of_id')->nullable()->after('last_seen_at')->constrained('regional_events')->nullOnDelete();
            $table->string('duplicate_status', 12)->nullable()->after('duplicate_of_id')->index();
            $table->json('locked_fields')->nullable()->after('duplicate_status');
            $table->json('imported_data')->nullable()->after('locked_fields');
            $table->unique(['event_source_id', 'external_id']);
            $table->index(['status', 'starts_on']);
        });

        Schema::create('regional_event_changes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('regional_event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_import_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind', 20);
            $table->json('changes');
            $table->boolean('applied')->default(true);
            $table->timestamp('reviewed_at')->nullable()->index();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->nullable();
            $table->index(['regional_event_id', 'created_at']);
        });

        // Event categories: subjects under "Agenda Regional", like the recipes of Sabores da Terra.
        $now = now();
        $root = DB::table('categories')->where('slug', 'agenda-regional')->value('id')
            ?? DB::table('categories')->insertGetId(['name' => 'Agenda Regional', 'slug' => 'agenda-regional', 'description' => 'Categorias dos eventos da agenda.', 'created_at' => $now, 'updated_at' => $now]);
        foreach (self::CATEGORIES as [$name, $slug]) {
            if (! DB::table('categories')->where('slug', $slug)->exists()) {
                DB::table('categories')->insert(['name' => $name, 'slug' => $slug, 'parent_id' => $root, 'created_at' => $now, 'updated_at' => $now]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('regional_event_changes');
        Schema::table('regional_events', function (Blueprint $table) {
            // Foreign keys first: MySQL keeps an index while a foreign key needs it.
            $table->dropForeign(['event_source_id']);
            $table->dropForeign(['duplicate_of_id']);
        });
        Schema::table('regional_events', function (Blueprint $table) {
            $table->dropUnique(['event_source_id', 'external_id']);
            $table->dropIndex(['status', 'starts_on']);
            $table->dropIndex(['municipality_code']);
            $table->dropIndex(['event_status']);
            $table->dropIndex(['fingerprint']);
            $table->dropIndex(['duplicate_status']);
            $table->dropColumn(['event_source_id', 'duplicate_of_id', 'municipality_code', 'starts_at_time', 'ends_at_time', 'address', 'event_status', 'admission', 'external_id', 'fingerprint', 'last_checked_at', 'last_seen_at', 'duplicate_status', 'locked_fields', 'imported_data']);
        });
        Schema::dropIfExists('event_imports');
        Schema::dropIfExists('event_sources');
    }
};
