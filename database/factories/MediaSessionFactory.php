<?php

namespace Database\Factories;

use App\Media\Enums\ProgressUnit;
use App\Models\MediaEntry;
use App\Models\MediaSession;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MediaSession>
 */
class MediaSessionFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'media_entry_id' => MediaEntry::factory(),
            'started_at' => null,
            'finished_at' => null,
            'rating' => null,
            'review' => null,
            'progress_total' => null,
            'progress_unit' => ProgressUnit::Views,
        ];
    }
}
