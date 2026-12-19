import type { CapacitorConfig } from '@capacitor/cli';

const serverUrl =
    process.env.CAPACITOR_SERVER_URL ||
    'https://megalomaniac.tikkix2.space/dashboard';

const config: CapacitorConfig = {
    appId: 'space.tikkix2.megalomaniac',
    appName: 'Megalomaniac',
    webDir: 'www',
    server: {
        url: serverUrl,
        androidScheme: 'https',
        cleartext: false,
        errorPath: 'index.html',
    },
    android: {
        allowMixedContent: false,
        captureInput: true,
    },
};

export default config;
