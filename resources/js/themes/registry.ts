import type { ThemeDefinition, ThemeId } from './types';

export const DEFAULT_THEME: ThemeId = 'ember';

export const THEMES: ThemeDefinition[] = [
    {
        id: 'ember',
        labelKey: 'settings.themes.ember.label',
        descriptionKey: 'settings.themes.ember.description',
        accent: '#ef4444',
        scheme: 'dark',
        preview: { background: '#1c0f0f', card: '#2b1a1a', accent: '#ef4444' },
    },
    {
        id: 'ps3',
        labelKey: 'settings.themes.ps3.label',
        descriptionKey: 'settings.themes.ps3.description',
        accent: '#7cc8ff',
        scheme: 'dark',
        preview: { background: '#05070a', card: '#0e141c', accent: '#7cc8ff' },
    },
    {
        id: 'wii',
        labelKey: 'settings.themes.wii.label',
        descriptionKey: 'settings.themes.wii.description',
        accent: '#0b6f9e',
        scheme: 'light',
        preview: { background: '#eaf4fa', card: '#ffffff', accent: '#0b6f9e' },
    },
    {
        id: 'metro',
        labelKey: 'settings.themes.metro.label',
        descriptionKey: 'settings.themes.metro.description',
        accent: '#00b7c3',
        scheme: 'dark',
        preview: { background: '#0b0b0b', card: '#1f1f1f', accent: '#00b7c3' },
    },
    {
        id: 'editorial',
        labelKey: 'settings.themes.editorial.label',
        descriptionKey: 'settings.themes.editorial.description',
        accent: '#b42318',
        scheme: 'light',
        preview: { background: '#f4f0e6', card: '#fbf8f0', accent: '#b42318' },
        previewStyle: 'editorial',
    },
    {
        id: 'w98',
        labelKey: 'settings.themes.w98.label',
        descriptionKey: 'settings.themes.w98.description',
        accent: '#000080',
        scheme: 'light',
        preview: { background: '#008080', card: '#c0c0c0', accent: '#000080' },
        previewStyle: 'w98',
    },
    {
        id: 'rack',
        labelKey: 'settings.themes.rack.label',
        descriptionKey: 'settings.themes.rack.description',
        accent: '#e8a33d',
        scheme: 'dark',
        preview: { background: '#1a1a1c', card: '#232326', accent: '#e8a33d' },
        previewStyle: 'rack',
    },
];

export function isThemeId(value: string): value is ThemeId {
    return THEMES.some((theme) => theme.id === value);
}
