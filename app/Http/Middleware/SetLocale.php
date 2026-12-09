<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

class SetLocale
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        /** @var array<int, string> $supported */
        $supported = config('app.supported_locales', ['es', 'en']);

        $query = $request->query('lang');
        $session = $request->session()->get('locale');

        $locale = in_array($query, $supported, true)
            ? $query
            : (in_array($session, $supported, true) ? $session : config('app.locale'));

        $request->session()->put('locale', $locale);
        App::setLocale($locale);

        return $next($request);
    }
}
