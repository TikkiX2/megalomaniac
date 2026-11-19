<?php

use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use Illuminate\Database\QueryException;

test('un dia acepta mas de tres items', function () {
    $day = Day::factory()->create();
    foreach (range(1, 10) as $i) {
        DayItem::create(['day_id' => $day->id, 'title' => "T{$i}", 'position' => $i, 'state' => 'pending']);
    }
    expect($day->items()->count())->toBe(10);
});

test('no se duplica una ocurrencia de la misma regla en el dia', function () {
    $day = Day::factory()->create();
    $rule = PlanRule::factory()->create(['user_id' => $day->user_id]);
    DayItem::create(['day_id' => $day->id, 'rule_id' => $rule->id, 'title' => 'A', 'position' => 1]);

    expect(fn () => DayItem::create(['day_id' => $day->id, 'rule_id' => $rule->id, 'title' => 'A', 'position' => 2]))
        ->toThrow(QueryException::class);
});

test('released sigue visible en items', function () {
    $day = Day::factory()->create();
    DayItem::create(['day_id' => $day->id, 'title' => 'Salteada', 'position' => 1, 'state' => 'released']);
    expect($day->items()->pluck('title')->all())->toBe(['Salteada']);
});
