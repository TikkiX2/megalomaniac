<?php

use App\Models\Project;
use App\Models\ProjectTask;
use App\Models\User;
use App\Services\Today\TaskFilterService;

test('tasks encuentra tareas del pool y devuelve su proyecto', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    $proyecto = Project::factory()->create([
        'user_id' => $user->id,
        'name' => 'Casa',
        'type' => 'personal',
        'color' => '#EF4444',
    ]);
    $enPool = ProjectTask::factory()->create([
        'user_id' => $user->id,
        'project_id' => $proyecto->id,
        'title' => 'Lavar ropa',
        'in_week' => true,
    ]);
    ProjectTask::factory()->create(['user_id' => $user->id, 'project_id' => null, 'title' => 'Comprar pan']);

    $respuesta = $this->getJson('/today/tasks?q=lavar')->assertOk();

    $respuesta->assertJsonCount(1)->assertJsonFragment([
        'id' => $enPool->id,
        'title' => 'Lavar ropa',
        'project' => ['id' => $proyecto->id, 'name' => 'Casa', 'color' => '#EF4444'],
    ]);

    // Sin `q` matchea todo lo pendiente del usuario.
    $this->getJson('/today/tasks')->assertOk()->assertJsonCount(2);
});

test('tasks excluye tareas ajenas, hechas y archivadas', function () {
    $otro = User::factory()->create();
    $user = User::factory()->create();
    $this->actingAs($user);

    ProjectTask::factory()->create(['user_id' => $user->id, 'project_id' => null, 'title' => 'Lavar propia']);
    ProjectTask::factory()->create(['user_id' => $otro->id, 'project_id' => null, 'title' => 'Lavar ajena']);
    ProjectTask::factory()->create(['user_id' => $user->id, 'project_id' => null, 'title' => 'Lavar hecha', 'is_done' => true]);
    ProjectTask::factory()->create(['user_id' => $user->id, 'project_id' => null, 'title' => 'Lavar archivada', 'archived_at' => now()]);

    $titles = collect($this->getJson('/today/tasks?q=lavar')->assertOk()->json())->pluck('title')->all();

    expect($titles)->toBe(['Lavar propia']);
});

test('tasks ignora los filtros guardados de la bandeja', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    $proyectoFiltrado = Project::factory()->create(['user_id' => $user->id, 'name' => 'Otra', 'type' => 'personal']);
    $proyecto = Project::factory()->create(['user_id' => $user->id, 'name' => 'Casa', 'type' => 'personal']);
    $tarea = ProjectTask::factory()->create([
        'user_id' => $user->id,
        'project_id' => $proyecto->id,
        'title' => 'Lavar ropa',
        'priority' => 'Normal',
    ]);

    app(TaskFilterService::class)->remember($user->id, 'week', [
        'project_id' => $proyectoFiltrado->id,
        'priority' => 'Urgent',
    ]);

    $this->getJson('/today/tasks?q=lavar')
        ->assertOk()
        ->assertJsonFragment(['id' => $tarea->id, 'title' => 'Lavar ropa']);
});
