<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('media_entries', function (Blueprint $table) {
            // Path of the locally cached poster on the private `local` disk.
            // Nullable because the remote `cover_url` remains the fallback.
            $table->string('cover_path', 512)->nullable()->after('cover_url');
        });
    }

    public function down(): void
    {
        Schema::table('media_entries', function (Blueprint $table) {
            $table->dropColumn('cover_path');
        });
    }
};
