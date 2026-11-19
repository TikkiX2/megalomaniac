<?php

declare(strict_types=1);

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Http\Resources\MediaEntryResource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Models\MediaEntry;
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

        $entries = MediaEntry::query()
            ->forUser($user)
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
            ->latest('updated_at')
            ->latest('id')
            ->get()
            ->map(fn (MediaEntry $entry): array => MediaEntryResource::summary($entry))
            ->all();

        $hero = MediaEntry::query()
            ->forUser($user)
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
