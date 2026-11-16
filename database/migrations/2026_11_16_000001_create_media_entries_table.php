<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('media_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20)->index();
            $table->string('title');
            $table->string('original_title')->nullable();
            $table->unsignedSmallInteger('year')->nullable();
            $table->string('creator')->nullable();
            $table->text('synopsis')->nullable();
            $table->string('cover_url', 2048)->nullable();
            $table->json('genres')->nullable();
            $table->string('external_source', 20);
            $table->string('external_id', 128)->nullable();
            $table->json('metadata')->nullable();
            $table->string('status', 20)->default('pending');
            $table->decimal('rating', 3, 1)->nullable();
            $table->json('review')->nullable();
            $table->text('review_text')->nullable();
            $table->boolean('favorite')->default(false);
            $table->unsignedInteger('progress_current')->default(0);
            $table->unsignedInteger('progress_total')->nullable();
            $table->string('progress_unit', 20)->nullable();
            $table->date('started_at')->nullable();
            $table->date('finished_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'type', 'status']);
            $table->unique(['user_id', 'external_source', 'external_id'], 'media_entries_external_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('media_entries');
    }
};
