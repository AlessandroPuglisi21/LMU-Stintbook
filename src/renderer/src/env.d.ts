/// <reference types="vite/client" />

/** Versione dell'app, da package.json al momento della compilazione. */
declare const __APP_VERSION__: string
/** Vero nelle compilazioni locali (sviluppo e npm run release), falso nella release di GitHub. */
declare const __APP_BETA__: boolean
