import type { ThemeDefinition, ThemeId } from './types';

export const DEFAULT_THEME: ThemeId = 'ember';

export const THEMES: ThemeDefinition[] = [
    {
        id: 'ember',
        label: 'Ember',
        description: 'El panel clásico con sidebar y acentos rojos.',
        accent: '#ef4444',
        scheme: 'dark',
        preview: { background: '#1c0f0f', card: '#2b1a1a', accent: '#ef4444' },
    },
    {
        id: 'ps3',
        label: 'XMB',
        description: 'Consola: rail horizontal de áreas y oleada.',
        accent: '#7cc8ff',
        scheme: 'dark',
        preview: { background: '#05070a', card: '#0e141c', accent: '#7cc8ff' },
    },
    {
        id: 'wii',
        label: 'Wii Menu',
        description: 'Canales claros en una grilla suave.',
        accent: '#0b6f9e',
        scheme: 'light',
        preview: { background: '#eaf4fa', card: '#ffffff', accent: '#0b6f9e' },
    },
    {
        id: 'metro',
        label: 'Metro',
        description: 'Tiles y panorama horizontal con acento cian.',
        accent: '#00b7c3',
        scheme: 'dark',
        preview: { background: '#0b0b0b', card: '#1f1f1f', accent: '#00b7c3' },
    },
    {
        id: 'editorial',
        label: 'Revista',
        description: 'Papel, tinta y portada editorial.',
        accent: '#b42318',
        scheme: 'light',
        preview: { background: '#f4f0e6', card: '#fbf8f0', accent: '#b42318' },
        previewStyle: 'editorial',
    },
    {
        id: 'w98',
        label: 'Escritorio 98',
        description: 'Ventanas grises, bisel y barra de tareas.',
        accent: '#000080',
        scheme: 'light',
        preview: { background: '#008080', card: '#c0c0c0', accent: '#000080' },
        previewStyle: 'w98',
    },
    {
        id: 'rack',
        label: 'Rack',
        description: 'Panel de rack analógico con LED y ámbar.',
        accent: '#e8a33d',
        scheme: 'dark',
        preview: { background: '#1a1a1c', card: '#232326', accent: '#e8a33d' },
        previewStyle: 'rack',
    },
];

export function isThemeId(value: string): value is ThemeId {
    return THEMES.some((theme) => theme.id === value);
}
