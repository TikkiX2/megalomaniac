<?php

use App\Http\Controllers\Media\MediaEntryController;
use App\Http\Controllers\Media\MediaSearchController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->prefix('multimedia')->name('media.')->group(function (): void {
    // Keep `buscar` above every future `{mediaEntry}` route so search is never
    // captured as an entry id.
    Route::get('buscar', [MediaSearchController::class, '__invoke'])->middleware('throttle:30,1')->name('search');

    Route::post('/', [MediaEntryController::class, 'store'])->name('store');
});
