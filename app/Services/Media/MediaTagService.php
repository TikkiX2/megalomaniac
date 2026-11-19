<?php

declare(strict_types=1);

namespace App\Services\Media;

use App\Models\MediaEntry;
use App\Models\MediaTag;

/**
 * Owns the write rules of the library tags.
 *
 * Tag names arrive as free text, so the same label can be spelled with extra
 * spaces or uppercase. Normalizing before `firstOrCreate` keeps one row per
 * label per user and the pivot in sync with the submitted list.
 */
class MediaTagService
{
    public const int MAX_TAGS = 20;

    public const int MAX_NAME_LENGTH = 40;

    /**
     * Replaces the tags of the entry with the submitted names.
     *
     * Tags always belong to the owner of the entry: names are resolved per
     * user, never by id, so one library can never attach a tag of another.
     *
     * The caller owns the transaction: saving the entry and syncing its tags
     * is one write, so a failure here must roll the entry back as well.
     *
     * @param  array<int, mixed>  $names
     */
    public function sync(MediaEntry $entry, array $names): void
    {
        $ids = [];

        foreach ($this->normalize($names) as $name) {
            $ids[] = MediaTag::query()
                ->forUser($entry->user_id)
                ->firstOrCreate([
                    'user_id' => $entry->user_id,
                    'name' => $name,
                ])
                ->getKey();
        }

        $entry->tags()->sync($ids);

        // A consumer that serializes the entry right after the sync (the
        // detail sheet, a test) must not read a stale relation.
        $entry->unsetRelation('tags');
    }

    /**
     * Trims, collapses whitespace, lowercases, drops empties and duplicates,
     * and caps both the name width and the number of tags.
     *
     * The requests already normalize their payload, so this is the defense of
     * last resort for direct service callers.
     *
     * @param  array<int, mixed>  $names
     * @return array<int, string>
     */
    private function normalize(array $names): array
    {
        $normalized = [];

        foreach ($names as $name) {
            if (! is_string($name)) {
                continue;
            }

            $name = trim(mb_substr($this->clean($name), 0, self::MAX_NAME_LENGTH));

            if ($name === '') {
                continue;
            }

            $normalized[$name] = $name;

            if (count($normalized) >= self::MAX_TAGS) {
                break;
            }
        }

        return array_values($normalized);
    }

    private function clean(string $name): string
    {
        return mb_strtolower(preg_replace('/\s+/u', ' ', trim($name)) ?? '');
    }
}
