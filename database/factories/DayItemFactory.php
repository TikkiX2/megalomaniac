<?php

namespace Database\Factories;

use App\Models\Day;
use App\Models\DayItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DayItem>
 */
class DayItemFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'day_id' => Day::factory(),
            'task_id' => null,
            'rule_id' => null,
            'after_item_id' => null,
            'title' => fake()->sentence(4),
            'kind' => 'obligation',
            'anchor' => fake()->randomElement(DayItem::ANCHORS),
            'position' => 0,
            'state' => 'pending',
            'start_time' => null,
            'duration_min' => null,
            'media_entry_id' => null,
            'progress_awarded' => 0,
            'closing_note' => null,
            'done_at' => null,
        ];
    }
}
