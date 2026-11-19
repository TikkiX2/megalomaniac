<?php

declare(strict_types=1);

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Http\Requests\Media\StoreMediaEntryRequest;
use App\Http\Requests\Media\StoreMediaProgressNoteRequest;
use App\Http\Requests\Media\StoreMediaSessionRequest;
use App\Http\Requests\Media\UpdateMediaEntryRequest;
use App\Http\Requests\Media\UpdateMediaProgressRequest;
use App\Http\Requests\Media\UpdateMediaReviewRequest;
use App\Http\Resources\MediaEntryResource;
use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use App\Media\MediaSourceManager;
use App\Models\MediaEntry;
use App\Services\Media\MediaEntryService;
use App\Services\Media\MediaProgressNoteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;

/**
 * Entry actions for the multimedia library: detail, create, partial update,
 * progress and delete.
 *
 * Imported candidates are refreshed from their source when it answers, but a
 * failed or missing provider never blocks the save: the submitted payload is
 * the fallback.
 */
class MediaEntryController extends Controller
{
    public function store(StoreMediaEntryRequest $request, MediaEntryService $service, MediaSourceManager $manager): RedirectResponse
    {
        $data = $this->enrich($request->validated(), $manager);
        $returnTo = $data['return_to'] ?? null;
        unset($data['return_to']);

        $service->create($request->user(), $data);

        return redirect()
            ->to(is_string($returnTo) ? $returnTo : route('media.index'))
            ->with('success', 'Obra añadida.');
    }

    public function show(MediaEntry $mediaEntry): MediaEntryResource
    {
        // History, its counter, the tags and the per-unit notes travel
        // together: the resource renders all four, so loading them here keeps
        // the sheet at one query per relation.
        $mediaEntry->load(['sessions', 'tags', 'notes'])->loadCount('sessions');

        return new MediaEntryResource($mediaEntry);
    }

    public function update(UpdateMediaEntryRequest $request, MediaEntry $mediaEntry, MediaEntryService $service): RedirectResponse
    {
        $service->update($mediaEntry, $request->validated());

        return back()->with('success', 'Obra actualizada.');
    }

    /**
     * Autosave of the review document from the open sheet.
     *
     * Answers JSON instead of redirecting: the editor sends the Yoopta value
     * while the user types and only needs the derived text back.
     */
    public function review(UpdateMediaReviewRequest $request, MediaEntry $mediaEntry, MediaEntryService $service): JsonResponse
    {
        $review = $request->validated('review');
        $entry = $service->updateReview($mediaEntry, is_array($review) ? $review : null);

        return response()->json([
            'review_text' => $entry->review_text,
            'review_excerpt' => $entry->reviewExcerpt(),
            'updated_at' => $entry->updated_at?->toIso8601String(),
        ]);
    }

    public function progress(UpdateMediaProgressRequest $request, MediaEntry $mediaEntry, MediaEntryService $service): RedirectResponse
    {
        $service->setProgress($mediaEntry, (int) $request->validated('current'));

        return back()->with('success', 'Progreso actualizado.');
    }

    public function repeat(StoreMediaSessionRequest $request, MediaEntry $mediaEntry, MediaEntryService $service): RedirectResponse
    {
        $service->repeat($mediaEntry);

        return back()->with('success', 'Nuevo ciclo iniciado.');
    }

    public function destroy(MediaEntry $mediaEntry, MediaEntryService $service): RedirectResponse
    {
        $service->delete($mediaEntry);

        return redirect()->route('media.index')->with('success', 'Obra eliminada.');
    }

    public function storeNote(StoreMediaProgressNoteRequest $request, MediaEntry $mediaEntry, MediaProgressNoteService $service): RedirectResponse
    {
        $service->upsert(
            $mediaEntry,
            (int) $request->validated('unit_index'),
            (string) $request->validated('body'),
        );

        return back()->with('success', 'Nota guardada.');
    }

    public function destroyNote(MediaEntry $mediaEntry, string $unit, MediaProgressNoteService $service): RedirectResponse
    {
        $service->delete($mediaEntry, (int) $unit);

        return back()->with('success', 'Nota eliminada.');
    }

    /**
     * Fill missing fields from the source of an imported candidate.
     *
     * Submitted values always win: the dialog may send an edited title or
     * synopsis, and only absent fields need the remote copy. Metadata is
     * merged the same way.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function enrich(array $data, MediaSourceManager $manager): array
    {
        $type = MediaType::from((string) $data['type']);
        $source = MediaSource::from((string) $data['external_source']);
        $externalId = $data['external_id'] ?? null;

        if ($source === MediaSource::Manual || ! is_string($externalId) || $externalId === '') {
            return $data;
        }

        $candidate = $manager->lookup($type, $source, $externalId);

        if ($candidate === null) {
            return $data;
        }

        $fillable = [
            'original_title' => $candidate->originalTitle,
            'year' => $candidate->year,
            'creator' => $candidate->creator,
            'synopsis' => $candidate->synopsis,
            'cover_url' => $candidate->coverUrl,
        ];

        // Remote values skip the request validation, so cap each string to the
        // width the submit form enforces before it reaches the database.
        $limits = [
            'original_title' => 255,
            'creator' => 255,
            'synopsis' => 20000,
            'cover_url' => 2048,
        ];

        foreach ($fillable as $field => $value) {
            if (($data[$field] ?? null) !== null || $value === null) {
                continue;
            }

            $data[$field] = is_string($value) && isset($limits[$field])
                ? mb_substr($value, 0, $limits[$field])
                : $value;
        }

        if (($data['genres'] ?? []) === [] && $candidate->genres !== []) {
            $data['genres'] = array_slice(array_map(
                static fn (string $genre): string => mb_substr($genre, 0, 60),
                $candidate->genres,
            ), 0, 20);
        }

        if (($data['progress_total'] ?? null) === null && $candidate->totalUnits !== null) {
            $data['progress_total'] = $candidate->totalUnits;
        }

        $metadata = array_merge(
            $candidate->metadata,
            is_array($data['metadata'] ?? null) ? $data['metadata'] : [],
        );
        $data['metadata'] = $metadata === [] ? null : $metadata;

        return $data;
    }
}
