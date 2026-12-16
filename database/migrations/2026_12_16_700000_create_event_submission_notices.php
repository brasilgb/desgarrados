<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** DESG-23.1: the message that tells a person what was decided. One row for each request and decision, never two. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_submission_notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_submission_id')->constrained('event_submissions')->cascadeOnDelete();
            $table->string('decision', 20);
            $table->string('state', 20)->default('pending');
            $table->unsignedSmallInteger('attempts')->default(0);
            $table->timestamp('claimed_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            // Only the kind of error: the message of a transport error often repeats the address.
            $table->string('last_error', 120)->nullable();
            $table->timestamps();
            $table->unique(['event_submission_id', 'decision'], 'event_submission_notices_once');
            $table->index(['state', 'updated_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_submission_notices');
    }
};
