/** True when running inside a Tauri shell rather than a plain browser (vite dev, Playwright). */
export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}
