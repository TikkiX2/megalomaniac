<?php

namespace Database\Factories;

use App\Models\PlanRule;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PlanRule>
 */
class PlanRuleFactory extends Factory
{
    protected $model = PlanRule::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'title' => fake()->sentence(3),
            'kind' => 'obligation',
            'task_id' => null,
            'media_entry_id' => null,
            'weekdays' => [fake()->numberBetween(0, 6)],
            'anchor' => 'no_anchor',
            'after_rule_id' => null,
            'start_time' => null,
            'duration_min' => null,
            'position' => 0,
            'active' => true,
        ];
    }
}
