<?php

use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->withoutVite();
});

it('renders the containment landing in spanish', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('welcome')
            ->where('canRegister', true)
            ->where('locale', 'es')
            ->where('locales', ['es', 'en']));
});

it('renders the containment landing in english via query', function () {
    $this->get('/?lang=en')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('welcome')
            ->where('locale', 'en'));
});
