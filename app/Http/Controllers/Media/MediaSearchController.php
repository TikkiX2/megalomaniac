<?php

declare(strict_types=1);

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Http\Requests\Media\MediaSearchRequest;
use App\Media\Enums\MediaType;
use App\Media\MediaSourceManager;
use Illuminate\Http\JsonResponse;

/**
 * Remote search fan-out for the multimedia library.
 *
 * The manager already isolates every provider, so a dead source is reported in
 * `failed_sources` and still answers 200.
 */
class MediaSearchController extends Controller
{
    public function __invoke(MediaSearchRequest $request, MediaSourceManager $manager): JsonResponse
    {
        $type = MediaType::from((string) $request->validated('type'));
        $query = (string) $request->validated('q');

        return response()->json($manager->search($type, $query)->toArray());
    }
}
