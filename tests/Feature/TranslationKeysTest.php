<?php

function landingTranslations(string $locale): array
{
    $path = base_path("resources/js/lang/{$locale}/landing.json");

    return json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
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
