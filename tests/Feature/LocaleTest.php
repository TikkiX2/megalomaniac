<?php

use Illuminate\Support\Facades\App;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->withoutVite();
});

it('defaults to spanish', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('welcome')
            ->where('locale', 'es')
            ->where('locales', ['es', 'en'])
            ->has('canRegister'));
});

it('switches locale via query and persists it in session', function () {
    $this->get('/?lang=en')->assertSessionHas('locale', 'en');

    $this->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'en'));
});

it('ignores unsupported locales', function () {
    $this->get('/?lang=fr')->assertSessionHas('locale', 'es');

    $this->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'es'));
});

it('uses the locale stored in session', function () {
    $this->withSession(['locale' => 'en'])->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'en'));
});

it('never exposes raw framework translation keys', function () {
    foreach (['es', 'en'] as $locale) {
        App::setLocale($locale);

        foreach (['auth.failed', 'validation.required', 'passwords.reset', 'pagination.previous'] as $key) {
            expect(__($key))->not->toBe($key, "{$locale}: {$key}");
        }
    }
});
