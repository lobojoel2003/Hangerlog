// Injected at build time by vite.config.ts (see the release workflow for how CI sets them).
export const APP_VERSION = __APP_VERSION__;
export const BUILD_NUMBER = __BUILD_NUMBER__;
export const GIT_SHA = __GIT_SHA__;
export const BUILD_DATE = __BUILD_DATE__;

export const VERSION_LABEL = `v${APP_VERSION} (build ${BUILD_NUMBER}, ${GIT_SHA})`;
