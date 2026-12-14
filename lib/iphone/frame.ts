import { context, createCanvas, roundRect, sizeOf, type Drawable, type Rect, type Size } from "../canvas";
import { loadImage } from "../files";
import { bezelPath, type Device, type DeviceColor } from "./devices";

export type ScreenMask = { canvas: HTMLCanvasElement; rect: Rect };

export type FrameAsset = {
  image: Drawable;
  size: Size;
  screen: Rect;
  radius: number;
  mask: ScreenMask | null;
  silhouette: HTMLCanvasElement;
  source: "bezel" | "custom";
};

function silhouetteOf(image: Drawable, size: Size, screen: Rect, radius: number, mask: ScreenMask | null) {
  const canvas = createCanvas(size.width, size.height);
  const ctx = context(canvas);
  ctx.drawImage(image, 0, 0);
  if (mask) {
    ctx.drawImage(mask.canvas, mask.rect.x, mask.rect.y);
  } else {
    roundRect(ctx, screen, radius);
    ctx.fillStyle = "#000";
    ctx.fill();
  }
  return canvas;
}

const SPREAD = 2;

// Screens aren't always rounded rectangles (the Duo's corners differ, cameras cut in), so media is masked by the
// detected hole itself, spread a little so the bezel's anti-aliased edge has media under it.
function maskOf(seen: Uint8Array, width: number, box: Rect): ScreenMask {
  const exact = createCanvas(box.width, box.height);
  const ectx = context(exact);
  const pixels = ectx.createImageData(box.width, box.height);
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) {
      if (seen[(box.y + y) * width + box.x + x]) pixels.data[(y * box.width + x) * 4 + 3] = 255;
    }
  }
  ectx.putImageData(pixels, 0, 0);
  const canvas = createCanvas(box.width + SPREAD * 2, box.height + SPREAD * 2);
  const ctx = context(canvas);
  for (let dy = -SPREAD; dy <= SPREAD; dy++) {
    for (let dx = -SPREAD; dx <= SPREAD; dx++) ctx.drawImage(exact, SPREAD + dx, SPREAD + dy);
  }
  return { canvas, rect: { x: box.x - SPREAD, y: box.y - SPREAD, width: canvas.width, height: canvas.height } };
}

export function detectScreen(image: Drawable): { screen: Rect; radius: number; mask: ScreenMask } {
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
  const screen = { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
  return { screen, radius, mask: maskOf(seen, width, screen) };
}

export function frameFromImage(image: Drawable, source: FrameAsset["source"] = "custom"): FrameAsset {
  const size = sizeOf(image);
  const { screen, radius, mask } = detectScreen(image);
  return { image, size, screen, radius, mask, silhouette: silhouetteOf(image, size, screen, radius, mask), source };
}

const cache = new Map<string, Promise<FrameAsset>>();

export function loadFrame(device: Device, color: DeviceColor) {
  const key = `${device.id}/${color.id}`;
  let frame = cache.get(key);
  if (!frame) {
    frame = loadImage(bezelPath(device, color))
      .then((image) => frameFromImage(image, "bezel"))
      .catch((error) => {
        cache.delete(key);
        throw error;
      });
    cache.set(key, frame);
  }
  return frame;
}
