import type { ToolActivity } from '@/types/chat';

export interface ToolGroup {
    name: string;
    count: number;
    failedCount: number;
    running: boolean;
}

export function groupTools(tools: ToolActivity[]): ToolGroup[] {
    const groups = new Map<string, ToolGroup>();

    for (const tool of tools) {
        const existing = groups.get(tool.name);

        if (existing === undefined) {
            groups.set(tool.name, {
                name: tool.name,
                count: 1,
                failedCount: tool.status === 'failed' ? 1 : 0,
                running: tool.status === 'running',
            });

            continue;
        }

        existing.count += 1;
        existing.running = existing.running || tool.status === 'running';

        if (tool.status === 'failed') {
            existing.failedCount += 1;
        }
    }

    return [...groups.values()];
}
