<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sabores da Terra (DESG-21). A recipe is a publication of type "receita": text, picture, authorship,
 * sources, copyright, SEO, schedule and revisions stay there. These tables hold only what a recipe adds.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recipes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('publication_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('prep_minutes')->nullable();
            $table->unsignedSmallInteger('cook_minutes')->nullable();
            $table->unsignedSmallInteger('total_minutes')->nullable()->index();
            $table->decimal('yield_quantity', 8, 2)->nullable();
            $table->string('yield_unit', 40)->nullable();
            $table->string('difficulty', 10)->nullable()->index();
            $table->boolean('alcoholic')->default(false);
            $table->json('tips')->nullable();
            $table->json('variations')->nullable();
            $table->timestamps();
        });

        Schema::create('recipe_ingredients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('recipe_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('position');
            $table->string('group', 80)->nullable();
            $table->decimal('quantity', 10, 3)->nullable();
            $table->string('unit', 30)->nullable();
            $table->string('name', 160);
            $table->string('note', 160)->nullable();
            $table->boolean('scalable')->default(true);
            $table->index(['recipe_id', 'position']);
        });

        Schema::create('recipe_steps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('recipe_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('position');
            $table->text('text');
            $table->index(['recipe_id', 'position']);
        });

        Schema::table('media', function (Blueprint $table) {
            // Smaller WebP copies (480, 768 and 1280 px wide), never larger than the original.
            $table->json('variants')->nullable()->after('height');
        });
    }

    public function down(): void
    {
        Schema::table('media', fn (Blueprint $table) => $table->dropColumn('variants'));
        Schema::dropIfExists('recipe_steps');
        Schema::dropIfExists('recipe_ingredients');
        Schema::dropIfExists('recipes');
    }
};
