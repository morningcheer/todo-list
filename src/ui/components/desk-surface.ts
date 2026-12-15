import type { DeskPlacement, DeskPoint } from '../../domain/desk-placement';

export const deskSurface = { width: 1120, height: 630 };
export const slipSize = { width: 216, height: 104 };

export const deskReservations = {
  curator: { left: 946, top: 343, width: 144, height: 124 },
  ornament: { left: 981, top: 485, width: 116, height: 119 },
  tray: { left: 773, top: 482, width: 196, height: 126 },
};
export const trayLanding = { x: 871, y: 526 };

const reserveMargin = 10;
const slots: DeskPoint[] = [
  { x: 58, y: 68 },
  { x: 333, y: 100 },
  { x: 573, y: 68 },
  { x: 817, y: 103 },
  { x: 94, y: 184 },
  { x: 369, y: 214 },
  { x: 608, y: 190 },
  { x: 827, y: 219 },
  { x: 51, y: 314 },
  { x: 318, y: 350 },
  { x: 583, y: 313 },
  { x: 104, y: 441 },
  { x: 388, y: 458 },
];

export function slipPosition({ slot, x, y }: DeskPlacement): DeskPoint {
  if (x !== null && y !== null) return constrainSlip({ x, y });
  const origin = slots[slot % slots.length] ?? { x: 58, y: 68 };
  const drift = (Math.floor(slot / slots.length) % 5) * 4;
  const staggered = constrainSlip({ x: origin.x + drift, y: origin.y + drift });
  return fitsDesk(staggered) ? staggered : origin;
}

export function boundSlip(point: DeskPoint): DeskPoint {
  return {
    x: Math.max(45, Math.min(point.x, 1060 - slipSize.width)),
    y: Math.max(63, Math.min(point.y, 565 - slipSize.height)),
  };
}

export function constrainSlip(point: DeskPoint): DeskPoint {
  const { x, y } = boundSlip(point);
  return { x: Math.round(x), y: Math.round(y) };
}

export function fitsDesk(point: DeskPoint): boolean {
  return Object.values(deskReservations).every(
    ({ left: x, top: y, width, height }) =>
      point.x + slipSize.width <= x - reserveMargin ||
      point.y + slipSize.height <= y - reserveMargin ||
      point.x >= x + width + reserveMargin ||
      point.y >= y + height + reserveMargin,
  );
}
