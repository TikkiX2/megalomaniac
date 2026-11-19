<?php

declare(strict_types=1);

namespace App\Services\Media;

use App\Models\MediaEntry;
use App\Models\MediaProgressNote;
use Illuminate\Validation\ValidationException;

/**
 * Owns the per-unit notes of a library entry.
 *
 * A note belongs to one numbered unit, so the write is an upsert keyed by the
 * unit: the detail sheet can save the same field twice without the caller
 * having to know whether the note already exists.
 */
class MediaProgressNoteService
{
    /**
     * Saves (or replaces) the note of one unit.
     *
     * @throws ValidationException When the type has no numbered units.
     */
    public function upsert(MediaEntry $entry, int $unitIndex, string $body): MediaProgressNote
    {
        $this->ensureSupportsNotes($entry);

        $note = $entry->notes()->updateOrCreate(
            ['unit_index' => $unitIndex],
            ['body' => $body],
        );

        // A serializer right after the write (the detail sheet, a test) must
        // not read the relation loaded before the change.
        $entry->unsetRelation('notes');

        return $note;
    }

    /**
     * Removes the note of one unit. A unit without a note is a no-op, so a
     * double delete is harmless.
     *
     * @throws ValidationException When the type has no numbered units.
     */
    public function delete(MediaEntry $entry, int $unitIndex): void
    {
        $this->ensureSupportsNotes($entry);

        $entry->notes()
            ->where('unit_index', $unitIndex)
            ->delete();

        $entry->unsetRelation('notes');
    }

    private function ensureSupportsNotes(MediaEntry $entry): void
    {
        if ($entry->type->supportsUnitNotes()) {
            return;
        }

        throw ValidationException::withMessages([
            'unit_index' => 'Las notas por unidad solo están disponibles para anime, manga y libros.',
        ]);
    }
}
