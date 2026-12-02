import { lazy } from 'react';
import EmberShell from './ember/shell';

export const shellComponents = {
    ember: EmberShell,
    ps3: lazy(() => import('./ps3/shell')),
    wii: lazy(() => import('./wii/shell')),
    metro: lazy(() => import('./metro/shell')),
    editorial: lazy(() => import('./editorial/shell')),
    w98: lazy(() => import('./w98/shell')),
    rack: lazy(() => import('./rack/shell')),
};
