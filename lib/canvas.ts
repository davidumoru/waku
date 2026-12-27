export type Size = { width: number; height: number };
export type Rect = { x: number; y: number; width: number; height: number };

export type Drawable = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas | ImageBitmap;

export function sizeOf(source: Drawable): Size {
  if (source instanceof HTMLVideoElement) return { width: source.videoWidth, height: source.videoHeight };
  if (source instanceof HTMLImageElement) return { width: source.naturalWidth, height: source.naturalHeight };
  return { width: source.width, height: source.height };
}

export function cover(source: Size, box: Rect): Rect {
  const scale = Math.max(box.width / source.width, box.height / source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
}

export function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function context(canvas: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
  const ctx = canvas.getContext("2d", options);
  if (!ctx) throw new Error("Canvas is not supported in this browser.");
  return ctx;
}

export function roundRect(ctx: CanvasRenderingContext2D, rect: Rect, radius: number) {
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, Math.max(0, Math.min(radius, rect.width / 2, rect.height / 2)));
}

export function inset(rect: Rect, amount: number): Rect {
  return { x: rect.x + amount, y: rect.y + amount, width: rect.width - 2 * amount, height: rect.height - 2 * amount };
}

// Downscaling and scaling back up approximates a gaussian blur, and works where ctx.filter doesn't (Safari).
let blurLayer: HTMLCanvasElement | null = null;

export function softBlur(source: Drawable, size: Size, factor: number, saturate = 1) {
  const small = (blurLayer ??= createCanvas(1, 1));
  small.width = Math.max(2, Math.round(size.width / factor));
  small.height = Math.max(2, Math.round(size.height / factor));
  const ctx = context(small);
  ctx.imageSmoothingQuality = "high";
  ctx.filter = saturate === 1 ? "none" : `saturate(${saturate})`;
  ctx.drawImage(source, 0, 0, small.width, small.height);
  return small;
}

export type Rgb = [number, number, number];

export function parseHex(hex: string): Rgb {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? [...value].map((c) => c + c).join("") : value.slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: Rgb) {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function rgba([r, g, b]: Rgb, alpha = 1) {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
}

export function luminance([r, g, b]: Rgb) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

let probe: CanvasRenderingContext2D | null = null;

export function averageColor(source: Drawable, region: Rect): Rgb {
  const ctx = (probe ??= context(createCanvas(8, 8), { willReadFrequently: true }));
  ctx.clearRect(0, 0, 8, 8);
  ctx.drawImage(source, region.x, region.y, region.width, region.height, 0, 0, 8, 8);
  const data = ctx.getImageData(0, 0, 8, 8).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
  }
  return n ? [r / n, g / n, b / n] : [0, 0, 0];
}

export function paletteFrom(source: Drawable, count: number): string[] {
  const { width, height } = sizeOf(source);
  if (!width || !height) return [];
  const probe = createCanvas(24, 48);
  const ctx = context(probe, { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, probe.width, probe.height);
  const data = ctx.getImageData(0, 0, probe.width, probe.height).data;
  const samples: Rgb[] = [];
  for (let i = 0; i < data.length; i += 16) samples.push([data[i], data[i + 1], data[i + 2]]);
  const distance = (a: Rgb, b: Rgb) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const chroma = (c: Rgb) => Math.max(...c) - Math.min(...c);
  const picked: Rgb[] = [samples.reduce((best, c) => (chroma(c) > chroma(best) ? c : best), samples[0])];
  while (picked.length < count && picked.length < samples.length) {
    let best = samples[0], bestScore = -1;
    for (const c of samples) {
      const score = Math.min(...picked.map((p) => distance(p, c)));
      if (score > bestScore) { best = c; bestScore = score; }
    }
    if (bestScore < 400) break;
    picked.push(best);
  }
  return picked.map(toHex);
}

export function toBlob(canvas: HTMLCanvasElement, type = "image/png", quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode the image."))), type, quality),
  );
}
