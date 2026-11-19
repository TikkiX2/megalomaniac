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
                            // `blocks.duration_min` es un entero sin tope y
                            // `plan_rules.duration_min` es unsignedSmallInteger.
                            'duration_min' => $block->duration_min === null
                                ? null
                                : min((int) $block->duration_min, 65535),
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

        // Se reconstruyen las reglas que parecen blocks migrados: obligación,
        // un único weekday, con hora y sin vínculos. Es sobreinclusivo a
        // propósito: una regla creada después de la migración con un solo
        // weekday también se copia. Las filas copiadas se borran de
        // `plan_rules` para que un nuevo `up()` no las vuelva a importar.
        if (Schema::hasTable('plan_rules')) {
            $rules = DB::table('plan_rules')
                ->where('kind', 'obligation')
                ->whereNull('task_id')
                ->whereNull('media_entry_id')
                ->whereNotNull('start_time')
                ->orderBy('id')
                ->get(['id', 'user_id', 'title', 'weekdays', 'start_time', 'duration_min', 'active', 'created_at', 'updated_at']);

            $blocks = [];
            $migratedIds = [];

            foreach ($rules as $rule) {
                $weekdays = json_decode((string) $rule->weekdays, true);

                if (! is_array($weekdays) || count($weekdays) !== 1) {
                    continue;
                }

                $blocks[] = [
                    'user_id' => $rule->user_id,
                    'label' => $rule->title,
                    'weekday' => (int) array_values($weekdays)[0],
                    'start_time' => $rule->start_time,
                    'duration_min' => $rule->duration_min === null ? 0 : (int) $rule->duration_min,
                    'active' => (bool) $rule->active,
                    'created_at' => $rule->created_at,
                    'updated_at' => $rule->updated_at,
                ];

                $migratedIds[] = $rule->id;
            }

            if ($blocks !== []) {
                DB::table('blocks')->insert($blocks);
            }

            if ($migratedIds !== []) {
                DB::table('plan_rules')->whereIn('id', $migratedIds)->delete();
            }
        }
    }
};
