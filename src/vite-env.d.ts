/// <reference types="vite/client" />

// Injected by vite.config.ts's `define` at build time — the short git
// commit hash and date actually checked out for this build. See that
// file's comment for why (confirming a fix really shipped, not just
// that it was committed).
declare const __GIT_COMMIT__: string;
declare const __BUILD_DATE__: string;

// Audio file imports
declare module "*.mp3" {
  const src: string;
  export default src;
}

declare module "*.wav" {
  const src: string;
  export default src;
}

declare module "*.ogg" {
  const src: string;
  export default src;
}
