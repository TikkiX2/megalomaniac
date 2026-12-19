<?php

namespace App\Http\Controllers\Today;

use App\Http\Controllers\Controller;
use App\Http\Requests\Today\StoreQueueItemRequest;
use App\Models\QueueItem;
use App\Services\Media\DailyPickService;
use App\Services\Media\MediaSearchResult;
use App\Services\Media\MediaSearchService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class QueueController extends Controller
{
    public function index(Request $request)
    {
        $items = QueueItem::where('user_id', $request->user()->id)->orderBy('position')->get();

        return Inertia::render('today/Queue', ['items' => $items]);
    }

    /**
     * Búsqueda externa keyless (wikidata/openlibrary/musicbrainz).
     */
    public function search(Request $request, MediaSearchService $search)
    {
        $data = $request->validate([
            'type' => ['required', 'in:'.implode(',', QueueItem::TYPES)],
            'q' => ['nullable', 'string', 'max:255'],
        ]);

        $results = $search->search($data['type'], (string) ($data['q'] ?? ''));

        return response()->json(array_map(
            fn (MediaSearchResult $result): array => $result->toArray(),
            $results,
        ));
    }

    /**
     * "Sorprendeme" — elección determinística del día sobre los items del tipo.
     * 🔒 Solo respuesta a un click explícito: nunca persiste ni notifica.
     */
    public function surprise(Request $request, DailyPickService $pickService)
    {
        $data = $request->validate([
            'type' => ['required', 'in:'.implode(',', QueueItem::TYPES)],
        ]);

        $userId = $request->user()->id;
        $type = $data['type'];

        $items = QueueItem::where('user_id', $userId)
            ->where('type', $type)
            ->orderBy('position')
            ->orderBy('id')
            ->get();

        if ($items->isEmpty()) {
            return response()->noContent();
        }

        $date = now($request->user()->localTimezone())->toDateString();
        $daily = $pickService->pick($userId, $date, $type, $items);

        // Con ≥2 items nunca repite el pick del día: sigue siendo determinístico
        // por día, solo que sobre el resto del subset del tipo.
        $subset = ($items->count() > 1 && $daily)
            ? $items->reject(fn (QueueItem $item): bool => $item->id === $daily->id)->values()
            : $items;

        $item = $pickService->pick($userId, $date, $type, $subset);

        return response()->json([
            'title' => $item->title,
            'type' => $item->type,
            'cover_url' => $item->cover_url,
            'source' => $item->source,
        ]);
    }

    public function store(StoreQueueItemRequest $request)
    {
        $userId = $request->user()->id;
        $data = $request->validated();

        if (filled($data['source'] ?? null) && filled($data['external_id'] ?? null)) {
            $alreadyQueued = QueueItem::where('user_id', $userId)
                ->where('source', $data['source'])
                ->where('external_id', $data['external_id'])
                ->exists();

            if ($alreadyQueued) {
                return back()->with('success', __('today.flash.already_in_queue'));
            }
        }

        $max = QueueItem::where('user_id', $userId)->max('position') ?? 0;
        QueueItem::create([
            'user_id' => $userId,
            'title' => $data['title'],
            'type' => $data['type'],
            'position' => $max + 1,
            'source' => $data['source'] ?? null,
            'external_id' => $data['external_id'] ?? null,
            'cover_url' => $data['cover_url'] ?? null,
            'year' => $data['year'] ?? null,
            'creator' => $data['creator'] ?? null,
        ]);

        return back()->with('success', __('today.flash.added'));
    }

    public function next(Request $request)
    {
        $first = QueueItem::where('user_id', $request->user()->id)->orderBy('position')->first();
        $first?->delete();

        return back()->with('success', __('today.flash.next'));
    }

    public function reorder(Request $request)
    {
        $data = $request->validate(['orden' => ['required', 'array'], 'orden.*' => ['integer']]);
        foreach ($data['orden'] as $i => $id) {
            QueueItem::where('user_id', $request->user()->id)->whereKey($id)->update(['position' => $i + 1]);
        }

        return back()->with('success', __('today.flash.sorted'));
    }

    public function destroy(Request $request, QueueItem $item)
    {
        abort_if($item->user_id !== $request->user()->id, 403);
        $item->delete();

        return back()->with('success', __('today.flash.removed'));
    }
}
