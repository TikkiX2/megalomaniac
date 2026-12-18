<?php

use App\Ai\Enums\AiScope;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
});

it('localizes ai scope labels', function () {
    app()->setLocale('es');
    expect(AiScope::ModuleGym->label())->toBe('Gimnasio');

    app()->setLocale('en');
    expect(AiScope::ModuleGym->label())->toBe('Gym')
        ->and(AiScope::SurfaceFiles->label())->toBe('Files (vision/OCR)');
});

it('localizes settings flash messages', function () {
    app()->setLocale('es');
    expect(__('settings.flash.connection_created'))->toBe('Conexión creada.')
        ->and(__('settings.flash.provider_created'))->toBe('Proveedor creado.');

    app()->setLocale('en');
    expect(__('settings.flash.connection_created'))->toBe('Connection created.')
        ->and(__('settings.flash.provider_created'))->toBe('Provider created.');
});

it('shares localized ai scope labels with the settings page', function () {
    $user = User::factory()->withAiProvider()->create();

    $this->actingAs($user)
        ->get(route('settings.ai.edit', ['lang' => 'en']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/ai')
            ->where('scopes.6.label', 'Files (vision/OCR)')
            ->where('scopes.7.label', 'Gym')
            ->where('module_labels.gym', 'Gym'));
});

it('localizes the connector catalog in settings connections', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('connections.index', ['lang' => 'en']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/connections')
            ->where('catalog', function ($catalog) {
                $github = collect($catalog)->firstWhere('kind', 'github');

                return $github['description'] === 'Repositories, issues, pull requests, Actions and notifications.'
                    && $github['group'] === 'Dev'
                    && collect($github['auth_fields'])->firstWhere('name', 'token')['label'] === 'Personal access token';
            }));
});
