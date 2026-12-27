import { cover, createCanvas, context, inset, mix, parseHex, rgba, roundRect, type Drawable, type Rect, type Rgb, type Size } from "./canvas";

const PAGE_WIDTH = 4320;
const BAND = 17;
const RADIUS = 16;
const INSET = 384 / PAGE_WIDTH;
const TIGHT_INSET = 144 / PAGE_WIDTH;

const HUE_STOPS = ["#FAD4DD", "#F06BB4", "#F43F3F", "#F7931E", "#F5D90A", "#3DDC6B", "#22C3E6", "#4F6FE0"];

export type CanvasShape = "fit" | "wide" | "16:9" | "4:3";

export const SHAPES: { value: CanvasShape; label: string; aspect: number }[] = [
  { value: "fit", label: "Fit", aspect: 0 },
  { value: "wide", label: "Wide", aspect: 3224 / 5088 },
  { value: "16:9", label: "16:9", aspect: 9 / 16 },
  { value: "4:3", label: "4:3", aspect: 3 / 4 },
];

export type PortraitLayout = "center" | "tight";

export const LAYOUTS: { value: PortraitLayout; label: string }[] = [
  { value: "center", label: "Centered" },
  { value: "tight", label: "Tight" },
];

export type Framing = { shape: CanvasShape; layout: PortraitLayout };

export type PortraitBackground =
  | { kind: "hue"; hue: number }
  | { kind: "black" }
  | { kind: "image"; image: Drawable; size: Size };

export function hueColor(hue: number): Rgb {
  const stops = HUE_STOPS.map(parseHex);
  const position = Math.max(0, Math.min(1, hue)) * (stops.length - 1);
  const i = Math.min(Math.floor(position), stops.length - 2);
  return mix(stops[i], stops[i + 1], position - i);
}

export function hueGradientCss() {
  return `linear-gradient(to right, ${Array.from({ length: 17 }, (_, i) => rgba(hueColor(i / 16))).join(", ")})`;
}

export function fillHue(ctx: CanvasRenderingContext2D, rect: Rect, color: Rgb) {
  const linear = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height);
  linear.addColorStop(0, rgba(mix(color, [255, 255, 255], 0.2)));
  linear.addColorStop(1, rgba(mix(color, [0, 0, 0], 0.3)));
  ctx.fillStyle = linear;
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  const glow = mix(color, [255, 255, 255], 0.55);
  const radial = ctx.createRadialGradient(rect.x, rect.y, 0, rect.x, rect.y, Math.max(rect.width, rect.height) * 0.7);
  radial.addColorStop(0, rgba(glow, 0.6));
  radial.addColorStop(1, rgba(glow, 0));
  ctx.fillStyle = radial;
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
}

export function fillImage(ctx: CanvasRenderingContext2D, rect: Rect, image: Drawable, size: Size) {
  const target = cover(size, rect);
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.width, rect.height);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, target.x, target.y, target.width, target.height);
  ctx.restore();
}

function fillBackground(ctx: CanvasRenderingContext2D, rect: Rect, background: PortraitBackground) {
  if (background.kind === "image") return fillImage(ctx, rect, background.image, background.size);
  if (background.kind === "black") {
    ctx.fillStyle = "#000";
    return ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  }
  fillHue(ctx, rect, hueColor(background.hue));
}

function aspectOf(shape: CanvasShape) {
  return SHAPES.find((s) => s.value === shape)?.aspect ?? 0;
}

export function portraitLayout(page: Size, { shape, layout }: Framing): { size: Size; page: Rect } {
  const aspect = aspectOf(shape);
  const margin = (layout === "tight" ? TIGHT_INSET : INSET) * page.width;
  let size = { width: page.width + 2 * margin, height: page.height + 2 * margin };
  if (aspect) {
    size =
      size.height / size.width > aspect
        ? { width: size.height / aspect, height: size.height }
        : { width: size.width, height: size.width * aspect };
  }
  return {
    size,
    page: { x: (size.width - page.width) / 2, y: (size.height - page.height) / 2, width: page.width, height: page.height },
  };
}

export function portraitSize(page: Size, framing: Framing): Size {
  return portraitLayout(page, framing).size;
}

function drawGlass(ctx: CanvasRenderingContext2D, page: Rect, unit: number) {
  const band = BAND * unit;
  const radius = RADIUS * unit;
  const outer = inset(page, -band);
  roundRect(ctx, outer, radius);
  ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
  ctx.fill();
  roundRect(ctx, inset(outer, unit), radius - unit);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = Math.max(1, 2 * unit);
  ctx.stroke();
}

export function renderPortrait(
  canvas: HTMLCanvasElement,
  page: Drawable,
  pageSize: Size,
  background: PortraitBackground,
  framing: Framing,
  width?: number,
) {
  const { size, page: pageRect } = portraitLayout(pageSize, framing);
  const scale = width ? width / size.width : 1;
  canvas.width = Math.round(size.width * scale);
  canvas.height = Math.round(size.height * scale);
  const ctx = context(canvas);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const unit = pageRect.width / PAGE_WIDTH;
  fillBackground(ctx, { x: 0, y: 0, width: size.width, height: size.height }, background);
  drawGlass(ctx, pageRect, unit);
  ctx.save();
  roundRect(ctx, pageRect, (RADIUS - 4) * unit);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(page, pageRect.x, pageRect.y, pageRect.width, pageRect.height);
  ctx.restore();
  return canvas;
}

export function samplePage() {
  const canvas = createCanvas(2880, 1800);
  const ctx = context(canvas);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 2880, 1800);
  ctx.fillStyle = "#f5f5f5";
  ctx.fillRect(0, 0, 520, 1800);
  ctx.fillStyle = "#e5e5e5";
  ctx.fillRect(519, 0, 2, 1800);
  ctx.fillStyle = "#d4d4d4";
  for (let i = 0; i < 6; i++) {
    roundRect(ctx, { x: 48, y: 140 + i * 84, width: 300 - (i % 3) * 60, height: 28 }, 14);
    ctx.fill();
  }
  return canvas;
}
