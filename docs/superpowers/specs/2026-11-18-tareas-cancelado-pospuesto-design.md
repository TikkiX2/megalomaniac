# Tareas: estados Cancelado y Pospuesto — Diseño

> Fecha: 2026-11-18 · Estado: pendiente de aprobación · Alcance: tableros Personal y Freelance

## Intención

Añadir dos estados más al ciclo de vida de una tarea: **Cancelado** y **Pospuesto**. Ambos funcionan como "pseudo finalizado": la tarea deja de estar activa (sale de Hoy, Semana, archivador de pendientes y dashboards) **y también suma al % de avance del proyecto**, igual que Hecho. No son estados nuevos de datos: el flag existente `is_done` ya expresa exactamente esa semántica.

## Objetivos

- `Cancelled` ("Cancelado") y `Postponed` ("Pospuesto") existen por defecto en los tableros Personal y Freelance, tanto futuros como existentes.
- Las tareas en esas columnas quedan marcadas `is_done = true`: salen de pendientes y suman al progreso.
- La UI de Personal deja de hardcodear los estados y ofrece las columnas reales del tablero.

## No objetivos

- No se añade un tercer valor de estado ni un flag `is_closed`/`state`: `is_done` cubre la decisión tomada.
- No hay fecha de reprogramación para Pospuesto ni recordatorios automáticos.
- No se tocan los estados de proyectos, presupuestos ni citas de salud.

## Enfoque elegido (A)

Columnas por defecto + backfill. Se descartaron:

- **B. Solo tableros nuevos:** obliga a crear las columnas a mano en cada proyecto existente y deja los desplegables hardcodeados sin ofrecerlas.
- **C. Solo arreglar la UI:** no cumple "necesito estos estados"; seguiría dependiendo de configuración manual por tablero.

## Modelo de datos

Sin migración de esquema. Solo filas nuevas en `task_board_columns`:

| key | label | color | is_done | posición |
|---|---|---|---|---|
| `Cancelled` | Cancelado | `rose` | `true` | después de Done |
| `Postponed` | Pospuesto | `violet` | `true` | después de Cancelado |

- Mismas keys y labels en ambos tipos de tablero.
- `sort_order` se calcula como `max + 1` dentro de cada scope (`user_id` + `project_id`).
- La migración es idempotente: inserta solo si falta la key en el scope (índice único `user_id, project_id, key`).
- `down()` mueve las tareas de esas dos keys a `Done` (manteniendo `is_done = true`) y luego elimina las columnas.

## Backend

- `TaskBoardColumnService::PERSONAL_DEFAULTS` y `FREELANCE_DEFAULTS` incluyen las dos columnas nuevas. `seedFor`, `defaultColumnsFor`, `defaultsForType` y `ProjectTypeService` las heredan sin cambios.
- `propagateIsDone`, `ensureColumnForScope` y `TaskService` no necesitan cambios: ya copian `is_done` desde la columna.
- `Project::getProgressAttribute`, `scopePending`, hoy/semana y dashboards ya filtran por `is_done`, así que el comportamiento pedido sale solo.
- Migración de backfill: recorre los scopes existentes (`task_board_columns` + set default de cada usuario) y añade las dos filas que falten.

## Frontend (Personal)

- `pages/personal/tasks/Index.tsx`: el select de Estado de "Nueva Tarea" usa `boardColumns` en vez de `<SelectItem>` hardcodeados; el valor inicial es la primera columna.
- `PersonalTaskController@show` pasa `boardColumns` (columnas del proyecto o del usuario) y `pages/personal/tasks/Show.tsx` pinta el select dinámico.
- `components/personal/TaskFilters.tsx`: recibe `columns` y renderiza el filtro de estado desde las columnas.
- `TaskTable` / `TaskList` / `TaskTimeline`: el check, tachado y color de "cerrada" usan `task.is_done`; se eliminan los arrays `['Done', 'Completada', 'Completed']`. El toggle sigue enviando `Done`/`Pending`, que existen en todos los tableros.
- `TaskTable`: estilos de badge para `Cancelled` (rose) y `Postponed` (violet).
- `ColumnManager`: se añade `rose` a `COLUMN_COLORS` y a los mapas de punto/acento para que el color se pueda elegir y renderizar.
- Freelance no requiere cambios de UI: `TaskBoard` y `TaskDetailDialog` ya son dinámicos.

## Tests

- Actualizar `TaskBoardColumnServiceTest` y `ProjectColumnSeedTest` a 5 columnas por defecto y comprobar `is_done` de las nuevas.
- Nuevo test: una tarea en `Cancelled`/`Postponed` no aparece en `scopePending` y sí suma en `Project::progress`.
- Nuevo test de la migración de backfill (scopes existentes sin duplicar).
- CRUD de columnas y drag & drop existentes deben seguir verdes.
- `vendor/bin/pint --dirty`, `npx tsc --noEmit`, `npx eslint`, `npm run build`.

## Riesgos

- Tableros con columnas extra: el backfill añade las dos al final, sin reordenar las existentes.
- Tests que asumen 3 columnas o posiciones fijas (`sort_order`) hay que ajustarlos.
- `complete()` elige la primera columna `is_done`, que sigue siendo `Done` porque las nuevas van al final.
