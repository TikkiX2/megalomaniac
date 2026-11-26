# Proyectos: estado Pospuesto (freelance) y filtro múltiple (personal) — Diseño

> Fecha: 2026-11-25 · Estado: pendiente de aprobación · Alcance: módulo Proyectos (Personal y Freelance)

## Intención

1. Añadir **Pospuesto** (`postponed`) a los estados de proyecto freelance. Es **pseudo-finalizado**: no cuenta como activo ni como completado, igual que Cancelado.
2. Añadir en la página de **Proyectos Personales** un filtro de estado **múltiple**, seleccionado por defecto `in_progress`, con opción "Todos" y URL compartible.

Cancelado ya existe (`cancelled`); no se duplica.

## Objetivos

- `postponed` disponible en el formulario de proyecto freelance, visible en sus badges, aceptado por la validación web/API/MCP.
- `Project::scopeActive()` sigue devolviendo `pending`, `in_progress` y `maintenance`; `postponed` queda fuera y tampoco entra en `completed`.
- Filtro personal multiestado (`?status[]=in_progress`), por defecto solo `in_progress`.
- Una sola definición de estados por lenguaje: enum PHP + módulo TS compartido.

## No objetivos

- No hay cambio de esquema: `projects.status` sigue siendo string.
- Pospuesto no se ofrece en los formularios de proyectos personales.
- No se toca el filtro del índice freelance (hoy no tiene control visible).
- No hay transiciones automáticas ni fechas de reprogramación.

## Enfoque elegido (A)

Fuente única de estados. Se descartó B (añadir strings sueltos) porque perpetúa la divergencia actual: el diálogo de creación personal no ofrece Mantenimiento, el índice freelance tiene un filtro en React que nunca se pinta, y cada estado nuevo obliga a tocar 6+ listas.

## Definición de estados

`App\Projects\Enums\ProjectStatus` (backed string), siguiendo el patrón de `app/Health/Enums`:

| Caso | value | label | color | ¿activo? |
|---|---|---|---|---|
| Pending | `pending` | Pendiente | amber | sí |
| InProgress | `in_progress` | En Progreso | primary | sí |
| Completed | `completed` | Completado | emerald | no (completado) |
| Cancelled | `cancelled` | Cancelado | rose | no |
| Maintenance | `maintenance` | Mantenimiento | violet | sí |
| Postponed | `postponed` | Pospuesto | sky | no |

- Métodos: `label()`, `color()`, `isActive()`, `isCompleted()`, `isPseudoFinal()` (Cancelled o Postponed).
- `active`, `archived` se mantienen como valores legacy aceptados por validación, sin caso en el enum ni en la UI.

Módulo TS `resources/js/lib/project-status.ts`: misma tabla con `value/label/color`, helpers `projectStatusLabel()` y `projectStatusColorClasses()`.

## Backend

- `Project::scopeActive()` usa los valores activos del enum.
- Validaciones de proyecto (Personal Store/Update, Freelance ProjectController store/update, API StoreProjectRequest/StorePersonalProjectRequest) usan `Rule::enum(ProjectStatus::class)` o `Rule::in(ProjectStatus::values())`.
- MCP `PersonalProjectWriteTool`: descripción actualizada con los valores nuevos (sin validación estricta, como hoy).

## Filtro de Proyectos Personales

- `PersonalProjectController@index`: lee `status` como array. Sin parámetro ⇒ `['in_progress']`. `['all']` ⇒ sin filtro. Valores inválidos se descartan; si la intersección queda vacía ⇒ sin filtro.
- `whereIn('status', $statuses)`. `filters.status` se envía como array a Inertia; la paginación conserva la query.
- UI en `personal/projects/Index.tsx`: desplegable con `DropdownMenuCheckboxItem` (patrón ya usado en `SourceModeMenu`), trigger "Estado: …" con el resumen, acción "Todos". Al desmarcar el último estado se envía `all`. La búsqueda preserva la selección.

## Frontend

- Reemplazar los mapas duplicados de labels/colores en Index/Form/Show de Personal y Freelance por el módulo TS.
- Formularios personales: Pending, InProgress, Completed, Cancelled, Maintenance.
- Formularios/índice/show freelance: los cinco anteriores más Postponed.
- Badge de Pospuesto con color sky.

## Tests

- Enum: labels, colores y `activeValues()`.
- `scopeActive` excluye `postponed`; `completed` no lo incluye.
- Freelance store/update acepta `postponed` y rechaza un valor inventado.
- Índice personal: sin query ⇒ solo `in_progress`; array múltiple; `all`; valores inválidos; búsqueda combinada.
- Suite completa verde, `tsc`, ESLint sin errores nuevos y build.

## Riesgos

- Proyectos existentes con `status = 'active'`/`'archived'`: siguen siendo válidos; el filtro por defecto los oculta, "Todos" los muestra.
- El filtro por defecto cambia lo que se ve al entrar: pending/completed quedan ocultos hasta cambiarlo. Es lo pedido.
- Usuarios con API/MCP pueden seguir enviando cualquier string en MCP; solo la API valida.
