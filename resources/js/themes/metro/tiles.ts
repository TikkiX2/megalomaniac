export type MetroTileSize = 'sm' | 'wide' | 'tall' | 'lg';

const sizes: Record<string, MetroTileSize> = {
    '/dashboard': 'lg',
    '/today': 'wide',
    '/fitness/gym': 'wide',
    '/personal/projects': 'wide',
    '/diario': 'tall',
    '/multimedia': 'wide',
    '/ai/chat': 'tall',
    '/finance/dashboard': 'wide',
    '/health': 'tall',
};

export function tileSize(href: string): MetroTileSize {
    return sizes[href.split('?')[0]] ?? 'sm';
}

export const tileClass: Record<MetroTileSize, string> = {
    sm: 'col-span-1 row-span-1',
    wide: 'col-span-2 row-span-1',
    tall: 'col-span-1 row-span-2',
    lg: 'col-span-2 row-span-2',
};
