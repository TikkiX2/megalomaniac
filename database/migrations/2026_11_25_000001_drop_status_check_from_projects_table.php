<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * The original `enum` column left a CHECK constraint on PostgreSQL that
     * only allowed the five initial statuses. Project statuses are now
     * validated by App\Projects\Enums\ProjectStatus, so the database-level
     * list would drift and reject postponed/archived.
     */
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_status_check');
    }

    public function down(): void
    {
        // Irreversible: re-adding the old list would reject existing rows.
    }
};
