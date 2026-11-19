<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plan_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 160);
            $table->string('kind', 20)->default('obligation');
            $table->foreignId('task_id')->nullable()->constrained('project_tasks')->nullOnDelete();
            $table->foreignId('media_entry_id')->nullable()->constrained('media_entries')->nullOnDelete();
            $table->json('weekdays');
            $table->string('anchor', 20)->default('no_anchor');
            $table->foreignId('after_rule_id')->nullable()->constrained('plan_rules')->nullOnDelete();
            $table->time('start_time')->nullable();
            $table->unsignedSmallInteger('duration_min')->nullable();
            $table->integer('position')->default(0);
            $table->boolean('active')->default(true);
            $table->timestamps();

            $table->index(['user_id', 'active']);
            $table->index(['user_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('plan_rules');
    }
};
