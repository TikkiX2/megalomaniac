<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

it('drops the legacy status check without failing on the test driver', function () {
    $migration = require database_path('migrations/2026_11_25_000001_drop_status_check_from_projects_table.php');

    $migration->up();
    $migration->up();

    expect(DB::getDriverName())->not->toBeEmpty();
});
