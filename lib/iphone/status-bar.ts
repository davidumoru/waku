import { averageColor, context, createCanvas, luminance, type Drawable, type Rect, type Size } from "../canvas";

export type StatusBarMode = "none" | "auto" | "light" | "dark";

const POINTS = 402;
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

// Stretching the strip's outer pixel columns and blurring them hides the recording's own clock and icons.
export function coverOriginal(ctx: CanvasRenderingContext2D, media: Drawable, mediaSize: Size, target: Rect, screen: Rect) {
  const stripHeight = statusBarHeight(screen) * 1.15;
  const sourceHeight = (stripHeight / target.height) * mediaSize.height;
  const sourceTop = ((screen.y - target.y) / target.height) * mediaSize.height;
  const small = createCanvas(16, 8);
  const sctx = context(small);
  const edge = Math.max(1, Math.round(mediaSize.width * 0.01));
  sctx.drawImage(media, 0, sourceTop, edge, sourceHeight, 0, 0, 8, 8);
  sctx.drawImage(media, mediaSize.width - edge, sourceTop, edge, sourceHeight, 8, 0, 8, 8);
  const strip = (reusable ??= createCanvas(1, 1));
  strip.width = Math.max(1, Math.ceil(screen.width));
  strip.height = Math.max(1, Math.ceil(stripHeight));
  const s = context(strip);
  s.imageSmoothingQuality = "high";
  s.drawImage(small, -strip.width * 0.05, 0, strip.width * 1.1, strip.height);
  s.globalCompositeOperation = "destination-in";
  const fade = s.createLinearGradient(0, 0, 0, strip.height);
  fade.addColorStop(0.65, "#000");
  fade.addColorStop(1, "rgba(0, 0, 0, 0)");
  s.fillStyle = fade;
  s.fillRect(0, 0, strip.width, strip.height);
  ctx.drawImage(strip, screen.x, screen.y, screen.width, stripHeight);
}

let reusable: HTMLCanvasElement | null = null;

export function drawStatusBar(ctx: CanvasRenderingContext2D, screen: Rect, tone: "light" | "dark", island: boolean, font: string) {
  const u = unit(screen);
  const color = tone === "light" ? "#ffffff" : "#000000";
  const midY = screen.y + 29.5 * u;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  ctx.font = `600 ${17 * u}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("9:41", screen.x + 82 * u, midY + 0.5 * u);

  let x = screen.x + screen.width - 132 * u;
  const bars = [4.5, 7, 9.5, 12];
  bars.forEach((h, i) => {
    ctx.beginPath();
    ctx.roundRect(x + i * 4.6 * u, midY + 6 * u - h * u, 3 * u, h * u, 0.9 * u);
    ctx.fill();
  });

  x += 25 * u;
  const wifiX = x + 8 * u;
  const wifiY = midY + 5.5 * u;
  for (const [r, w] of [[11.5, 2.4], [7.5, 2.4]] as const) {
    ctx.beginPath();
    ctx.lineWidth = w * u;
    ctx.lineCap = "round";
    ctx.arc(wifiX, wifiY, r * u, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(wifiX, wifiY);
  ctx.arc(wifiX, wifiY, 3.8 * u, Math.PI * 1.25, Math.PI * 1.75);
  ctx.closePath();
  ctx.fill();

  x += 24 * u;
  const battery = { x, y: midY - 6.5 * u, width: 25 * u, height: 13 * u };
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1 * u;
  ctx.beginPath();
  ctx.roundRect(battery.x + 0.5 * u, battery.y + 0.5 * u, battery.width - u, battery.height - u, 4 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(battery.x + battery.width + 1 * u, midY - 2.2 * u, 1.6 * u, 4.4 * u, [0, 1 * u, 1 * u, 0]);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.roundRect(battery.x + 2 * u, battery.y + 2 * u, battery.width - 4 * u, battery.height - 4 * u, 2.5 * u);
  ctx.fill();

  if (island) {
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.roundRect(screen.x + screen.width / 2 - 62.5 * u, screen.y + 11 * u, 125 * u, 37 * u, 18.5 * u);
    ctx.fill();
  }
  ctx.restore();
}
