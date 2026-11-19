<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('blocks')) {
            // Cada block viejo pasa a ser una regla semanal de obligación.
            DB::table('blocks')
                ->select(['id', 'user_id', 'label', 'weekday', 'start_time', 'duration_min', 'active', 'created_at', 'updated_at'])
                ->orderBy('id')
                ->chunkById(100, function ($blocks): void {
                    $rows = [];

                    foreach ($blocks as $block) {
                        $rows[] = [
                            'user_id' => $block->user_id,
                            'title' => Str::limit((string) $block->label, 160, ''),
                            'kind' => 'obligation',
                            'task_id' => null,
                            'media_entry_id' => null,
                            'weekdays' => json_encode([(int) $block->weekday]),
                            'anchor' => 'no_anchor',
                            'after_rule_id' => null,
                            'start_time' => $block->start_time,
                            'duration_min' => $block->duration_min,
                            'position' => 0,
                            'active' => (bool) $block->active,
                            'created_at' => $block->created_at,
                            'updated_at' => $block->updated_at,
                        ];
                    }

                    if ($rows !== []) {
                        DB::table('plan_rules')->insert($rows);
                    }
                });

            Schema::dropIfExists('blocks');
        }

        if (Schema::hasColumn('days', 'pick_type')) {
            Schema::table('days', function (Blueprint $table) {
                $table->dropColumn('pick_type');
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('blocks')) {
            Schema::create('blocks', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('label');
                $table->unsignedTinyInteger('weekday');
                $table->time('start_time');
                $table->integer('duration_min');
                $table->boolean('active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasColumn('days', 'pick_type')) {
            Schema::table('days', function (Blueprint $table) {
                $table->string('pick_type')->default('pelicula');
            });
        }

        // Los datos no se reconstruyen: el rollback deja `blocks` vacía y las
        // reglas migradas siguen en `plan_rules` (no se borran para no perderlas).
    }
};
