<?php

use App\Models\User;
use App\Settings\Enums\UiTheme;

test('appearance page is displayed', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('appearance.edit'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('settings/appearance'));
});

test('theme can be updated', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ember->value]);

    $response = $this->actingAs($user)
        ->from(route('appearance.edit'))
        ->put(route('appearance.update'), ['theme' => UiTheme::Ps3->value]);

    $response->assertSessionHasNoErrors()->assertRedirect(route('appearance.edit'));
    $response->assertCookie('ui_theme', UiTheme::Ps3->value, false);

    expect($user->refresh()->ui_theme)->toBe(UiTheme::Ps3->value);
});

test('invalid theme is rejected', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ember->value]);

    $this->actingAs($user)
        ->from(route('appearance.edit'))
        ->put(route('appearance.update'), ['theme' => 'nintendo-64'])
        ->assertSessionHasErrors('theme')
        ->assertRedirect(route('appearance.edit'));

    expect($user->refresh()->ui_theme)->toBe(UiTheme::Ember->value);
});

test('guests cannot update the theme', function () {
    $this->put(route('appearance.update'), ['theme' => UiTheme::Wii->value])
        ->assertRedirect(route('login'));
});

test('ui theme is shared through inertia', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Metro->value]);

    $this->actingAs($user)
        ->get(route('appearance.edit'))
        ->assertInertia(fn ($page) => $page->where('auth.user.ui_theme', UiTheme::Metro->value));
});

test('authenticated pages prepaint the stored theme', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ps3->value]);

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertSee('data-theme="ps3"', false);
});

test('guests prepaint ember even with a theme cookie', function () {
    $this->withCookie('ui_theme', UiTheme::Wii->value)
        ->get('/login')
        ->assertOk()
        ->assertSee('data-theme="ember"', false);
});

test('a stale theme cookie does not override the stored theme', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ps3->value]);

    $this->withCookie('ui_theme', UiTheme::Wii->value)
        ->actingAs($user)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertSee('data-theme="ps3"', false);
});

test('an invalid stored theme falls back to ember', function () {
    $user = User::factory()->create(['ui_theme' => 'nintendo-64']);

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertSee('data-theme="ember"', false);
});

test('editorial theme can be selected and prepaints', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ember->value]);

    $this->actingAs($user)
        ->put(route('appearance.update'), ['theme' => 'editorial'])
        ->assertSessionHasNoErrors();

    expect($user->refresh()->ui_theme)->toBe('editorial');
    expect(UiTheme::tryFrom('editorial')?->isDark())->toBeFalse();

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertSee('data-theme="editorial"', false);
});

test('w98 theme can be selected and is light', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ember->value]);

    $this->actingAs($user)
        ->put(route('appearance.update'), ['theme' => 'w98'])
        ->assertSessionHasNoErrors();

    expect($user->refresh()->ui_theme)->toBe('w98');
    expect(UiTheme::tryFrom('w98')?->isDark())->toBeFalse();

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertSee('data-theme="w98"', false);
});

test('rack theme can be selected and is dark', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ember->value]);

    $this->actingAs($user)
        ->put(route('appearance.update'), ['theme' => 'rack'])
        ->assertSessionHasNoErrors();

    expect($user->refresh()->ui_theme)->toBe('rack');
    expect(UiTheme::tryFrom('rack')?->isDark())->toBeTrue();

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertSee('data-theme="rack"', false);
});
