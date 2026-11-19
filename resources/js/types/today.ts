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
