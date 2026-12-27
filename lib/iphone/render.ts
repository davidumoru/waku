import { averageColor, context, cover, luminance, roundRect, softBlur, type Drawable, type Rect, type Size } from "../canvas";
import { fillHue, fillImage, hueColor } from "../portrait";
import type { FrameAsset } from "./frame";
import { drawShadow, type ShadowPreset } from "./shadow";
import { coverOriginal, drawStatusBar, isScreenshot, type StatusBarMode } from "./status-bar";

export type Aspect = "1:1" | "4:5" | "9:16" | "16:9";
export type DeviceMode = "frame" | "border" | "none";
export type Radius = "none" | "small" | "medium" | "ios";
export type BackgroundKind = "color" | "gradient" | "image" | "blur" | "none";
export type Position = "top" | "center" | "bottom";

export const ASPECTS: { value: Aspect; label: string; size: Size }[] = [
  { value: "1:1", label: "1:1", size: { width: 1080, height: 1080 } },
  { value: "4:5", label: "4:5", size: { width: 1080, height: 1350 } },
  { value: "9:16", label: "9:16", size: { width: 1080, height: 1920 } },
  { value: "16:9", label: "16:9", size: { width: 1920, height: 1080 } },
];

const RADII: Record<Radius, number> = { none: 0, small: 0.03, medium: 0.065, ios: 0.1578 };

export const ZOOMS = [0.75, 0.9, 1, 1.25, 1.5, 2];

export type MockupSettings = {
  mode: DeviceMode;
  deviceId: string;
  colorId: string;
  radius: Radius;
  aspect: Aspect;
  zoom: number;
  position: Position;
  shadow: ShadowPreset;
  statusBar: StatusBarMode;
  island: boolean;
  background: BackgroundKind;
  color: string;
  hue: number;
  imageId: string | null;
  appName: string;
  audio: boolean;
};

export const DEFAULT_SETTINGS: MockupSettings = {
  mode: "frame",
  deviceId: "iphone-17-pro",
  colorId: "cosmic-orange",
  radius: "ios",
  aspect: "1:1",
  zoom: 0.9,
  position: "center",
  shadow: "hard",
  statusBar: "auto",
  island: true,
  background: "color",
  color: "#f5f5f4",
  hue: 0.85,
  imageId: null,
  appName: "",
  audio: true,
};

export type Assets = {
  frame: FrameAsset | null;
  media: Drawable | null;
  mediaSize: Size | null;
  backgroundImage: { image: Drawable; size: Size } | null;
  logo: Drawable | null;
  tone: "light" | "dark";
};

const PLACEHOLDER: Size = { width: 1206, height: 2622 };

export function canvasSize(aspect: Aspect) {
  return (ASPECTS.find((a) => a.value === aspect) ?? ASPECTS[0]).size;
}

export function layoutMockup(settings: MockupSettings, assets: Assets, scale: number) {
  const base = canvasSize(settings.aspect);
  const W = base.width * scale;
  const H = base.height * scale;
  const u = scale;
  const framed = settings.mode === "frame" && !!assets.frame;
  const body = framed ? assets.frame!.size : (assets.mediaSize ?? PLACEHOLDER);
  const fit = Math.min((W * 0.95) / body.width, (H * 0.95) / body.height) * settings.zoom;
  const width = body.width * fit;
  const height = body.height * fit;
  let y = (H - height) / 2;
  if (height > H - 160 * u && settings.position !== "center") {
    y = settings.position === "top" ? 80 * u : H - height - 80 * u;
  }
  const device: Rect = { x: (W - width) / 2, y, width, height };
  const screen: Rect = framed
    ? {
        x: device.x + assets.frame!.screen.x * fit,
        y: device.y + assets.frame!.screen.y * fit,
        width: assets.frame!.screen.width * fit,
        height: assets.frame!.screen.height * fit,
      }
    : device;
  const radius = framed ? assets.frame!.radius * fit : RADII[settings.radius] * Math.min(screen.width, screen.height);
  return { W, H, u, framed, device, screen, radius, fit };
}

function drawBackground(ctx: CanvasRenderingContext2D, settings: MockupSettings, assets: Assets, W: number, H: number) {
  const rect = { x: 0, y: 0, width: W, height: H };
  const kind = settings.background;
  if (kind === "none") return;
  if (kind === "gradient") return fillHue(ctx, rect, hueColor(settings.hue));
  if (kind === "image" && assets.backgroundImage) return fillImage(ctx, rect, assets.backgroundImage.image, assets.backgroundImage.size);
  if (kind === "blur" && assets.media && assets.mediaSize) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    const blurred = softBlur(assets.media, assets.mediaSize, Math.max(assets.mediaSize.width, assets.mediaSize.height) / 40, 1.5);
    const target = cover(assets.mediaSize, { x: -W * 0.25, y: -H * 0.25, width: W * 1.5, height: H * 1.5 });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(blurred, target.x, target.y, target.width, target.height);
    return;
  }
  ctx.fillStyle = settings.color;
  ctx.fillRect(0, 0, W, H);
}

let bodyFont: string | null = null;

function drawBadge(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, logo: Drawable | null, name: string, W: number, H: number, u: number, color?: string) {
  const text = name.trim();
  if (!logo && !text) return color;
  const margin = 56 * u;
  const logoSize = 90 * u;
  ctx.save();
  bodyFont ??= getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  ctx.font = `600 ${42 * u}px ${bodyFont}`;
  const textWidth = text ? ctx.measureText(text).width : 0;
  const gap = logo && text ? 24 * u : 0;
  const total = (logo ? logoSize : 0) + gap + textWidth;
  const left = W - margin - total;
  const top = H - margin - logoSize;
  if (logo) {
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.22)";
    ctx.shadowBlur = 30 * u;
    ctx.shadowOffsetY = 8 * u;
    roundRect(ctx, { x: left, y: top, width: logoSize, height: logoSize }, 22 * u);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, { x: left, y: top, width: logoSize, height: logoSize }, 22 * u);
    ctx.clip();
    ctx.drawImage(logo, left, top, logoSize, logoSize);
    ctx.restore();
  }
  if (text) {
    const x = left + (logo ? logoSize + gap : 0);
    color ??= luminance(averageColor(canvas, { x, y: top, width: Math.max(1, textWidth), height: logoSize })) > 0.6 ? "#0a0a0a" : "#ffffff";
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, top + logoSize / 2);
  }
  ctx.restore();
  return color;
}

let screenLayer: HTMLCanvasElement | null = null;

export function renderMockup(
  canvas: HTMLCanvasElement,
  settings: MockupSettings,
  assets: Assets,
  { scale, placeholder = false, badgeColor }: { scale: number; placeholder?: boolean; badgeColor?: string },
) {
  const layout = layoutMockup(settings, assets, scale);
  const { W, H, u, framed, device, screen, radius } = layout;
  if (canvas.width !== Math.round(W)) canvas.width = Math.round(W);
  if (canvas.height !== Math.round(H)) canvas.height = Math.round(H);
  const ctx = context(canvas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground(ctx, settings, assets, W, H);

  if (framed) drawShadow(ctx, assets.frame!.silhouette, device, 0, settings.shadow, true, u);
  else drawShadow(ctx, null, screen, radius, settings.shadow, false, u);

  const paint = (target: CanvasRenderingContext2D) => {
    if (assets.media && assets.mediaSize) {
      const fill = cover(assets.mediaSize, screen);
      target.imageSmoothingQuality = "high";
      target.drawImage(assets.media, fill.x, fill.y, fill.width, fill.height);
      if (settings.statusBar !== "none") {
        if (isScreenshot(assets.mediaSize, screen)) coverOriginal(target, assets.media, assets.mediaSize, fill, screen);
        const tone = settings.statusBar === "auto" ? assets.tone : settings.statusBar;
        drawStatusBar(target, screen, tone, settings.island && !framed);
      }
    } else if (placeholder) {
      target.fillStyle = "#1c1c1e";
      target.fillRect(screen.x, screen.y, screen.width, screen.height);
    }
  };

  const mask = framed ? assets.frame!.mask : null;
  if (mask) {
    const rect = {
      x: Math.floor(device.x + mask.rect.x * layout.fit),
      y: Math.floor(device.y + mask.rect.y * layout.fit),
      width: Math.ceil(mask.rect.width * layout.fit) + 1,
      height: Math.ceil(mask.rect.height * layout.fit) + 1,
    };
    const layer = (screenLayer ??= document.createElement("canvas"));
    layer.width = Math.max(1, rect.width);
    layer.height = Math.max(1, rect.height);
    const lctx = context(layer);
    lctx.setTransform(1, 0, 0, 1, -rect.x, -rect.y);
    paint(lctx);
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = "destination-in";
    lctx.drawImage(mask.canvas, device.x + mask.rect.x * layout.fit - rect.x, device.y + mask.rect.y * layout.fit - rect.y, mask.rect.width * layout.fit, mask.rect.height * layout.fit);
    ctx.drawImage(layer, rect.x, rect.y);
  } else {
    ctx.save();
    roundRect(ctx, framed ? { ...screen, x: screen.x - 1, y: screen.y - 1, width: screen.width + 2, height: screen.height + 2 } : screen, radius);
    ctx.clip();
    paint(ctx);
    ctx.restore();
  }

  if (settings.mode === "border") {
    const line = 8 * u * (settings.zoom / 0.9);
    roundRect(ctx, { x: screen.x - line / 2, y: screen.y - line / 2, width: screen.width + line, height: screen.height + line }, radius + line / 2);
    ctx.lineWidth = line;
    ctx.strokeStyle = "#000";
    ctx.stroke();
  }

  if (framed) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(assets.frame!.image, device.x, device.y, device.width, device.height);
  }

  return { ...layout, badgeColor: drawBadge(ctx, canvas, assets.logo, settings.appName, W, H, u, badgeColor) };
}
