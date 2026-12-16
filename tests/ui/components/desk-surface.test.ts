import { expect, it } from 'vitest';
import {
  boundSlip,
  deskLayout,
  fitsDesk,
  slipPosition,
  slipSize,
} from '../../../src/ui/components/desk-surface';

it.each([
  [1900, 900],
  [900, 1000],
  [1120, 630],
])('fills a %i by %i cloth at one scale', (width, height) => {
  const desk = deskLayout(width, height);
  expect(Math.abs(desk.width * desk.scale - width)).toBeLessThan(1);
  expect(Math.abs(desk.height * desk.scale - height)).toBeLessThan(1);
  const bottom = boundSlip({ x: 0, y: desk.height }, desk);
  expect(bottom).toEqual({ x: 16, y: desk.height - slipSize.height - 16 });
  expect(fitsDesk(bottom, desk)).toBe(true);
  expect(boundSlip({ x: desk.width, y: 0 }, desk)).toEqual({
    x: desk.width - slipSize.width - 16,
    y: 16,
  });
  expect(fitsDesk(desk.trayLanding, desk)).toBe(false);
});

it('keeps a saved slip clear of the tray when the desk narrows and restores it on widening', () => {
  const saved = { taskId: 'a', slot: 0, layer: 1, x: 900, y: 480 };
  const small = deskLayout();
  const wide = deskLayout(1600, 630);
  expect(fitsDesk(saved, small)).toBe(false);
  const visible = slipPosition(saved, small);
  expect(fitsDesk(visible, small)).toBe(true);
  expect(boundSlip(visible, small)).toEqual(visible);
  expect(slipPosition(saved, wide)).toEqual({ x: 900, y: 480 });
});
