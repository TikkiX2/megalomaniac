<?php

use App\Models\Project;
use App\Models\ProjectTask;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function taskApiToken(User $user): string
{
    return $user->createToken('api-token')->plainTextToken;
}

it('marks a personal task done when the API moves it to postponed', function () {
    $user = User::factory()->create();
    $task = ProjectTask::factory()->create([
        'user_id' => $user->id,
        'project_id' => null,
        'status' => 'Pending',
        'is_done' => false,
    ]);

    $this->withHeader('Authorization', 'Bearer '.taskApiToken($user))
        ->patchJson("/api/v1/personal/tasks/{$task->id}", [
            'title' => $task->title,
            'status' => 'Postponed',
        ])
        ->assertOk();

    expect($task->fresh()->status)->toBe('Postponed')
        ->and($task->fresh()->is_done)->toBeTrue();
});

it('marks a freelance task done when the API moves it to cancelled', function () {
    $user = User::factory()->create();
    $project = Project::factory()->create(['user_id' => $user->id, 'type' => 'freelance']);
    $task = ProjectTask::factory()->create([
        'user_id' => $user->id,
        'project_id' => $project->id,
        'status' => 'To Do',
        'is_done' => false,
    ]);

    $this->withHeader('Authorization', 'Bearer '.taskApiToken($user))
        ->patchJson("/api/v1/freelance/tasks/{$task->id}", [
            'project_id' => $project->id,
            'title' => $task->title,
            'status' => 'Cancelled',
        ])
        ->assertOk();

    expect($task->fresh()->status)->toBe('Cancelled')
        ->and($task->fresh()->is_done)->toBeTrue();
});
