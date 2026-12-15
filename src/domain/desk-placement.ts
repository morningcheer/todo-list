export type DeskPoint = { x: number; y: number };

export type DeskPlacement = {
  taskId: string;
  slot: number;
  x: number | null;
  y: number | null;
  layer: number;
};
