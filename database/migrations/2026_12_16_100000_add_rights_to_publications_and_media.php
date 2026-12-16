<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Existing rows stay without a type, which means "not reviewed yet". Nothing leaves the portal here. */
    public function up(): void
    {
        foreach (['publications', 'media'] as $name) {
            Schema::table($name, function (Blueprint $table): void {
                $table->string('rights_type', 20)->nullable()->index();
                $table->string('rights_status', 20)->nullable()->index();
                $table->string('rights_author', 180)->nullable();
                $table->string('rights_source')->nullable();
                $table->string('rights_source_url', 2048)->nullable();
                $table->string('rights_license', 80)->nullable();
                $table->text('rights_evidence')->nullable();
                $table->date('rights_checked_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        foreach (['publications', 'media'] as $name) {
            Schema::table($name, function (Blueprint $table): void {
                $table->dropIndex(['rights_type']);
                $table->dropIndex(['rights_status']);
                $table->dropColumn(['rights_type', 'rights_status', 'rights_author', 'rights_source', 'rights_source_url', 'rights_license', 'rights_evidence', 'rights_checked_at']);
            });
        }
    }
};
