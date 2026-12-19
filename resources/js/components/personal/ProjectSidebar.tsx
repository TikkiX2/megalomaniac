import { Link, router } from '@inertiajs/react';
import { FolderKanban, Plus, Layers } from 'lucide-react';
import {
    enumLabel,
    PROJECT_STATUS_LABEL_KEYS,
} from '@/components/personal/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useTranslation } from '@/lib/i18n';
import type { PersonalProject } from '@/types/personal';

interface Props {
    projects: PersonalProject[];
    activeProjectId?: number | null;
    onSelect?: (id: number | null) => void;
    onCreateProject?: () => void;
}

export default function ProjectSidebar({
    projects,
    activeProjectId,
    onSelect,
    onCreateProject,
}: Props) {
    const { t } = useTranslation();
    const handleSelect = (id: number | null) => {
        if (onSelect) {
            onSelect(id);
        } else {
            router.get(
                '/personal/tasks',
                { project_id: id ?? undefined },
                { preserveState: true, replace: true },
            );
        }
    };

    return (
        <div className="flex w-full flex-col gap-3">
            <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                    {t('personal.sidebar.title')}
                </h3>
                <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-muted-foreground hover:text-primary"
                    onClick={onCreateProject}
                >
                    <Plus className="h-4 w-4" />
                </Button>
            </div>

            <button
                onClick={() => handleSelect(null)}
                className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${activeProjectId == null ? 'border-primary/30 bg-primary/10' : 'border-border bg-card hover:bg-accent'}`}
            >
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted">
                    <Layers className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                        {t('personal.sidebar.allTasks')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {t('personal.common.taskCount', {
                            count: projects.reduce(
                                (a, p) => a + (p.tasks_count ?? 0),
                                0,
                            ),
                        })}
                    </p>
                </div>
            </button>

            <div className="flex max-h-[60vh] flex-col gap-2 overflow-auto pr-1">
                {projects.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground italic">
                        {t('personal.sidebar.empty')}
                    </p>
                ) : (
                    projects.map((project) => (
                        <button
                            key={project.id}
                            onClick={() => handleSelect(project.id)}
                            className={`flex flex-col gap-2 rounded-lg border p-3 text-left transition-colors ${activeProjectId === project.id ? 'border-primary/30 bg-primary/10' : 'border-border bg-card hover:bg-accent'}`}
                        >
                            <div className="flex w-full items-start gap-2">
                                <div
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-black text-foreground"
                                    style={{
                                        backgroundColor:
                                            project.color || '#EF4444',
                                    }}
                                >
                                    {project.icon
                                        ? project.icon.slice(0, 2).toUpperCase()
                                        : project.name
                                              .slice(0, 2)
                                              .toUpperCase()}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold">
                                        {project.name}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {enumLabel(
                                            t,
                                            PROJECT_STATUS_LABEL_KEYS,
                                            project.status,
                                        )}
                                    </p>
                                </div>
                                <Badge
                                    variant="outline"
                                    className="shrink-0 text-[10px] font-black"
                                >
                                    {project.tasks_count ?? 0}
                                </Badge>
                            </div>
                            <div className="flex flex-col gap-1">
                                <div className="flex justify-between text-[10px] font-bold text-muted-foreground">
                                    <span>{project.progress}%</span>
                                    <span>
                                        {t('personal.common.taskCount', {
                                            count: project.tasks_count ?? 0,
                                        })}
                                    </span>
                                </div>
                                <Progress
                                    value={project.progress}
                                    className="h-1"
                                />
                            </div>
                            {project.tags && project.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                    {project.tags.slice(0, 3).map((tag) => (
                                        <Badge
                                            key={tag}
                                            variant="secondary"
                                            className="px-1 py-0 text-[9px]"
                                        >
                                            {tag}
                                        </Badge>
                                    ))}
                                </div>
                            )}
                        </button>
                    ))
                )}
            </div>
        </div>
    );
}
