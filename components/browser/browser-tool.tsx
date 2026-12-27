"use client";

import { toast } from "@ui-sdk/react/toast";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionButton, Choice, HueSlider, IconButton, ImageLibrary, MediaRow, Section, SwitchRow } from "@/components/controls";
import { DropTarget, Stage, ToolShell } from "@/components/shell";
import { createCanvas, sizeOf, toBlob, type Size } from "@/lib/canvas";
import { copyImage, download, formatBytes, isImage, isVideo, loadImage, loadVideo, pickFile, stamp, thumbnail, useFileIntake } from "@/lib/files";
import { CORNERS, LAYOUTS, portraitLayout, portraitSize, renderPortrait, samplePage, SHAPES, type Framing, type PortraitBackground, type PortraitCorner, type PortraitLayout } from "@/lib/portrait";
import { useImageLibrary, usePersistentState } from "@/lib/store";
import { exportVideo, hasAudioTrack } from "@/lib/video";

type Settings = {
  background: "image" | "hue" | "black";
  hue: number;
  imageId: string | null;
  shape: Framing["shape"];
  layout: PortraitLayout;
  corner: PortraitCorner;
  format: "png" | "jpeg";
  width: "original" | "5088" | "2544";
  audio: boolean;
};

type Page =
  | { kind: "image"; element: HTMLImageElement; size: Size; name: string; bytes: number; file: Blob; thumb: string }
  | { kind: "video"; element: HTMLVideoElement; size: Size; name: string; bytes: number; file: Blob; thumb: string; duration: number; hasAudio: boolean };

const DEFAULTS: Settings = { background: "hue", hue: 0.85, imageId: null, shape: "fit", layout: "center", corner: "top-left", format: "png", width: "original", audio: true };
const VIDEO_WIDTHS = ["original", "2544", "1920"] as const;
const MEDIA_TYPES = "image/*,video/mp4,video/quicktime,video/webm,.mov";

const PREVIEW_WIDTH = 1800;
const SAMPLE_SIZE = { width: 2880, height: 1800 };
const COPY_KEY = { key: "c", label: "⌘C" };
const SAVE_KEY = { key: "s", label: "⌘S" };

export function BrowserTool() {
  const [settings, update] = usePersistentState("waku:browser", DEFAULTS);
  const library = useImageLibrary("backgrounds");
  const [page, setPage] = useState<Page | null>(null);
  const [playing, setPlaying] = useState(true);
  const [exportsVideo, setExportsVideo] = useState(false);
  const [videoWidth, setVideoWidth] = useState<(typeof VIDEO_WIDTHS)[number]>("1920");
  const [exporting, setExporting] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const placeholder = useMemo(() => (typeof document === "undefined" ? null : samplePage()), []);
  const canvas = useRef<HTMLCanvasElement>(null);

  const wallpaper = library.items.find((item) => item.id === settings.imageId) ?? null;
  const framing = useMemo<Framing>(
    () => ({ shape: settings.shape, layout: settings.layout, corner: settings.corner }),
    [settings.shape, settings.layout, settings.corner],
  );

  const background = useMemo<PortraitBackground>(() => {
    if (settings.background === "image" && wallpaper) {
      return { kind: "image", image: wallpaper.image, size: sizeOf(wallpaper.image) };
    }
    if (settings.background === "black") return { kind: "black" };
    return { kind: "hue", hue: settings.hue };
  }, [settings.background, settings.hue, wallpaper]);

  useEffect(() => {
    const source = page?.element ?? placeholder;
    if (!canvas.current || !source) return;
    const target = canvas.current;
    const size = page?.size ?? sizeOf(source);
    const draw = () => renderPortrait(target, source, size, background, framing, Math.min(PREVIEW_WIDTH, size.width * 1.2));
    draw();
    if (page?.kind !== "video") return;
    let frame = 0;
    const tick = () => {
      draw();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [page, placeholder, background, framing]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || page?.kind !== "video") return;
    element.muted = !settings.audio;
    if (!playing) return element.pause();
    element.play().catch(() => {
      element.muted = true;
      element.play().catch(() => {});
    });
  }, [page, playing, settings.audio]);

  useEffect(() => {
    return () => {
      if (!page) return;
      if (page.kind === "video") page.element.pause();
      URL.revokeObjectURL(page.element.src);
    };
  }, [page]);

  const takePage = useCallback(async (file: Blob) => {
    const name = file instanceof File && file.name ? file.name : "Pasted image";
    try {
      if (file instanceof File && isVideo(file)) {
        const [element, hasAudio] = await Promise.all([loadVideo(file), hasAudioTrack(file)]);
        const size = sizeOf(element);
        videoRef.current = element;
        setPage({ kind: "video", element, size, name, bytes: file.size, file, thumb: thumbnail(element, size), duration: element.duration, hasAudio });
        setPlaying(true);
        setExportsVideo(true);
      } else {
        const element = await loadImage(file);
        videoRef.current = null;
        setPage({ kind: "image", element, size: sizeOf(element), name, bytes: file.size, file, thumb: element.src });
        setExportsVideo(false);
      }
    } catch (error) {
      toast.error((error as Error).message);
    }
  }, []);

  const dragging = useFileIntake(takePage, (file) => isImage(file) || isVideo(file));

  const addWallpaper = useCallback(async () => {
    const file = await pickFile("image/*");
    if (!file) return;
    try {
      const id = await library.add(file);
      update({ background: "image", imageId: id });
    } catch {
      toast.error("Couldn't read that image.");
    }
  }, [library, update]);

  const renderFull = useCallback(() => {
    if (!page) throw new Error("Add a screenshot first.");
    const target = createCanvas(1, 1);
    const width = settings.width === "original" ? undefined : Number(settings.width);
    return renderPortrait(target, page.element, page.size, background, framing, width);
  }, [page, background, framing, settings.width]);

  const save = useCallback(async () => {
    try {
      const type = settings.format === "jpeg" ? "image/jpeg" : "image/png";
      const blob = await toBlob(renderFull(), type, 0.95);
      download(blob, `Portrait ${stamp()}.${settings.format === "jpeg" ? "jpeg" : "png"}`);
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    }
  }, [renderFull, settings.format]);

  const copy = useCallback(async () => {
    try {
      await copyImage(toBlob(renderFull()));
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    }
  }, [renderFull]);

  const saveVideo = useCallback(async () => {
    if (abort.current) {
      abort.current.abort();
      return false;
    }
    if (page?.kind !== "video") return false;
    const controller = new AbortController();
    abort.current = controller;
    setExporting(0);
    try {
      const full = portraitSize(page.size, framing);
      const width = videoWidth === "original" ? full.width : Number(videoWidth);
      const target = createCanvas(1, 1);
      const blob = await exportVideo({
        file: page.file,
        size: { width, height: (full.height * width) / full.width },
        audio: settings.audio,
        signal: controller.signal,
        onProgress: setExporting,
        draw: (frame) => renderPortrait(target, frame, { width: frame.width, height: frame.height }, background, framing, width),
      });
      download(blob, `Portrait ${stamp()}.mp4`);
      return true;
    } catch (error) {
      if ((error as Error).name !== "AbortError" && !controller.signal.aborted) toast.error("Export failed", { description: (error as Error).message });
      return false;
    } finally {
      abort.current = null;
      setExporting(null);
    }
  }, [page, framing, settings.audio, videoWidth, background]);

  const choose = async () => {
    const file = await pickFile(MEDIA_TYPES);
    if (file) takePage(file);
  };

  const isVideoPage = page?.kind === "video";
  const video = isVideoPage && exportsVideo;

  const shownSize = page?.size ?? SAMPLE_SIZE;
  const shown = portraitLayout(shownSize, framing);
  const left = Math.max(0, shown.page.x);
  const top = Math.max(0, shown.page.y);
  const visible = {
    x: left,
    y: top,
    width: Math.min(shown.size.width, shown.page.x + shown.page.width) - left,
    height: Math.min(shown.size.height, shown.page.y + shown.page.height) - top,
  };
  const pageBox = {
    left: `${(visible.x / shown.size.width) * 100}%`,
    top: `${(visible.y / shown.size.height) * 100}%`,
    width: `${(visible.width / shown.size.width) * 100}%`,
    height: `${(visible.height / shown.size.height) * 100}%`,
    borderRadius: shown.corner ? CORNER_RADII[shown.corner] : "0.6%",
  };

  return (
    <ToolShell
      title="Browser frame"
      meta={[
        ...(page ? [{ icon: page.kind === "video" ? ("video" as const) : ("media" as const), name: page.kind === "video" ? "Video" : "Screenshot", label: `${page.size.width} × ${page.size.height}` }] : []),
        { icon: "canvas", name: "Output", label: page ? renderSizeLabel(page.size, framing, video ? videoWidth : settings.width, video) : SHAPES.find((s) => s.value === settings.shape)!.label },
      ]}
      stage={
        <Stage dragging={dragging}>
          <canvas ref={canvas} aria-label="Portrait preview" role="img" />
          {!page && pageBox && (
            <DropTarget
              box={pageBox}
              tone="dark"
              onClick={choose}
              label="Drop, paste or click to add a screenshot or video"
            />
          )}
        </Stage>
      }
      actions={
        <div className="flex gap-2">
          {video ? (
            <ActionButton done="Exported" shortcut={SAVE_KEY} solid progress={exporting} onAction={saveVideo}>
              {exporting !== null ? `Cancel · ${Math.round(exporting * 100)}%` : "Export video"}
            </ActionButton>
          ) : (
            <>
              <ActionButton done="Copied" shortcut={COPY_KEY} disabled={!page} onAction={copy}>
                Copy
              </ActionButton>
              <ActionButton done="Saved" shortcut={SAVE_KEY} solid disabled={!page} onAction={save}>
                Save
              </ActionButton>
            </>
          )}
        </div>
      }
      sidebar={
        <>
          {page && (
            <Section title={page.kind === "video" ? "Video" : "Screenshot"}>
              <MediaRow
                thumb={page.thumb}
                title={page.name}
                detail={page.kind === "video" ? `${formatBytes(page.bytes)} · ${page.duration.toFixed(1)} s` : formatBytes(page.bytes)}
                onReplace={choose}
                onRemove={() => setPage(null)}
              >
                {page.kind === "video" && (
                  <IconButton label={playing ? "Pause" : "Play"} onClick={() => setPlaying((p) => !p)}>
                    {playing ? <path d="M5.5 3.5v9M10.5 3.5v9" /> : <path d="M5 3.5v9l7.5-4.5z" />}
                  </IconButton>
                )}
              </MediaRow>
              {page.kind === "video" && page.hasAudio && (
                <SwitchRow label="Include audio" checked={settings.audio} onChange={(audio) => update({ audio })} />
              )}
            </Section>
          )}

          <Section title="Background">
            <Choice
              label="Background"
              hideLabel
              value={settings.background}
              onChange={(background) => update({ background })}
              options={[
                { value: "hue", label: "Gradient" },
                { value: "image", label: "Wallpaper" },
                { value: "black", label: "Black" },
              ]}
            />
            {settings.background === "hue" && <HueSlider value={settings.hue} onChange={(hue) => update({ hue })} />}
            {settings.background === "image" && (
              <ImageLibrary
                label="Wallpaper"
                items={library.items}
                value={wallpaper?.id ?? null}
                onChange={(imageId) => update({ imageId })}
                onAdd={addWallpaper}
                onRemove={(id) => library.remove(id)}
              />
            )}
          </Section>

          <Section title="Layout">
            <Choice label="Layout" hideLabel value={settings.layout} onChange={(layout) => update({ layout })} options={LAYOUTS} />
            {settings.layout === "corner" && (
              <Choice label="Corner" value={settings.corner} onChange={(corner) => update({ corner })} options={cornerOptions} />
            )}
            <Choice label="Shape" value={settings.shape} onChange={(shape) => update({ shape })} options={SHAPES} />
          </Section>

          <Section title="Export">
            <Choice
              label="Format"
              value={video ? "mp4" : settings.format}
              onChange={(format) => {
                setExportsVideo(format === "mp4");
                if (format !== "mp4") update({ format });
              }}
              options={[
                { value: "png", label: "PNG" },
                { value: "jpeg", label: "JPEG" },
                ...(isVideoPage ? [{ value: "mp4" as const, label: "MP4 · 60 fps" }] : []),
              ]}
            />
            {video ? (
              <Choice
                label="Width"
                value={videoWidth}
                onChange={setVideoWidth}
                options={VIDEO_WIDTHS.map((value) => ({ value, label: value === "original" ? "Original" : `${value} px` }))}
              />
            ) : (
              <Choice
                label="Width"
                value={settings.width}
                onChange={(width) => update({ width })}
                options={[
                  { value: "original", label: "Original" },
                  { value: "5088", label: "5088 px" },
                  { value: "2544", label: "2544 px" },
                ]}
              />
            )}
          </Section>
        </>
      }
    />
  );
}

const CORNER_PATHS: Record<PortraitCorner, string> = {
  "top-left": "M5.5 12.5V7.5a1 1 0 0 1 1-1h7",
  "top-right": "M10.5 12.5V7.5a1 1 0 0 0-1-1h-7",
  "bottom-left": "M5.5 3.5v5a1 1 0 0 0 1 1h7",
  "bottom-right": "M10.5 3.5v5a1 1 0 0 1-1 1h-7",
};

const cornerOptions = CORNERS.map((corner) => ({
  ...corner,
  icon: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="size-4">
      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" strokeOpacity="0.45" />
      <path d={CORNER_PATHS[corner.value]} />
    </svg>
  ),
}));

const CORNER_RADII: Record<PortraitCorner, string> = {
  "top-left": "8px 0 0 0",
  "top-right": "0 8px 0 0",
  "bottom-right": "0 0 8px 0",
  "bottom-left": "0 0 0 8px",
};

function renderSizeLabel(page: Size, framing: Framing, width: string, even = false) {
  const size = portraitSize(page, framing);
  const scale = width === "original" ? 1 : Number(width) / size.width;
  if (even) return `${Math.round((size.width * scale) / 2) * 2} × ${Math.round((size.height * scale) / 2) * 2}`;
  return `${Math.round(size.width * scale)} × ${Math.round(size.height * scale)}`;
}
