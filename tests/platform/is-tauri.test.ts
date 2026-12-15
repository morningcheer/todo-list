// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { isTauri } from '../../src/platform/index';

describe('isTauri', () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it('is false in a plain browser, so Playwright and vite dev still work', () => {
    expect(isTauri()).toBe(false);
  });

  it('is true inside the desktop shell', () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    expect(isTauri()).toBe(true);
  });
});
