<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Settings\Enums\UiTheme;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AppearanceController extends Controller
{
    /**
     * Show the user's appearance settings page.
     */
    public function edit(): Response
    {
        return Inertia::render('settings/appearance');
    }

    /**
     * Update the user's UI theme.
     */
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'theme' => ['required', 'string', Rule::in(UiTheme::values())],
        ]);

        $request->user()->update(['ui_theme' => $validated['theme']]);

        Cookie::queue('ui_theme', $validated['theme'], 60 * 24 * 365, '/', null, $request->isSecure(), false, false, 'lax');

        return back();
    }
}
