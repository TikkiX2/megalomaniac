# Módulo Hoy / Semana

Páginas: `fitness/dashboard.tsx` (`/today` y `/dashboard`, ambos por `TodayController@index`), `today/Week.tsx` (`/today/week`, tablero lunes→domingo). `today/Index.tsx` es código muerto: ninguna ruta lo renderiza.
Componentes: `components/today/` (secuencia, diálogo, patrón) y `components/today/week/` (tablero, rail, drawers, arrastre).

Modelos: `Day`, `DayItem`, `PlanRule`, `ProjectTask`.

## Payload de la semana

`GET /today/week` (`WeekController@index`) agrega al payload anterior tres bloques:

| Clave | Forma |
|---|---|
| `week` | `{ start, end, label, previous, next, is_current }` — fechas `Y-m-d`, extremos lunes/domingo; `previous`/`next` ya normalizados a lunes. |
| `days` | 7 entradas lunes→domingo: `{ date, weekday, label, is_today, is_past, is_future, items, preview, materialized_rule_ids, load }`. |
| `pool[].scheduled_dates` | Fechas de la semana mostrada en que la tarea tiene un `DayItem` **no liberado** (`state != 'released'`): pendiente o hecho. Una ocurrencia salteada (`released`) ocupa el día pero no cuenta como programada. |

- `weekday` usa la convención de Carbon (0 = domingo), igual que `PlanRule.weekdays`; el orden del array es lunes→domingo.
- `items` es la secuencia real (`DayPayloadService::for`); `preview` son las reglas activas del weekday que todavía no están materializadas (`rule_id` ausente de `materialized_rule_ids`).
- `load` = ítems + previsiones y minutos de ambos; el tablero lo pinta contra 8 h (`loadPercent`), pero si el día no tiene minutos cae a `items / 7`.
- `?week=Y-m-d` normaliza cualquier día al lunes de esa semana y rechaza fechas inexistentes (cae en la semana actual). Navegar **no escribe**: solo hoy pasa por `PlanDayService::ensure()`; los demás días leen la fila existente (si la hay) y calculan la vista previa. `WeekBoardTest` cubre la navegación a una semana pasada y a una semana futura sin filas nuevas.
- `pool.scheduled_dates` se resuelve en dos consultas (tareas del pool + fechas de esas tareas) acotadas a la semana y al usuario, sin N+1 ni mezcla con ítems de otra cuenta.
- Volver a planificar una tarea liberada está permitido: no hay unicidad por día + tarea, así que puede quedar una segunda fila pendiente en ese mismo día junto a la liberada.

## Mover ítems entre días

`PATCH /today/items/{item}/schedule` (`today.items.schedule`, `ScheduleDayItemRequest`):

```json
{ "date": "2026-11-24", "anchor": "after_meal", "position": 2 }
```

- `date` obligatorio (`Y-m-d`), `anchor` obligatorio (uno de `DayItem::ANCHORS`), `position` opcional (entero ≥ 0).
- Responde `{ ok: true, item: { id, date, anchor, position } }`. El ítem ajeno responde 404 antes de validar.
- Es la única ruta de escritura nueva: el frontend no reordena ni calcula posiciones por su cuenta.
- Mover de día o cambiar de ancla limpia el `after_item_id` del propio ítem y renumera los grupos de origen y destino.
- **Padre que cambia de día:** los hijos directos se quedan en el día de origen y solo pierden el puntero al padre (`after_item_id = null`), así siguen siendo editables. Un cambio de ancla dentro del mismo día **no** desprende a los hijos; siguen colgando del padre.
- **Ocurrencia de regla entre días: rechazada con 422** (`PlanItemService::RULE_CROSS_DAY_MESSAGE`). Una ocurrencia materializada no cambia de día porque `ensure()` la duplicaría en el destino; se edita desde la plantilla o se saltea. Dentro del mismo día sí puede cambiar de ancla/posición. El rechazo se valida antes de crear el día destino, así que un 422 no deja filas nuevas.

Programar una tarea del pool usa `POST /today/items` con `{ date, kind: 'task', task_id, anchor: 'no_anchor' }`; no pasa por el endpoint de schedule.

## Modos Planificar / Plantilla

`WeekHeader` alterna `view` en cliente (no toca la URL):

- **Planificar** (`plan`): tablero de 7 columnas con `items` + `preview` por día; el rail del pool lista las tareas de la semana y el botón de cada día abre el drawer.
- **Plantilla** (`template`): el `WeekPattern` existente sobre `weekdays`/`rules` — alta, edición, desactivación (`DELETE` no borra: pone `active = false`) y toggle de reglas. El rediseño es de layout: la semántica de reglas no cambió.

Solo **Planificar** monta el rail/resumen del pool y puede abrir el drawer del pool (filtros, búsqueda de candidatas, alta y baja) y el drawer del día. **Plantilla** no expone pool ni drawers: es únicamente el tablero de reglas. Limpiar filtros conserva la semana activa.

## Arrastrar y su reemplazo

El arrastre usa `@dnd-kit` (`DndContext` + sensores de puntero y teclado):

- Tarea del pool → columna: `POST /today/items` (queda programada con ancla `no_anchor`).
- Ítem de día → otra columna: `PATCH .../schedule`; soltarlo en su propio día (o una tarea del pool en una fecha donde ya está programada) solo avisa, sin escribir.
- Soltar fuera de un día no escribe y avisa (“Soltaste fuera de un día”).
- Un fallo de red o del server (5xx) en un arrastre deja el aviso con **Reintentar**, que repite el mismo movimiento. Un 4xx es una decisión del server —el 422 al mover una ocurrencia de regla entre días— y solo muestra el mensaje, sin reintento. Los errores del menú “Mover a…” se muestran dentro del panel, sin reintento. El drawer del pool tiene su propio reintento de agregar/sacar, independiente de este banner y sin distinguir 4xx de 5xx.

El arrastre es opcional: cada ítem y cada tarea del pool tiene **“Mover a…”** (`WeekMoveMenu`) con selector de día y botones. Es el camino de teclado y el único fiable en móvil, donde el drag pelea con el snap horizontal. Los días que el server rechazaría aparecen deshabilitados y rotulados: el día actual de un ítem (“(actual)”), una fecha donde la tarea ya está programada (“(ya programada)”) y, en una ocurrencia de regla, **todos los demás días** (“(viene de una regla)”), que solo puede cambiar de ancla dentro de su día.

## Drawer del día

Abrir una columna (o un ítem) monta `WeekDayDrawer` con el día completo: el mismo `DaySequence` de Hoy con las mismas acciones (`items.update`, `skip`, `restore`, `move`, `destroy`, alta con ancla preseleccionada). El día se deriva de `days`, así que cada escritura refresca la secuencia sin cerrar el drawer ni duplicar estado local (`DAY_WRITE_PROPS = ['days', 'pool']`). Un edit con `apply_to_rule` también refresca `weekdays`/`rules`. El drawer es modal: navegar de semana lo desmonta.

## Timeline de Hoy

`DaySequence` pinta siempre los seis momentos, incluso vacíos: `wake_up`, `after_meal`, `after_gym`, `after_shower`, `before_sleep`, `no_anchor` (cada tramo ofrece “+ Agregar” con su ancla ya elegida). Los ítems con `after_item_id` se anidan bajo su disparador; los que apuntan a un ítem ausente se tratan como raíz.

El marcador “Ahora” (`TimelineNow`) solo aparece donde se pasa `showNow`, y hoy eso es únicamente el panel de Hoy (`TodayPanel`); el drawer del día del tablero —incluido el de hoy— y la vista de mañana no lo pasan. Cuando está activo, se coloca antes del pendiente **raíz** con `start_time` válido y hora futura más temprana; si no hay ninguno, abre la secuencia en el primer tramo. No considera hijos anidados ni ítems sin hora.

## Responsive

- `2xl` (≥1536px): 7 columnas fijas (`2xl:grid-cols-7`) y el rail del pool a la derecha (`2xl:w-80`).
- Por debajo: el tablero es un carril con `snap-x snap-mandatory` y columnas de 86 % (46 % desde `sm`). El rail del pool **sigue montado a ancho completo debajo del tablero**; además, una barra de resumen sobre el carril abre el drawer del pool (lateral en escritorio, hoja inferior en móvil), que concentra filtros, búsqueda, candidatas y bajas. El drawer es una superficie extra, no el reemplazo del rail.
- Controles táctiles de 44 px que se compactan en `2xl`; iconos y hints se ocultan donde no caben.

## Verificación

```bash
php artisan wayfinder:generate --with-form
php artisan test --compact tests/Feature/Today tests/Unit
npm run types && npm run build
```

`WeekBoardTest` cubre el payload, la navegación sin escrituras, la vista previa y las fechas del pool; `DayItemScheduleTest` cubre el endpoint, el rechazo 422 de ocurrencias de regla y el desprendimiento de hijos al cambiar de día.
