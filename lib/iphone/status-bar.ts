import { averageColor, context, createCanvas, luminance, type Drawable, type Rect, type Size } from "../canvas";

export type StatusBarMode = "none" | "auto" | "light" | "dark";

const POINTS = 402;
const FONT = '"SF Pro Text", "SF Pro", -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
const HEIGHT = 54;

function unit(screen: Rect) {
  return Math.min(screen.width / POINTS, screen.height / 874);
}

export function statusBarHeight(screen: Rect) {
  return unit(screen) * HEIGHT;
}

export function autoTone(media: Drawable, size: Size): "light" | "dark" {
  const strip = { x: 0, y: 0, width: size.width, height: size.height * (HEIGHT / 874) };
  const left = averageColor(media, { ...strip, width: strip.width * 0.3 });
  const right = averageColor(media, { ...strip, x: strip.width * 0.7, width: strip.width * 0.3 });
  return (luminance(left) + luminance(right)) / 2 > 0.55 ? "dark" : "light";
}

export function isScreenshot(size: Size, screen: Rect) {
  return Math.abs(size.width / size.height - screen.width / screen.height) < 0.015;
}

// Stretching the row just below the status bar down over it hides the screenshot's own clock and icons while
// keeping the background's colour and horizontal gradient.
export function coverOriginal(ctx: CanvasRenderingContext2D, media: Drawable, mediaSize: Size, target: Rect, screen: Rect) {
  const stripHeight = statusBarHeight(screen);
  const scale = mediaSize.height / target.height;
  const sourceRow = (screen.y - target.y + stripHeight) * scale;
  const strip = (reusable ??= createCanvas(1, 1));
  strip.width = Math.max(1, Math.ceil(screen.width));
  strip.height = Math.max(1, Math.ceil(stripHeight));
  const s = context(strip);
  s.globalCompositeOperation = "source-over";
  s.imageSmoothingQuality = "high";
  s.drawImage(media, (screen.x - target.x) * scale, sourceRow, screen.width * scale, Math.max(1, 2 * scale), 0, 0, strip.width, strip.height);
  s.globalCompositeOperation = "destination-in";
  const fade = s.createLinearGradient(0, 0, 0, strip.height);
  fade.addColorStop(0.8, "#000");
  fade.addColorStop(1, "rgba(0, 0, 0, 0)");
  s.fillStyle = fade;
  s.fillRect(0, 0, strip.width, strip.height);
  ctx.drawImage(strip, screen.x, screen.y, screen.width, stripHeight);
}

let reusable: HTMLCanvasElement | null = null;

export function drawStatusBar(ctx: CanvasRenderingContext2D, screen: Rect, tone: "light" | "dark", island: boolean) {
  const u = unit(screen);
  const color = tone === "light" ? "#ffffff" : "#000000";
  const midY = screen.y + 29.5 * u;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  const islandHalf = 63 * u;
  const leftCenter = screen.x + (screen.width / 2 - islandHalf) / 2 + 4 * u;
  const rightCenter = screen.x + screen.width - (screen.width / 2 - islandHalf) / 2 - 4 * u;

  ctx.font = `600 ${17 * u}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("9:41", leftCenter, midY + 0.5 * u);

  const signal = { width: 19.2 * u, height: 12.2 * u };
  const wifi = { width: 17.1 * u, height: 12.3 * u };
  const battery = { width: 27.3 * u, height: 13 * u };
  const gap = 5.5 * u;
  let x = rightCenter - (signal.width + wifi.width + battery.width + 2 + gap * 2) / 2;
  const bottom = midY + signal.height / 2;

  const bars = [4.4, 6.9, 9.5, 12.2];
  bars.forEach((h, i) => {
    ctx.beginPath();
    ctx.roundRect(x + i * 5.4 * u, bottom - h * u, 3.2 * u, h * u, 1 * u);
    ctx.fill();
  });

  x += signal.width + gap;
  const wifiX = x + wifi.width / 2;
  const wifiY = midY + wifi.height / 2 - 0.4 * u;
  ctx.lineCap = "butt";
  for (const r of [10.6, 6.8]) {
    ctx.beginPath();
    ctx.lineWidth = 2.6 * u;
    ctx.arc(wifiX, wifiY, r * u, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(wifiX, wifiY);
  ctx.arc(wifiX, wifiY, 4.2 * u, Math.PI * 1.25, Math.PI * 1.75);
  ctx.closePath();
  ctx.fill();

  x += wifi.width + gap;
  const body = { x, y: midY - battery.height / 2, width: battery.width - 2 * u, height: battery.height };
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1 * u;
  ctx.beginPath();
  ctx.roundRect(body.x + 0.5 * u, body.y + 0.5 * u, body.width - u, body.height - u, 4.3 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(body.x + body.width + 1 * u, midY - 2.3 * u, 1.4 * u, 4.6 * u, [0, 1 * u, 1 * u, 0]);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.roundRect(body.x + 2 * u, body.y + 2 * u, body.width - 4 * u, body.height - 4 * u, 2.6 * u);
  ctx.fill();

  if (island) {
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.roundRect(screen.x + screen.width / 2 - 62.5 * u, screen.y + 11 * u, 125 * u, 37 * u, 18.5 * u);
    ctx.fill();
  }
  ctx.restore();
}
