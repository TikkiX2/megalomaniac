<?php

use Illuminate\Support\Facades\Schema;

test('blocks y pick_type ya no existen', function () {
    expect(Schema::hasTable('blocks'))->toBeFalse();
    expect(Schema::hasColumn('days', 'pick_type'))->toBeFalse();
    expect(Schema::hasTable('plan_rules'))->toBeTrue();
});
