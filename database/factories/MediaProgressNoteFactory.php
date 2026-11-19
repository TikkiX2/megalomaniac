<?php

namespace Database\Factories;

use App\Models\MediaEntry;
use App\Models\MediaProgressNote;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MediaProgressNote>
 */
class MediaProgressNoteFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'media_entry_id' => MediaEntry::factory(),
            'unit_index' => 1,
            'body' => $this->faker->sentence(),
        ];
    }
}
