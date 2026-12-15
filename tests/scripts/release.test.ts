import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (file: string) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

it('keeps the release manifest, npm, Tauri and Cargo versions aligned', () => {
  const released = JSON.parse(read('.release-please-manifest.json'))['.'];
  const config = JSON.parse(read('release-please-config.json')).packages['.'];
  const version = released === '0.0.0' ? config['initial-version'] : released;
  expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  for (const file of ['package.json', 'package-lock.json', 'src-tauri/tauri.conf.json']) {
    expect(JSON.parse(read(file)).version, file).toBe(version);
  }
  expect(JSON.parse(read('package-lock.json')).packages[''].version).toBe(version);
  for (const file of ['src-tauri/Cargo.toml', 'src-tauri/Cargo.lock']) {
    expect(read(file), file).toContain(`name = "museum"\nversion = "${version}"`);
  }
});

it('preserves the application identifier used to locate the task database', () => {
  expect(JSON.parse(read('src-tauri/tauri.conf.json')).identifier).toBe('com.morningcheer.museum');
});
