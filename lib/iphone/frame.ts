import { context, createCanvas, mix, parseHex, rgba, roundRect, sizeOf, type Drawable, type Rect, type Size } from "../canvas";
import { loadImage } from "../files";
import { bezelPath, type Device, type DeviceColor } from "./devices";

export type FrameAsset = {
  image: Drawable;
  size: Size;
  screen: Rect;
  radius: number;
  silhouette: HTMLCanvasElement;
  source: "bezel" | "drawn" | "custom";
};

function silhouetteOf(image: Drawable, size: Size, screen: Rect, radius: number) {
  const canvas = createCanvas(size.width, size.height);
  const ctx = context(canvas);
  ctx.drawImage(image, 0, 0);
  roundRect(ctx, screen, radius);
  ctx.fillStyle = "#000";
  ctx.fill();
  return canvas;
}

export function detectScreen(image: Drawable): { screen: Rect; radius: number } {
  const { width, height } = sizeOf(image);
  const canvas = createCanvas(width, height);
  const ctx = context(canvas, { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const alpha = ctx.getImageData(0, 0, width, height).data;
  const clear = (x: number, y: number) => alpha[(y * width + x) * 4 + 3] < 128;

  let start = -1;
  for (let dy = 0; dy < height / 4 && start < 0; dy += 4) {
    for (const y of [Math.floor(height / 2) + dy, Math.floor(height / 2) - dy]) {
      if (clear(Math.floor(width / 2), y)) { start = y * width + Math.floor(width / 2); break; }
    }
  }
  if (start < 0) throw new Error("That frame has no transparent screen to put media into.");

  const seen = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let top = 0;
  stack[top++] = start;
  seen[start] = 1;
  let minX = width, minY = height, maxX = 0, maxY = 0;
  while (top) {
    const i = stack[--top];
    const x = i % width;
    const y = (i - x) / width;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
      throw new Error("That frame's screen isn't enclosed by the bezel.");
    }
    for (const n of [i - 1, i + 1, i - width, i + width]) {
      if (!seen[n] && alpha[n * 4 + 3] < 128) {
        seen[n] = 1;
        stack[top++] = n;
      }
    }
  }

  let d = 0;
  while (d < (maxX - minX) / 2 && !seen[(minY + d) * width + minX + d]) d++;
  const radius = Math.min(d / (1 - Math.SQRT1_2), (maxX - minX) / 2);
  return { screen: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }, radius };
}

function drawnFrame(device: Device, color: DeviceColor): FrameAsset {
  const { width: sw, height: sh, radius: sr } = device.screen;
  const bezel = sw * 0.034;
  const band = sw * 0.017;
  const nub = sw * 0.008;
  const body = { x: nub, y: 0, width: sw + 2 * (bezel + band), height: sh + 2 * (bezel + band) };
  const canvas = createCanvas(body.width + 2 * nub, body.height);
  const ctx = context(canvas);
  const metal = parseHex(color.metal);
  const dark = mix(metal, [0, 0, 0], 0.3);
  const light = mix(metal, [255, 255, 255], 0.3);

  const button = (side: "left" | "right", at: number, length: number) => {
    const rect = {
      x: side === "left" ? 0 : canvas.width - nub * 3,
      y: body.height * at,
      width: nub * 3,
      height: body.height * length,
    };
    const shade = ctx.createLinearGradient(rect.x, 0, rect.x + rect.width, 0);
    shade.addColorStop(0, rgba(side === "left" ? dark : metal));
    shade.addColorStop(1, rgba(side === "left" ? metal : dark));
    roundRect(ctx, rect, nub);
    ctx.fillStyle = shade;
    ctx.fill();
  };
  button("left", 0.19, 0.035);
  button("left", 0.255, 0.065);
  button("left", 0.34, 0.065);
  button("right", 0.29, 0.1);
  if (device.cameraControl) button("right", 0.6, 0.065);

  const outerRadius = sr + bezel + band;
  const edge = ctx.createLinearGradient(body.x, 0, body.x + body.width, 0);
  const t = band / body.width;
  edge.addColorStop(0, rgba(dark));
  edge.addColorStop(t * 0.45, rgba(light));
  edge.addColorStop(t, rgba(metal));
  edge.addColorStop(1 - t, rgba(metal));
  edge.addColorStop(1 - t * 0.45, rgba(light));
  edge.addColorStop(1, rgba(dark));
  roundRect(ctx, body, outerRadius);
  ctx.fillStyle = edge;
  ctx.fill();

  const rim = { x: body.x + band * 0.5, y: band * 0.5, width: body.width - band, height: body.height - band };
  roundRect(ctx, rim, outerRadius - band * 0.5);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = Math.max(1, band * 0.12);
  ctx.stroke();

  const glass = { x: body.x + band, y: band, width: body.width - 2 * band, height: body.height - 2 * band };
  roundRect(ctx, glass, sr + bezel);
  ctx.fillStyle = "#050505";
  ctx.fill();

  const screen = { x: glass.x + bezel, y: glass.y + bezel, width: sw, height: sh };
  ctx.globalCompositeOperation = "destination-out";
  roundRect(ctx, screen, sr);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";

  const size = { width: canvas.width, height: canvas.height };
  return { image: canvas, size, screen, radius: sr, silhouette: silhouetteOf(canvas, size, screen, sr), source: "drawn" };
}

export function frameFromImage(image: Drawable, source: FrameAsset["source"] = "custom"): FrameAsset {
  const size = sizeOf(image);
  const { screen, radius } = detectScreen(image);
  return { image, size, screen, radius, silhouette: silhouetteOf(image, size, screen, radius), source };
}

const cache = new Map<string, Promise<FrameAsset>>();

export function loadFrame(device: Device, color: DeviceColor) {
  const key = `${device.id}/${color.id}`;
  let frame = cache.get(key);
  if (!frame) {
    frame = loadImage(bezelPath(device, color))
      .then((image) => frameFromImage(image, "bezel"))
      .catch(() => drawnFrame(device, color));
    cache.set(key, frame);
  }
  return frame;
}
