<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('media_progress_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('media_entry_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('unit_index');
            $table->text('body');
            $table->timestamps();

            $table->unique(['media_entry_id', 'unit_index']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('media_progress_notes');
    }
};
