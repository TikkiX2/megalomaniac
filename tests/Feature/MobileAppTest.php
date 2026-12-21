<?php

it('keeps the internal android app configured as a remote capacitor shell', function () {
    $config = file_get_contents(base_path('mobile/capacitor.config.ts'));

    expect($config)
        ->toContain("appId: 'space.tikkix2.megalomaniac'")
        ->toContain("appName: 'Megalomaniac'")
        ->toContain('url: serverUrl')
        ->toContain('cleartext: false')
        ->toContain("errorPath: 'index.html'");

    expect(file_get_contents(base_path('mobile/www/index.html')))
        ->toContain('https://megalomaniac.tikkix2.space/dashboard');

    expect(file_get_contents(base_path('mobile/android/app/src/main/AndroidManifest.xml')))
        ->toContain('android.permission.INTERNET');

    expect(file_exists(base_path('mobile/android/app/src/main/java/space/tikkix2/megalomaniac/MainActivity.java')))
        ->toBeTrue();
});

it('has a github actions workflow that builds the debug apk artifact', function () {
    $workflow = file_get_contents(base_path('.github/workflows/android.yml'));

    expect($workflow)
        ->toContain('workflow_dispatch')
        ->toContain('node-version: \'24\'')
        ->toContain('java-version: \'21\'')
        ->toContain('--install "platform-tools" "platforms;android-37.0" "build-tools;37.0.0"')
        ->toContain('npx cap sync android')
        ->toContain('./gradlew assembleDebug')
        ->toContain('mobile/android/app/build/outputs/apk/debug/app-debug.apk')
        ->toContain('actions/upload-artifact@v4');

    expect($workflow)->not->toContain('android-actions/setup-android');
});

it('starts the installable pwa at the dashboard with the agency seal icons', function () {
    $manifest = json_decode(file_get_contents(base_path('public/manifest.webmanifest')), true, 512, JSON_THROW_ON_ERROR);

    expect($manifest['start_url'])->toBe('/dashboard');

    foreach (['public/icons/icon-192.png', 'public/icons/icon-512.png', 'public/icons/maskable-512.png', 'public/apple-touch-icon.png'] as $icon) {
        expect(file_exists(base_path($icon)) && filesize(base_path($icon)) > 0)
            ->toBeTrue("{$icon} is missing or empty");
    }
});
