# Rediseño del planeo de día y semana

**Fecha:** 2026-11-19
**Estado:** aprobado

## Intención

Hoy el día (`days` + `day_items`) admite máximo tres ítems con `position` 1–3 y un `anchor` de seis valores cerrados (`wake_up`, `after_meal`, `after_gym`, `after_shower`, `before_sleep`, `no_anchor`). Lo único repetible son `blocks` (día + hora + duración), que son informativos y no generan ítems. La línea de media del día usa `queue_items` (la cola vieja) y solo muestra un título; la biblioteca real es `media_entries`, con estado y progreso, pero sin concepto de sesión.

El rework convierte el día en la secuencia de tareas y obligaciones que hay que cumplir: sin tope, agrupada por momento, con cadenas "después de X", con obligaciones semanales que se repiten y aparecen solas, y con sesiones de media de un toque vinculadas a la biblioteca. La semana pasa a ser el editor del patrón.

## Objetivos

- Lista única del día, sin tope, agrupada por momento; los encadenados se anidan bajo su disparador.
- Reglas semanales editables por día de la semana; una ocurrencia se edita o saltea solo para esa fecha, con "aplicar a todos" explícito.
- Ítem de media vinculado a `MediaEntry`; un toque lo completa y suma progreso.
- Semana = editor del patrón + bandeja de tareas sueltas (`in_week`).

## No objetivos

- Sin cronómetro ni sesiones con tiempo real.
- Sin rachas, puntos, niveles ni logros (invariante existente en tests).
- `/today/queue` (Sorademe, búsqueda externa) queda fuera de alcance, salvo perder la línea de media del dashboard.
- Sin notificaciones ni recordatorios.

## Anti-objetivos

- Que editar una regla reescriba el día en curso sin pedirlo.
- Que recargar el día duplique ocurrencias.
- Que marcar y desmarcar un ítem corrompa o infle el progreso de la biblioteca.

## Restricciones

- Laravel 12 / Inertia v2 / React 19 / Tailwind v4 / Wayfinder / Pest 4.
- La fecha del día se resuelve con `User::localTimezone()`; `days.date` es `date`.
- Tests con SQLite en memoria (`phpunit.xml`); producción con Postgres. Los índices parciales deben funcionar en ambos.
- Tokens Ember existentes (`bg-card`, `border-border`, `text-muted-foreground`, `bg-primary`); sin hex nuevos.

## Enfoque elegido

**A. Reglas + ocurrencias materializadas.** `plan_rules` describe el patrón semanal; al abrir el día se crean las ocurrencias faltantes. Editar una ocurrencia no toca la regla salvo "aplicar a todos".

Alternativas descartadas:

- **Día calculado al vuelo** (reglas + excepciones por fecha): cada lectura mezcla reglas, sueltos y excepciones; ordenar y encadenar es más frágil, y editar una regla muta el día en curso.
- **Una sola tabla** (regla y ocurrencia en la misma fila con `parent_id`): menos tablas, pero semántica autorreferente y "aplicar a todos" sutil.

## Modelo

### `plan_rules` (nueva)

| Columna | Tipo | Notas |
|---|---|---|
| `id` | bigint | |
| `user_id` | FK users | cascade |
| `title` | string(160) | |
| `kind` | string | `obligation` \| `task` \| `media`, default `obligation` |
| `task_id` | FK project_tasks nullable | nullOnDelete |
| `media_entry_id` | FK media_entries nullable | nullOnDelete |
| `weekdays` | json | array de enteros 0–6, 0 = domingo (Carbon `dayOfWeek`) |
| `anchor` | string | los seis `DayItem::ANCHORS`, default `no_anchor` |
| `after_rule_id` | FK plan_rules nullable | nullOnDelete, cadena a otra regla |
| `start_time` | time nullable | |
| `duration_min` | int nullable | |
| `position` | int | orden dentro de su grupo, default 0 |
| `active` | boolean | default true |
| timestamps | | |

### `day_items` (existente) gana

`kind` (default `obligation`), `rule_id` nullable (FK `plan_rules`, nullOnDelete), `after_item_id` nullable (FK `day_items`, nullOnDelete), `start_time` time nullable, `duration_min` int nullable, `media_entry_id` nullable (FK `media_entries`, nullOnDelete), `progress_awarded` smallint default 0.

Conserva `anchor`, `task_id`, `position`, `state` (`pending` \| `done` \| `released`), `closing_note`, `done_at`.

### Se elimina

- Índice único parcial `(day_id, position) WHERE state != 'released'`.
- Validación de app de `position` 1–3 y el tope de tres ítems.
- `days.pick_type`.
- Tabla `blocks`, `BlockController`, sus requests, factory y modelo (migrados a `plan_rules`).

### Se agrega

- Índice único parcial `(day_id, rule_id) WHERE rule_id IS NOT NULL` para idempotencia de la generación.
- Índice simple en `day_items.after_item_id`.

`queue_items` queda intacto.

### Disparador

Un ítem o regla tiene **o bien** `after_item_id` / `after_rule_id` (cadena), **o bien** `anchor` (momento), **o ninguno** (grupo "Sin momento"). Nunca ambos. El disparador debe ser del mismo día, no puede ser el propio ítem y no puede formar ciclos (profundidad máxima 10). Cuando hay cadena, el `anchor` guardado es `no_anchor`: el ítem se renderiza anidado, no en el grupo.

### Estados

`released` pasa a significar **"salteado esta fecha"**: la regla sigue viva y no se regenera esa ocurrencia. El ítem salteado queda visible en gris con "Restaurar". Sus hijos encadenados siguen visibles, anidados bajo él (sin cascada).

## Generación

`PlanDayService::ensure(User $user, string $date): Day`

1. Busca o crea el `Day` por `(user_id, date)`.
2. Si `date` es posterior a hoy (zona del usuario), no materializa y devuelve el día tal cual.
3. Reglas activas cuyo `weekdays` contiene el weekday de la fecha, orden `position, id`.
4. Crea una ocurrencia por regla solo si no existe `(day_id, rule_id)` en cualquier estado (incluido `released`).
5. Segunda pasada: resuelve `after_rule_id` contra las ocurrencias de la fecha. Si la regla destino no está activa o no corre ese weekday, la ocurrencia queda sin cadena.
6. Copia `title`, `kind`, `task_id`, `media_entry_id`, `anchor`, `start_time`, `duration_min`, `position`.
7. Todo dentro de una transacción.

`PlanDayService::preview(User $user, string $date): array` devuelve las reglas del weekday mapeadas en forma de ítem con `id: null` y `preview: true`, sin persistir. Se usa para fechas futuras.

Los ítems sueltos de una fecha futura sí se guardan (`rule_id` null).

## Edición

- `PATCH /today/items/{item}`: `state`, `closing_note` y —para cualquier ítem— `title`, `anchor`, `after_item_id`, `start_time`, `duration_min`. Solo afecta esa fila.
- Con `apply_to_rule=true` se actualizan además la regla y la ocurrencia actual. Requiere que el ítem tenga `rule_id`; si la cadena apunta a un ítem suelto (sin `rule_id`), responde 422. El resto de ocurrencias ya materializadas no se reescriben.
- Saltear: `POST /today/items/{item}/skip` → `released`. Restaurar: `POST /today/items/{item}/restore` → `pending`.
- Ítems sueltos (`rule_id` null) se borran con `DELETE /today/items/{item}`. Una ocurrencia de regla responde 422 y se saltea.
- Alta: `POST /today/items` con `date`, `kind`, `title` o `task_id` o `media_entry_id`, `anchor` o `after_item_id`, `start_time`, `duration_min`, `position`. Para `kind=task` el `title` se copia de la tarea.
- Reordenar dentro del grupo: `PATCH /today/items/{item}/move` con `direction` `up` \| `down`, intercambiando `position` con el hermano más cercano del mismo grupo (mismo día y mismo `anchor` para los de primer nivel; mismo `after_item_id` para los anidados).

## Media de un toque

Al pasar a `done` un ítem `kind=media` con `media_entry_id` y `progress_awarded = 0`:

- unidad `hours`: delta = `max(1, round(duration_min / 60))`; sin `duration_min`, delta = 0.
- cualquier otra unidad (o `progress_unit` null): delta = 1.
- Se aplica con `MediaEntryService::setProgress($entry, $current + $delta)` (ya resuelve clamp al total, `started_at`, `completed`, `finished_at`).
- Se guarda el delta en `progress_awarded`. Desmarcar no resta progreso ni vuelve a acreditar (el ítem se puede volver a marcar sin sumar de nuevo).

Endpoint del selector: `GET /today/media?q=` → JSON con `id`, `title`, `type`, `cover_url`, `progress_current`, `progress_total`, `progress_unit` de hasta 20 obras del usuario.

## Semana (`/today/week`)

Editor del patrón:

- Siete secciones (lunes a domingo) con las reglas ordenadas, su disparador, hora y duración.
- Alta, edición, `toggle` de `active` y "eliminar" = **desactivar** (no borra la regla ni las ocurrencias ya generadas).
- "Repetir también en…" suma días a **la misma regla** (no clona).
- Bandeja de tareas `in_week` para agregar sueltas a una fecha concreta.
- Sin sección de blocks.

Endpoints: `POST /today/week/rules`, `PATCH /today/week/rules/{rule}`, `DELETE /today/week/rules/{rule}` (desactiva), `POST /today/week/rules/{rule}/toggle`. Se conservan `POST /today/week` y `GET /today/week/search`.

## Día (dashboard)

- Secuencia agrupada por momento: Al levantarme / Después de almorzar / Después del gym / Después de bañarme / Antes de dormir / Sin momento.
- Fila: checkbox, título, tipo (proyecto, media con cover, obligación), hora si tiene, duración, "Saltear"/"Restaurar", "Eliminar" (solo sueltos), editar solo ese día, nota de cierre al completar.
- Barra de alta: **+ Tarea / + Obligación / + Media**.
- Se elimina `MediaLine`, el prop `pick`, `pickTypes` y el endpoint `POST /today/pick-type`.

## Mañana (`/today/tomorrow`)

Sobrevive como vista del día siguiente: previsualización de las reglas del weekday (sin marcar) y alta de ítems sueltos para esa fecha. Desaparece el guardado masivo (`POST /today/tomorrow`) que borraba y recreaba el día; `POST /today/tomorrow/{item}/put-today` se conserva, sin tope.

## Migración y datos

1. Crear `plan_rules`.
2. Agregar columnas e índices a `day_items`; quitar el índice parcial viejo y el tope.
3. Copiar `blocks` a `plan_rules` (`weekdays = [weekday]`, `title = label`, `start_time`, `duration_min`, `kind = obligation`, `active`).
4. Borrar `blocks` y `days.pick_type`.
5. `day_items` existentes quedan `kind = obligation`, `rule_id = null`.

Efecto visible del deploy: los blocks actuales pasan a ser ítems reales del día; se pueden desactivar desde Semana.

## Pruebas

- Materialización por weekday, idempotente al recargar; `released` no se regenera.
- Editar una ocurrencia no toca la regla; `apply_to_rule` sí; 422 si la cadena apunta a un suelto.
- Cadenas regla→ocurrencia, rechazo de ciclos, disparador de otro día rechazado.
- Sin tope de ítems.
- Media: +1/+2 según duración, clamp al total, transición de estado, desmarcar no resta ni vuelve a sumar.
- Semana: CRUD de reglas, toggle, unión de días, alta de suelta a una fecha.
- Zona horaria en el borde del día.
- Reemplazo de los invariantes viejos ("no se puede crear un cuarto day_item", "released libera slot"); se conserva el de rachas/puntos.
