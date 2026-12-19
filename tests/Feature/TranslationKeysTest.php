<?php

function frontendDictionaryNames(): array
{
    return [
        'landing', 'auth', 'shell', 'common', 'settings',
        'today', 'fitness', 'personal', 'journal', 'finance', 'freelance',
        'health', 'people', 'media', 'ai', 'inspiration', 'agents', 'feed',
        'storage', 'integrations',
    ];
}

function landingTranslations(string $locale): array
{
    $path = base_path("resources/js/lang/{$locale}/landing.json");

    return json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
}

function backendPhpTranslations(string $locale, string $group): array
{
    return require base_path("lang/{$locale}/{$group}.php");
}

function flattenTranslationArray(array $translations, string $prefix = ''): array
{
    $flat = [];

    foreach ($translations as $key => $value) {
        $dotKey = $prefix === '' ? (string) $key : "{$prefix}.{$key}";

        if (is_array($value)) {
            $flat += flattenTranslationArray($value, $dotKey);
        } else {
            $flat[$dotKey] = $value;
        }
    }

    return $flat;
}

it('has the same keys in spanish and english', function () {
    $es = array_keys(landingTranslations('es'));
    $en = array_keys(landingTranslations('en'));

    sort($es);
    sort($en);

    expect($es)->toBe($en);
});

it('has non-empty string values', function () {
    foreach (['es', 'en'] as $locale) {
        foreach (landingTranslations($locale) as $key => $value) {
            expect($value)->toBeString("{$locale}.{$key} must be a string")
                ->not->toBe('', "{$locale}.{$key} must not be empty");
        }
    }
});

it('does not use the old prime term', function () {
    foreach (['es', 'en'] as $locale) {
        foreach (landingTranslations($locale) as $key => $value) {
            expect($value)->not->toMatch('/\bprime\b/i', "{$locale}.{$key} contains prime");
        }
    }
});

it('does not expose developer mock notes', function () {
    foreach (['es', 'en'] as $locale) {
        foreach (landingTranslations($locale) as $key => $value) {
            expect($value)->not->toMatch('/\bMOCKUP\b/i', "{$locale}.{$key} contains a mock note");
        }
    }
});

it('contains the required landing keys', function () {
    $required = [
        'meta.title', 'meta.description',
        'seal.label', 'seal.top', 'seal.bottom',
        'nav.directives', 'nav.procedure', 'nav.form', 'nav.login', 'nav.enlist', 'nav.label',
        'hero.titleLead', 'hero.titleEm', 'hero.titleTail', 'hero.lede',
        'hero.form.title', 'hero.form.button', 'hero.form.note',
        'hero.figure.title', 'hero.figure.sub', 'hero.figure.stamp', 'hero.figure.note',
        'fig.a', 'fig.b', 'fig.impact', 'fig.force', 'fig.inset',
        'fig.check1', 'fig.check2', 'fig.check3', 'fig.archive', 'fig.site',
        'ticker.label', 'ticker.1', 'ticker.2', 'ticker.3', 'ticker.4', 'ticker.5', 'ticker.6',
        'directives.kicker', 'directives.title', 'directives.lede',
        'directives.note', 'directives.warning', 'directives.signature',
        'live.kicker', 'live.title', 'live.body', 'live.status', 'live.terminal', 'live.user', 'live.sys',
        'procedure.kicker', 'procedure.title', 'procedure.lede',
        'procedure.s1t', 'procedure.s2t', 'procedure.s3t',
        'coupon.kicker', 'coupon.title', 'coupon.button', 'coupon.note',
        'footer.tagline', 'footer.legal', 'sticky.cta', 'a11y.skip',
    ];

    foreach (['es', 'en'] as $locale) {
        $dictionary = landingTranslations($locale);

        foreach ($required as $key) {
            expect(array_key_exists($key, $dictionary))
                ->toBeTrue("{$locale} is missing {$key}");
        }
    }
});

it('keeps backend php translation groups in sync between spanish and english', function () {
    foreach (['auth', 'passwords', 'validation', 'pagination', 'settings', 'integrations'] as $group) {
        $es = flattenTranslationArray(backendPhpTranslations('es', $group));
        $en = flattenTranslationArray(backendPhpTranslations('en', $group));

        $esKeys = array_keys($es);
        $enKeys = array_keys($en);
        sort($esKeys);
        sort($enKeys);

        expect($esKeys)->toBe($enKeys, "lang/{$group} keys differ between es and en");

        foreach (['es' => $es, 'en' => $en] as $locale => $values) {
            foreach ($values as $key => $value) {
                expect($value)->toBeString("{$locale}.{$group}.{$key} must be a string")
                    ->not->toBe('', "{$locale}.{$group}.{$key} must not be empty");
            }
        }
    }
});

it('keeps backend json translations in sync between spanish and english', function () {
    $es = json_decode(file_get_contents(base_path('lang/es.json')), true, 512, JSON_THROW_ON_ERROR);
    $en = json_decode(file_get_contents(base_path('lang/en.json')), true, 512, JSON_THROW_ON_ERROR);

    $esKeys = array_keys($es);
    $enKeys = array_keys($en);
    sort($esKeys);
    sort($enKeys);

    expect($esKeys)->toBe($enKeys);

    foreach (['es' => $es, 'en' => $en] as $locale => $values) {
        foreach ($values as $key => $value) {
            expect($value)->toBeString("{$locale}.json {$key} must be a string")
                ->not->toBe('', "{$locale}.json {$key} must not be empty");
        }
    }
});

it('keeps every frontend dictionary in sync between spanish and english', function () {
    foreach (frontendDictionaryNames() as $file) {
        $es = json_decode(file_get_contents(base_path("resources/js/lang/es/{$file}.json")), true, 512, JSON_THROW_ON_ERROR);
        $en = json_decode(file_get_contents(base_path("resources/js/lang/en/{$file}.json")), true, 512, JSON_THROW_ON_ERROR);

        $esKeys = array_keys($es);
        $enKeys = array_keys($en);
        sort($esKeys);
        sort($enKeys);

        expect($esKeys)->toBe($enKeys, "{$file}.json keys differ between es and en");

        foreach (['es' => $es, 'en' => $en] as $locale => $values) {
            foreach ($values as $key => $value) {
                expect($value)->toBeString("{$locale}.{$file}.{$key} must be a string")
                    ->not->toBe('', "{$locale}.{$file}.{$key} must not be empty");
            }
        }
    }
});

it('has no duplicate frontend dictionary keys when merged', function () {
    foreach (['es', 'en'] as $locale) {
        $keys = [];

        foreach (frontendDictionaryNames() as $file) {
            $dictionary = json_decode(file_get_contents(base_path("resources/js/lang/{$locale}/{$file}.json")), true, 512, JSON_THROW_ON_ERROR);
            $keys = [...$keys, ...array_keys($dictionary)];
        }

        expect(array_unique($keys))->toHaveCount(count($keys), "{$locale} has duplicate frontend dictionary keys");
    }
});

it('defines every literal translation key used in frontend source', function () {
    $used = [];
    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator(base_path('resources/js')),
    );

    foreach ($iterator as $file) {
        if (! $file->isFile() || ! preg_match('/\.(ts|tsx)$/', $file->getFilename())) {
            continue;
        }

        preg_match_all("/\\bt\\(\\s*'([^']+)'/", file_get_contents($file->getPathname()), $matches);

        foreach ($matches[1] as $key) {
            $used[$key] = true;
        }
    }

    expect($used)->not->toBeEmpty();

    foreach (['es', 'en'] as $locale) {
        $dictionary = [];

        foreach (frontendDictionaryNames() as $file) {
            $dictionary += json_decode(file_get_contents(base_path("resources/js/lang/{$locale}/{$file}.json")), true, 512, JSON_THROW_ON_ERROR);
        }

        foreach (array_keys($used) as $key) {
            expect(array_key_exists($key, $dictionary))
                ->toBeTrue("{$locale} is missing translation key {$key}");
        }
    }
});

it('contains the required auth, shell and common keys', function () {
    $required = [
        'auth' => [
            'auth.login.title', 'auth.login.description', 'auth.login.submit',
            'auth.register.title', 'auth.register.submit',
            'auth.forgot.title', 'auth.reset.title', 'auth.confirm.title',
            'auth.verify.title', 'auth.twoFactor.codeTitle',
            'auth.twoFactor.recoveryTitle',
        ],
        'common' => [
            'common.settings', 'common.logout', 'common.skipToContent',
            'common.locale.label', 'common.locale.spanish', 'common.locale.english',
        ],
        'shell' => [
            'shell.nav.area.today', 'shell.nav.area.more', 'shell.nav.item.approvals',
            'shell.system.title', 'shell.system.appearance', 'shell.system.logout',
            'shell.sidebar.areas', 'shell.sidebar.pin', 'shell.sidebar.pinned',
            'shell.mobileNav.label', 'shell.user.menu', 'shell.user.menuOf',
            'shell.ps3.description', 'shell.wii.description', 'shell.metro.description',
            'shell.editorial.description', 'shell.w98.startMenu', 'shell.rack.description',
        ],
        'settings' => [
            'settings.layout.title', 'settings.nav.profile', 'settings.nav.appearance',
            'settings.appearance.title', 'settings.themes.ember.description',
            'settings.password.title', 'settings.profile.title', 'settings.delete.title',
            'settings.twoFactor.title', 'settings.recovery.title', 'settings.setup.enableTitle',
            'settings.apiKeys.title', 'settings.skills.title',
        ],
    ];

    foreach (['es', 'en'] as $locale) {
        foreach ($required as $file => $keys) {
            $dictionary = json_decode(file_get_contents(base_path("resources/js/lang/{$locale}/{$file}.json")), true, 512, JSON_THROW_ON_ERROR);

            foreach ($keys as $key) {
                expect(array_key_exists($key, $dictionary))
                    ->toBeTrue("{$locale}.{$file} is missing {$key}");
            }
        }
    }
});
