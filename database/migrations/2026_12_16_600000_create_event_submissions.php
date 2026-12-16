<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * DESG-23: what the public sends about events. A request is private and never an event: regional_events
 * stays the only public record, and gets a row only when an editor approves.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_submissions', function (Blueprint $table) {
            $table->id();
            $table->uuid()->unique();
            $table->string('type', 20);
            $table->string('state', 20)->default('awaiting_email');
            $table->foreignId('regional_event_id')->nullable()->constrained('regional_events')->nullOnDelete();
            $table->json('proposed');
            $table->json('original')->nullable();
            $table->text('justification')->nullable();
            $table->string('evidence_url', 2048)->nullable();
            // The address is encrypted; the keyed hash only finds and limits requests of the same address.
            $table->text('contact_email')->nullable();
            $table->string('contact_hash', 64)->nullable()->index();
            $table->string('image_path', 255)->nullable();
            $table->unsignedSmallInteger('image_width')->nullable();
            $table->unsignedSmallInteger('image_height')->nullable();
            $table->timestamp('image_rights_at')->nullable();
            $table->string('token_hash', 64)->nullable()->unique();
            $table->timestamp('token_expires_at')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->text('decision_note')->nullable();
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();
            $table->index(['state', 'created_at']);
            $table->index(['state', 'confirmed_at']);
        });

        Schema::create('event_submission_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_submission_id')->constrained('event_submissions')->cascadeOnDelete();
            $table->string('action', 30);
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->json('details')->nullable();
            $table->timestamp('created_at')->nullable();
        });

        Schema::table('regional_events', function (Blueprint $table) {
            $table->string('origin', 20)->default('manual')->after('status')->index();
            $table->string('image_path', 255)->nullable()->after('additional_url');
            $table->unsignedSmallInteger('image_width')->nullable()->after('image_path');
            $table->unsignedSmallInteger('image_height')->nullable()->after('image_width');
            // An event sent by its organizers may have no page anywhere else.
            $table->string('source_url', 2048)->nullable()->change();
        });
        DB::table('regional_events')->whereNotNull('event_source_id')->update(['origin' => 'imported']);
    }

    public function down(): void
    {
        DB::table('regional_events')->whereNull('source_url')->update(['source_url' => '']);
        Schema::table('regional_events', function (Blueprint $table) {
            $table->dropIndex(['origin']);
            $table->dropColumn(['origin', 'image_path', 'image_width', 'image_height']);
            $table->string('source_url', 2048)->nullable(false)->change();
        });
        Schema::dropIfExists('event_submission_logs');
        Schema::dropIfExists('event_submissions');
    }
};
