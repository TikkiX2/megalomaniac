@php
    $uiTheme = auth()->check()
        ? (\App\Settings\Enums\UiTheme::tryFrom(auth()->user()->ui_theme ?? '') ?? \App\Settings\Enums\UiTheme::Ember)
        : \App\Settings\Enums\UiTheme::Ember;
    $themeColor = match ($uiTheme->value) {
        'wii' => '#eaf4fa',
        'editorial' => '#f4f0e6',
        'w98' => '#008080',
        'rack' => '#1a1a1c',
        'ps3' => '#05070a',
        'metro' => '#0b0b0b',
        default => '#1c0f0f',
    };
@endphp
<!DOCTYPE html>
<html @class(['dark' => $uiTheme->isDark()]) style="color-scheme: {{ $uiTheme->isDark() ? 'dark' : 'light' }}" data-theme="{{ $uiTheme->value }}" lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="csrf-token" content="{{ csrf_token() }}">

        <title inertia>{{ config('app.name', 'Laravel') }}</title>

        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">
        <link rel="manifest" href="/manifest.webmanifest">
        <meta name="theme-color" content="{{ $themeColor }}">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="{{ $uiTheme->isDark() ? 'black-translucent' : 'default' }}">

        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600|instrument-serif:400,400italic" rel="stylesheet" />
        
        {{-- Material Symbols --}}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" />

        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        @inertiaHead
    </head>
    <body class="font-sans antialiased bg-background text-foreground">
        @inertia
    </body>
</html>
