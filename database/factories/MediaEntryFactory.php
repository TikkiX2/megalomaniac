<?php

namespace Database\Factories;

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Models\MediaEntry;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MediaEntry>
 */
class MediaEntryFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'type' => MediaType::Movie,
            'title' => $this->faker->sentence(3),
            'original_title' => null,
            'year' => $this->faker->numberBetween(1950, 2026),
            'creator' => null,
            'synopsis' => null,
            'cover_url' => null,
            'genres' => null,
            'external_source' => MediaSource::Manual,
            'external_id' => null,
            'metadata' => null,
            'status' => MediaStatus::Pending,
            'rating' => null,
            'review' => null,
            'favorite' => false,
            'progress_current' => 0,
            'progress_total' => null,
            'progress_unit' => ProgressUnit::Views,
            'started_at' => null,
            'finished_at' => null,
        ];
    }
}
