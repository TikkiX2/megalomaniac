<?php

declare(strict_types=1);

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Http\Resources\MediaEntryResource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\MediaView;
use App\Models\MediaEntry;
use App\Models\MediaTag;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Read side of the multimedia library: the hero, the counters used by the type
 * tabs and the entries of the requested view.
 *
 * The console ships a short shelf per status; every other view ships one page
 * of sixty summaries as a merge prop, so "load more" appends instead of
 * replacing. Counts and the hero ignore the active filters on purpose, so a
 * tab never shows a number that changes while navigating.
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
        $view = MediaView::tryFrom($this->queryString($request, 'view')) ?? MediaView::Console;

        $query = $this->filterQuery($user, $search, $type, $status, $favorite, $tagId);

        $hero = MediaEntry::query()
            ->forUser($user)
            ->with('tags')
            ->withCount('sessions')
            ->where('status', MediaStatus::InProgress)
            ->latest('updated_at')
            ->latest('id')
            ->first();

        $props = [
            'view' => $view->value,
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
        ];

        if ($view->isConsole()) {
            $props['entries'] = [];
            $props['pagination'] = null;
            $props['shelves'] = $this->shelves($query);

            return Inertia::render('media/Index', $props);
        }

        $page = $query
            ->with('tags')
            ->withCount('sessions')
            ->latest('updated_at')
            ->latest('id')
            ->paginate(MediaView::PER_PAGE)
            // The paginator links keep the active filters, so a later page is
            // never the whole library again.
            ->withQueryString();

        $props['entries'] = Inertia::merge(MediaEntryResource::summaries($page->items()));
        $props['pagination'] = [
            'current_page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
            'next_page' => $page->hasMorePages() ? $page->currentPage() + 1 : null,
            'total' => $page->total(),
            'per_page' => $page->perPage(),
        ];
        $props['shelves'] = null;

        return Inertia::render('media/Index', $props);
    }

    /**
     * The library filtered by the request, without presentation loading.
     *
     * Pages and shelves add their own eager loads: the grouped query used for
     * the shelf totals must not select a correlated `sessions_count`, which
     * strict group-by modes reject.
     *
     * @return Builder<MediaEntry>
     */
    private function filterQuery(
        User $user,
        string $search,
        ?MediaType $type,
        ?MediaStatus $status,
        bool $favorite,
        ?int $tagId,
    ): Builder {
        return MediaEntry::query()
            ->forUser($user)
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
            ));
    }

    /**
     * Console shelves: a short preview per status plus the filtered total.
     *
     * Every shelf shares the active filters, so narrowing the library narrows
     * the shelves too. Totals come from one grouped query instead of a count
     * per shelf; each shelf then fetches only the rows it paints.
     *
     * @param  Builder<MediaEntry>  $query
     * @return array<string, array{items: array<int, array<string, mixed>>, total: int}>
     */
    private function shelves(Builder $query): array
    {
        $totals = array_fill_keys(MediaStatus::values(), 0);

        (clone $query)
            ->groupBy('status')
            ->select('status')
            ->selectRaw('count(*) as aggregate')
            ->get()
            ->each(function (MediaEntry $row) use (&$totals): void {
                $totals[$row->status->value] = (int) $row->aggregate;
            });

        $shelves = [];

        foreach (MediaStatus::cases() as $status) {
            $shelves[$status->value] = [
                'items' => MediaEntryResource::summaries(
                    (clone $query)
                        ->with('tags')
                        ->withCount('sessions')
                        ->where('status', $status)
                        ->latest('updated_at')
                        ->latest('id')
                        ->limit(MediaView::SHELF_LIMIT)
                        ->get(),
                ),
                'total' => $totals[$status->value],
            ];
        }

        return $shelves;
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
            ->forUser($user)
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
