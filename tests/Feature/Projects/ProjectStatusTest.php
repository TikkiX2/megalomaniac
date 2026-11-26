<?php

use App\Models\Project;
use App\Models\User;
use App\Projects\Enums\ProjectStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('defines labels, colors and active states', function () {
    expect(ProjectStatus::Postponed->label())->toBe('Pospuesto')
        ->and(ProjectStatus::Postponed->color())->toBe('sky')
        ->and(ProjectStatus::Postponed->isActive())->toBeFalse()
        ->and(ProjectStatus::Postponed->isCompleted())->toBeFalse()
        ->and(ProjectStatus::Postponed->isPseudoFinal())->toBeTrue()
        ->and(ProjectStatus::activeValues())->toBe(['pending', 'in_progress', 'maintenance'])
        ->and(ProjectStatus::personalValues())->toBe(['pending', 'in_progress', 'completed', 'cancelled', 'maintenance', 'postponed'])
        ->and(ProjectStatus::freelanceValues())->toBe(['pending', 'in_progress', 'completed', 'cancelled', 'maintenance', 'postponed']);
});

it('excludes postponed projects from the active scope', function () {
    $user = User::factory()->create();

    $active = Project::factory()->create(['user_id' => $user->id, 'type' => 'personal', 'status' => 'in_progress']);
    Project::factory()->create(['user_id' => $user->id, 'type' => 'personal', 'status' => 'postponed']);
    Project::factory()->create(['user_id' => $user->id, 'type' => 'personal', 'status' => 'cancelled']);

    expect(Project::where('user_id', $user->id)->active()->pluck('id')->all())->toBe([$active->id]);
});
