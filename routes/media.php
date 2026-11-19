<?php

use App\Http\Controllers\Media\MediaCoverController;
use App\Http\Controllers\Media\MediaEntryController;
use App\Http\Controllers\Media\MediaLibraryController;
use App\Http\Controllers\Media\MediaSearchController;
use App\Models\MediaEntry;
use Illuminate\Support\Facades\Route;

// Every `{mediaEntry}` route is scoped to the authenticated user: a foreign id
// answers 404 instead of leaking the existence of another library.
Route::bind('mediaEntry', fn (string $value) => MediaEntry::query()
    ->where('user_id', request()->user()?->id)
    ->whereKey($value)
    ->firstOrFail());

Route::middleware(['auth', 'verified'])->prefix('multimedia')->name('media.')->group(function (): void {
    // Keep `buscar` above every `{mediaEntry}` route so search is never
    // captured as an entry id.
    Route::get('buscar', [MediaSearchController::class, '__invoke'])->middleware('throttle:30,1')->name('search');

    Route::get('/', [MediaLibraryController::class, 'index'])->name('index');

    Route::post('/', [MediaEntryController::class, 'store'])->name('store');

    // The cached poster is streamed from the private disk, never exposed as a
    // storage URL; it falls back to the remote cover when the file is gone.
    Route::get('{mediaEntry}/cover', MediaCoverController::class)->name('cover');

    Route::get('{mediaEntry}', [MediaEntryController::class, 'show'])->name('show');
    Route::patch('{mediaEntry}', [MediaEntryController::class, 'update'])->name('update');
    Route::patch('{mediaEntry}/review', [MediaEntryController::class, 'review'])->name('review');
    Route::delete('{mediaEntry}', [MediaEntryController::class, 'destroy'])->name('destroy');
    Route::post('{mediaEntry}/progreso', [MediaEntryController::class, 'progress'])->name('progress');
    Route::post('{mediaEntry}/repetir', [MediaEntryController::class, 'repeat'])->name('repeat');

    // Per-unit notes: the unit is a 1-based position, never a row id, and a
    // non-numeric segment is a 404 instead of reaching the controller.
    Route::post('{mediaEntry}/notas', [MediaEntryController::class, 'storeNote'])->name('notes.store');
    Route::delete('{mediaEntry}/notas/{unit}', [MediaEntryController::class, 'destroyNote'])
        ->whereNumber('unit')
        ->name('notes.destroy');
});
