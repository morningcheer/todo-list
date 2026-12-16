import type { DeskPlacement, DeskPoint } from '../../domain/desk-placement';

const baseSize = { width: 1120, height: 630 };
export const slipSize = { width: 216, height: 104 };
const edgeInset = 16;

export function deskLayout(frameWidth = baseSize.width, frameHeight = baseSize.height) {
  const scale = Math.min(frameWidth / baseSize.width, frameHeight / baseSize.height);
  const width = Math.round(frameWidth / scale);
  const height = Math.round(frameHeight / scale);
  const reservations = {
    curator: { left: width - 174, top: height - 287, width: 144, height: 124 },
    ornament: { left: width - 139, top: height - 145, width: 116, height: 119 },
    tray: { left: width - 347, top: height - 148, width: 196, height: 126 },
  };
  const trayLanding = { x: reservations.tray.left + 98, y: reservations.tray.top + 44 };
  return { width, height, scale, reservations, trayLanding };
}

export type DeskLayout = ReturnType<typeof deskLayout>;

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

export function slipPosition({ slot, x, y }: DeskPlacement, desk: DeskLayout): DeskPoint {
  const origin = slots[slot % slots.length] ?? slots[0]!;
  const drift = (Math.floor(slot / slots.length) % 5) * 4;
  const point = boundSlip({ x: x ?? origin.x + drift, y: y ?? origin.y + drift }, desk);
  if (fitsDesk(point, desk)) return point;
  if (x === null) return origin;

  // A smaller window can bring the tray or curator under a saved slip.
  // Project it clear of the objects without changing its stored position.
  const left = { ...point };
  const above = { ...point };
  for (const item of Object.values(desk.reservations)) {
    if (point.y + slipSize.height > item.top - reserveMargin)
      left.x = Math.min(left.x, item.left - reserveMargin - slipSize.width);
    if (point.x + slipSize.width > item.left - reserveMargin)
      above.y = Math.min(above.y, item.top - reserveMargin - slipSize.height);
  }
  return point.x - left.x < point.y - above.y ? left : above;
}

export function boundSlip(point: DeskPoint, desk: DeskLayout): DeskPoint {
  return {
    x: Math.max(edgeInset, Math.min(point.x, desk.width - edgeInset - slipSize.width)),
    y: Math.max(edgeInset, Math.min(point.y, desk.height - edgeInset - slipSize.height)),
  };
}

export function fitsDesk(point: DeskPoint, desk: DeskLayout): boolean {
  return Object.values(desk.reservations).every(
    ({ left: x, top: y, width, height }) =>
      point.x + slipSize.width <= x - reserveMargin ||
      point.y + slipSize.height <= y - reserveMargin ||
      point.x >= x + width + reserveMargin ||
      point.y >= y + height + reserveMargin,
  );
}
