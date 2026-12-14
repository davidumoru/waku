import { context, createCanvas, type Rect } from "../canvas";

export type ShadowPreset = "none" | "soft" | "medium" | "hard";

const STRENGTH: Record<ShadowPreset, number> = { none: 0, soft: 0.55, medium: 0.75, hard: 1 };
const LAYERS = 10;

export function shadowLayers(preset: ShadowPreset, framed: boolean) {
  const k = STRENGTH[preset] * (framed ? 1 : 0.7);
  const fade = framed ? 1 : 0.6;
  return Array.from({ length: LAYERS }, (_, i) => {
    const t = Math.pow(i / (LAYERS - 1), 1.6);
    return {
      offset: (1 + 79 * t) * k,
      blur: (1.1 + 83.8 * t) * k,
      alpha: (0.43 - 0.39 * Math.pow(i / (LAYERS - 1), 0.5)) * STRENGTH[preset] * fade,
    };
  });
}

const cache = new Map<string, HTMLCanvasElement>();

export function drawShadow(
  ctx: CanvasRenderingContext2D,
  shape: HTMLCanvasElement | null,
  target: Rect,
  radius: number,
  preset: ShadowPreset,
  framed: boolean,
  unit: number,
) {
  if (preset === "none") return;
  const layers = shadowLayers(preset, framed);
  const pad = Math.ceil(200 * unit);
  const key = [shape ? shapeId(shape) : "rect", Math.round(target.width), Math.round(target.height), Math.round(radius), preset, framed, unit.toFixed(3)].join(":");
  let canvas = cache.get(key);
  if (!canvas) {
    canvas = createCanvas(target.width + 2 * pad, target.height + 2 * pad);
    const c = context(canvas);
    const away = canvas.width * 2;
    for (const layer of layers) {
      c.shadowColor = `rgba(2, 8, 23, ${layer.alpha})`;
      c.shadowBlur = layer.blur * unit;
      c.shadowOffsetX = layer.offset * unit + away;
      c.shadowOffsetY = layer.offset * unit;
      if (shape) c.drawImage(shape, pad - away, pad, target.width, target.height);
      else {
        c.beginPath();
        c.roundRect(pad - away, pad, target.width, target.height, radius);
        c.fill();
      }
    }
    if (cache.size > 24) cache.clear();
    cache.set(key, canvas);
  }
  ctx.drawImage(canvas, target.x - pad, target.y - pad);
}

const ids = new WeakMap<HTMLCanvasElement, number>();
let next = 1;
function shapeId(shape: HTMLCanvasElement) {
  let id = ids.get(shape);
  if (!id) ids.set(shape, (id = next++));
  return id;
}
