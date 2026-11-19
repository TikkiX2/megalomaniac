<?php

namespace Database\Factories;

use App\Models\MediaTag;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<MediaTag>
 */
class MediaTagFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'name' => Str::lower($this->faker->unique()->words(2, true)),
        ];
    }
}
