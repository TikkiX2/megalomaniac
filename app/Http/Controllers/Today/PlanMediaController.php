<?php

declare(strict_types=1);

namespace App\Http\Controllers\Today;

use App\Http\Controllers\Controller;
use App\Models\MediaEntry;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Búsqueda ligera de la biblioteca para vincular una obra a la ocurrencia del
 * día. Devuelve solo el bloque que necesita el selector.
 */
class PlanMediaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = $this->queryString($request, 'q');

        $entries = MediaEntry::query()
            ->forUser($request->user())
            ->when($search !== '', function (Builder $query) use ($search): void {
                // Un `%` o `_` escrito por el usuario es literal, no comodín.
                // `LOWER(...) LIKE` en vez de `ILIKE` mantiene el filtro
                // insensible a mayúsculas tanto en Postgres como en SQLite.
                $term = '%'.mb_strtolower(addcslashes($search, '%_\\')).'%';

                $query->whereRaw("LOWER(title) LIKE ? ESCAPE '\\'", [$term]);
            })
            ->latest('updated_at')
            ->latest('id')
            ->limit(20)
            ->get()
            ->map(fn (MediaEntry $entry): array => [
                'id' => $entry->id,
                'title' => $entry->title,
                'type' => $entry->type->value,
                'cover_url' => $entry->cover_url,
                'progress_current' => $entry->progress_current,
                'progress_total' => $entry->progress_total,
                'progress_unit' => $entry->progress_unit?->value,
            ])
            ->all();

        return response()->json(['data' => $entries]);
    }

    /**
     * Un `q` repetido llega como array; tratarlo como ausente evita un 500.
     */
    private function queryString(Request $request, string $key): string
    {
        $value = $request->query($key);

        return is_string($value) ? trim($value) : '';
    }
}
