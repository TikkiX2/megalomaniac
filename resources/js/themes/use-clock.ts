import { useEffect, useState } from 'react';

export function useClock(): string {
    const [now, setNow] = useState<Date | null>(null);

    useEffect(() => {
        const update = (): void => setNow(new Date());
        const timeout = window.setTimeout(update, 0);
        const interval = window.setInterval(update, 30_000);

        return () => {
            window.clearTimeout(timeout);
            window.clearInterval(interval);
        };
    }, []);

    if (!now) {
        return '';
    }

    return new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
    }).format(now);
}
