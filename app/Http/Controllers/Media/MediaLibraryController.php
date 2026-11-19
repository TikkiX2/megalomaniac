<?php

declare(strict_types=1);

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Http\Resources\MediaEntryResource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Models\MediaEntry;
use App\Models\MediaTag;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Read side of the multimedia library: one page with every entry summary, the
 * "keep watching" hero and the counters used by the type tabs.
 *
 * Counts ignore the active filters on purpose, so a tab never shows a number
 * that changes while navigating.
 */
class MediaLibraryController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $search = $this->queryString($request, 'q');
        $type = MediaType::tryFrom($this->queryString($request, 'type'));
        $status = MediaStatus::tryFrom($this->queryString($request, 'status'));
        $favorite = $request->boolean('favorite');
        $tagId = $this->queryId($request, 'tag');

        $entries = MediaEntry::query()
            ->forUser($user)
            ->with('tags')
            ->withCount('sessions')
            ->when($search !== '', function (Builder $query) use ($search): void {
                // A literal `%` or `_` is part of the title the user is
                // looking for, not a wildcard: without escaping, a search for
                // `_` would match every row of the library.
                $term = '%'.addcslashes($search, '%_\\').'%';

                $query->where(fn (Builder $query) => $query
                    ->where('title', 'like', $term)
                    ->orWhere('creator', 'like', $term)
                    ->orWhere('review_text', 'like', $term));
            })
            ->when($type !== null, fn (Builder $query) => $query->where('type', $type))
            ->when($status !== null, fn (Builder $query) => $query->where('status', $status))
            ->when($favorite, fn (Builder $query) => $query->where('favorite', true))
            ->when($tagId !== null, fn (Builder $query) => $query->whereHas(
                'tags',
                fn (Builder $tags) => $tags
                    ->whereKey($tagId)
                    // A tag of another library can never match, but scoping
                    // the relation keeps the guarantee explicit.
                    ->where('media_tags.user_id', $user->getKey()),
            ))
            ->latest('updated_at')
            ->latest('id')
            ->get()
            ->map(fn (MediaEntry $entry): array => MediaEntryResource::summary($entry))
            ->all();

        $hero = MediaEntry::query()
            ->forUser($user)
            ->with('tags')
            ->withCount('sessions')
            ->where('status', MediaStatus::InProgress)
            ->latest('updated_at')
            ->latest('id')
            ->first();

        return Inertia::render('media/Index', [
            'entries' => $entries,
            'hero' => $hero === null ? null : MediaEntryResource::summary($hero),
            'counts' => $this->counts($user),
            'filters' => [
                'q' => $search,
                'type' => $type?->value,
                'status' => $status?->value,
                'favorite' => $favorite,
                'tag' => $tagId,
            ],
            'options' => [
                'types' => array_map(
                    static fn (MediaType $type): array => ['value' => $type->value, 'label' => $type->label()],
                    MediaType::cases(),
                ),
                'statuses' => array_map(
                    static fn (MediaStatus $status): array => ['value' => $status->value, 'label' => $status->label()],
                    MediaStatus::cases(),
                ),
                'tags' => $this->tagOptions($user),
            ],
        ]);
    }

    /**
     * Reads one filter as a trimmed string.
     *
     * A repeated query param arrives as an array; casting it directly would
     * raise an "array to string" error and 500 the page, so anything that is
     * not a string is treated as absent.
     */
    private function queryString(Request $request, string $key): string
    {
        $value = $request->query($key);

        return is_string($value) ? trim($value) : '';
    }

    /**
     * Reads one filter as a positive id.
     *
     * Anything that is not a plain number (a repeated param, a negative id, an
     * empty string) is treated as absent instead of reaching the query.
     */
    private function queryId(Request $request, string $key): ?int
    {
        $value = $this->queryString($request, $key);

        if ($value === '' || ! ctype_digit($value)) {
            return null;
        }

        $id = (int) $value;

        return $id > 0 ? $id : null;
    }

    /**
     * Tags available to the user, with the number of entries of each.
     *
     * Counts are global (filters excluded) so the filter keeps offering the
     * other tags while one is active. Tags without entries are skipped: after
     * an edit they would only show an empty option.
     *
     * @return array<int, array{id: int, name: string, count: int}>
     */
    private function tagOptions(User $user): array
    {
        return MediaTag::query()
            ->where('user_id', $user->getKey())
            ->whereHas('mediaEntries')
            ->withCount('mediaEntries')
            ->orderBy('name')
            ->get()
            ->map(static fn (MediaTag $tag): array => [
                'id' => (int) $tag->id,
                'name' => $tag->name,
                'count' => (int) $tag->media_entries_count,
            ])
            ->all();
    }

    /**
     * Totals for the whole library of the user, filters excluded.
     *
     * Every enum case is seeded with zero so the tabs and chips can render an
     * empty counter without guessing the available keys.
     *
     * @return array{total: int, by_type: array<string, int>, by_status: array<string, int>}
     */
    private function counts(User $user): array
    {
        $byType = array_fill_keys(MediaType::values(), 0);
        $byStatus = array_fill_keys(MediaStatus::values(), 0);

        MediaEntry::query()
            ->forUser($user)
            ->groupBy('type')
            ->select('type')
            ->selectRaw('count(*) as aggregate')
            ->get()
            ->each(function (MediaEntry $row) use (&$byType): void {
                $byType[$row->type->value] = (int) $row->aggregate;
            });

        MediaEntry::query()
            ->forUser($user)
            ->groupBy('status')
            ->select('status')
            ->selectRaw('count(*) as aggregate')
            ->get()
            ->each(function (MediaEntry $row) use (&$byStatus): void {
                $byStatus[$row->status->value] = (int) $row->aggregate;
            });

        return [
            'total' => array_sum($byType),
            'by_type' => $byType,
            'by_status' => $byStatus,
        ];
    }
}
