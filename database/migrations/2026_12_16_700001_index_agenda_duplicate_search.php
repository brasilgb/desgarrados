<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** DESG-23.1: the search for possible duplicates looks for a municipality by code, already indexed, or by name. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('regional_events', function (Blueprint $table) {
            $table->index(['municipality', 'starts_on']);
        });
    }

    public function down(): void
    {
        Schema::table('regional_events', function (Blueprint $table) {
            $table->dropIndex(['municipality', 'starts_on']);
        });
    }
};
