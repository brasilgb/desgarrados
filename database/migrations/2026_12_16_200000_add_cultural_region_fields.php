<?php

use App\Models\Publication;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Cultura Regional (DESG-20), on the editorial structure that already exists:
 * - subjects may sit under another subject (the sections of the area are subjects too);
 * - each text says what it is (folklore, fiction, oral tradition, popular account or history);
 * - the reading time is kept with the text, so lists do not load whole bodies;
 * - a picture may be marked as an illustration made by artificial intelligence.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            $table->foreignId('parent_id')->nullable()->after('id')->constrained('categories')->nullOnDelete();
        });

        Schema::table('publications', function (Blueprint $table) {
            $table->string('narrative', 30)->nullable()->after('type');
            $table->unsignedSmallInteger('reading_minutes')->nullable()->after('body');
            $table->index('narrative');
        });

        Schema::table('media', function (Blueprint $table) {
            $table->boolean('ai_generated')->default(false)->after('is_public');
        });

        DB::table('publications')->select(['id', 'body'])->orderBy('id')->chunkById(200, function ($publications): void {
            foreach ($publications as $publication) {
                DB::table('publications')->where('id', $publication->id)->update(['reading_minutes' => Publication::readingMinutes((string) $publication->body)]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('media', fn (Blueprint $table) => $table->dropColumn('ai_generated'));
        Schema::table('publications', function (Blueprint $table) {
            $table->dropIndex(['narrative']);
            $table->dropColumn(['narrative', 'reading_minutes']);
        });
        Schema::table('categories', function (Blueprint $table) {
            $table->dropConstrainedForeignId('parent_id');
        });
    }
};
