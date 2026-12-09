export type * from './auth';
export type * from './navigation';
export type * from './ui';

import type { Auth } from './auth';

export type SharedData = {
    name: string;
    auth: Auth;
    locale: 'es' | 'en';
    locales: Array<'es' | 'en'>;
    sidebarOpen: boolean;
    [key: string]: unknown;
};
