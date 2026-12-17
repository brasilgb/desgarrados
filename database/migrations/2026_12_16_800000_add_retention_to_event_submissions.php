<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** DESG-24: marks the requests whose free text was already erased (docs/retencao-agenda.md). Additive. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_submissions', function (Blueprint $table) {
            $table->timestamp('anonymized_at')->nullable()->after('decided_at');
        });
    }

    public function down(): void
    {
        Schema::table('event_submissions', function (Blueprint $table) {
            $table->dropColumn('anonymized_at');
        });
    }
};
