<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('media_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('media_entry_id')->constrained()->cascadeOnDelete();
            $table->date('started_at')->nullable();
            $table->date('finished_at')->nullable();
            $table->decimal('rating', 3, 1)->nullable();
            $table->json('review')->nullable();
            $table->text('review_text')->nullable();
            $table->unsignedInteger('progress_total')->nullable();
            $table->string('progress_unit', 20)->nullable();
            $table->timestamps();

            $table->index(['media_entry_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('media_sessions');
    }
};
