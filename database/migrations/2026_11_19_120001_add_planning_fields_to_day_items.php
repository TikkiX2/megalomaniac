<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('day_items', function (Blueprint $table) {
            $table->string('kind', 20)->default('obligation');
            $table->foreignId('rule_id')->nullable()->constrained('plan_rules')->nullOnDelete();
            $table->foreignId('after_item_id')->nullable()->constrained('day_items')->nullOnDelete();
            $table->time('start_time')->nullable();
            $table->unsignedSmallInteger('duration_min')->nullable();
            $table->foreignId('media_entry_id')->nullable()->constrained('media_entries')->nullOnDelete();
            $table->unsignedSmallInteger('progress_awarded')->default(0);

            $table->index('after_item_id');
        });

        // El tope de 3 posiciones por día desaparece: una ocurrencia por regla.
        DB::statement('DROP INDEX IF EXISTS day_items_day_position_visible');
        DB::statement('CREATE UNIQUE INDEX day_items_day_rule_unique ON day_items (day_id, rule_id) WHERE rule_id IS NOT NULL');
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS day_items_day_rule_unique');

        Schema::table('day_items', function (Blueprint $table) {
            $table->dropIndex(['after_item_id']);
            $table->dropConstrainedForeignId('rule_id');
            $table->dropConstrainedForeignId('after_item_id');
            $table->dropConstrainedForeignId('media_entry_id');
            $table->dropColumn(['kind', 'start_time', 'duration_min', 'progress_awarded']);
        });

        // Las ocurrencias de regla comparten `position = 0` (y sus variantes):
        // sin renumerar, el índice único parcial rechaza el rollback. Se
        // renumera 1..n por día en PHP para no depender del driver. Se incluyen
        // también las filas `released`: el índice solo cubre las demás, pero
        // numerar todo el día evita posiciones obsoletas que solapen al volver
        // a liberar o restaurar una fila.
        $rows = DB::table('day_items')
            ->orderBy('day_id')
            ->orderBy('position')
            ->orderBy('id')
            ->get(['id', 'day_id']);

        $currentDay = null;
        $position = 0;

        foreach ($rows as $row) {
            if ((int) $row->day_id !== $currentDay) {
                $currentDay = (int) $row->day_id;
                $position = 0;
            }

            $position++;

            DB::table('day_items')->where('id', $row->id)->update(['position' => $position]);
        }

        DB::statement("CREATE UNIQUE INDEX day_items_day_position_visible ON day_items (day_id, position) WHERE state != 'released'");
    }
};
