<?php

use App\Http\Controllers\Media\MediaSearchController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->prefix('multimedia')->name('media.')->group(function (): void {
    Route::get('buscar', [MediaSearchController::class, '__invoke'])->middleware('throttle:30,1')->name('search');
});
