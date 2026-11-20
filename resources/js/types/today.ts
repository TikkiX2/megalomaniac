export interface ProjectBrief {
    id: number;
    name: string;
    color: string | null;
}

export interface TaskRow {
    id: number;
    title: string;
    project: ProjectBrief | null;
}

export type PlanItemKind = 'obligation' | 'task' | 'media';

export type PlanItemState = 'pending' | 'done' | 'released';

export interface PlanItemTask {
    id: number;
    title: string;
}

export interface PlanItemMedia {
    id: number;
    title: string;
    type: string;
    cover_url: string | null;
    progress_current: number;
    progress_total: number | null;
    progress_unit: string | null;
}

/** Fila del día tal como la arma `TodayController@index`. */
export interface PlanItem {
    id: number;
    title: string;
    kind: PlanItemKind;
    anchor: string;
    position: number;
    state: PlanItemState;
    closing_note: string | null;
    done_at: string | null;
    rule_id: number | null;
    after_item_id: number | null;
    start_time: string | null;
    duration_min: number | null;
    progress_awarded: number;
    task: PlanItemTask | null;
    project: ProjectBrief | null;
    media: PlanItemMedia | null;
}

export interface DayPayload {
    id: number;
    date: string;
    items: PlanItem[];
}

export interface RoutinePayload {
    id: number;
    name: string;
    focus: string | null;
}

/** Resultado de `GET /today/media?q=`. */
export interface MediaOption {
    id: number;
    title: string;
    type: string;
    cover_url: string | null;
    progress_current: number;
    progress_total: number | null;
    progress_unit: string | null;
}

/** Resultado de `GET /today/week/search?q=`. */
export interface TaskSearchResult {
    id: number;
    title: string;
    project: ProjectBrief | null;
}

/** Regla del patrón semanal tal como la arma `WeekController@index`. */
export interface PlanRule {
    id: number;
    title: string;
    kind: PlanItemKind;
    weekdays: number[];
    anchor: string;
    after_rule_id: number | null;
    start_time: string | null;
    duration_min: number | null;
    position: number;
    active: boolean;
    task: PlanItemTask | null;
    media: MediaOption | null;
}

/** Sección de un día de la semana con sus reglas ya ordenadas. */
export interface WeekdayPattern {
    weekday: number;
    label: string;
    rules: PlanRule[];
}

/** Regla proyectada a la fecha por `PlanDayService::preview` (sin persistir). */
export interface PlanPreviewRule {
    rule_id: number;
    title: string;
    kind: PlanItemKind;
    anchor: string;
    after_rule_id: number | null;
    start_time: string | null;
    duration_min: number | null;
    position: number;
    task: PlanItemTask | null;
    media: MediaOption | null;
}

/** Vista previa de las reglas que aplicarían a una fecha. */
export interface DayPreview {
    date: string;
    rules: PlanPreviewRule[];
}

/** Rango de la semana mostrada, tal como lo arma `WeekController@index`. */
export interface WeekSummary {
    start: string;
    end: string;
    label: string;
    previous: string;
    next: string;
    is_current: boolean;
}

/**
 * Columna del tablero semanal. `days` llega ordenado lunes→domingo, pero
 * `weekday` conserva la convención de Carbon (0 = domingo), igual que
 * `PlanRule.weekdays`.
 */
export interface WeekBoardDay {
    date: string;
    weekday: number;
    label: string;
    is_today: boolean;
    is_past: boolean;
    is_future: boolean;
    items: PlanItem[];
    preview: PlanPreviewRule[];
    materialized_rule_ids: number[];
    load: {
        items: number;
        minutes: number;
    };
}

/** Tarea del pool semanal con las fechas de la semana en que ya está programada. */
export interface WeekPoolTask extends TaskRow {
    scheduled_dates: string[];
}

/**
 * Props de `today/Week`: navegación y tablero, pool con sus candidatas,
 * filtros del pool y plantilla de reglas.
 */
export interface WeekBoardProps {
    week: WeekSummary;
    days: WeekBoardDay[];
    pool: WeekPoolTask[];
    overloaded: boolean;
    candidates: TaskRow[];
    projects: FilterOption[];
    availableTags: string[];
    filters: ActiveFilters;
    limit: number;
    hasMoreCandidates: boolean;
    weekdays: WeekdayPattern[];
    rules: PlanRule[];
}

export interface ActiveFilters {
    project_id?: number;
    priority?: string;
    status?: string;
    tag?: string;
    type?: string;
}

export interface FilterOption {
    id: number;
    name: string;
    type: string;
}
