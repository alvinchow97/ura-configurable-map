// Vite's client types: declare CSS and asset imports (and import.meta.env).
// Required since TypeScript 6 turns on noUncheckedSideEffectImports by default, which
// otherwise rejects `import "./index.css"` in main.tsx (TS2882).
/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the Configuration API. Empty (default) = same origin, proxied by Vite in dev. */
  readonly VITE_API_BASE_URL?: string;
}
