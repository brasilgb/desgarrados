<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * DESG-15: a recalculation of the classification reads everything before locking the ladder. This number tells
 * whether something it read has changed meanwhile.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rating_ladders', fn (Blueprint $table) => $table->unsignedBigInteger('revision')->default(0)->after('rebuilt_at'));
    }

    public function down(): void
    {
        Schema::table('rating_ladders', fn (Blueprint $table) => $table->dropColumn('revision'));
    }
};
