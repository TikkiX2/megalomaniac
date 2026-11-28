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
    $response->assertCookie('ui_theme', UiTheme::Ps3->value);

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
