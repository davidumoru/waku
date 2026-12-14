"use client";

import { Button } from "@ui-sdk/react/button";
import { toast } from "@ui-sdk/react/toast";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Choice, HueSlider, ImageLibrary, Section } from "@/components/controls";
import { Stage, ToolShell } from "@/components/shell";
import { createCanvas, sizeOf, toBlob, type Size } from "@/lib/canvas";
import { copyImage, download, isImage, loadImage, pickFile, stamp, useFileIntake } from "@/lib/files";
import { portraitSize, renderPortrait, samplePage, SHAPES, type CanvasShape, type PortraitBackground } from "@/lib/portrait";
import { useImageLibrary, usePersistentState } from "@/lib/store";

type Settings = {
  background: "image" | "hue" | "black";
  hue: number;
  imageId: string | null;
  shape: CanvasShape;
  format: "png" | "jpeg";
  width: "original" | "5088" | "2544";
};

const DEFAULTS: Settings = { background: "hue", hue: 0.85, imageId: null, shape: "fit", format: "png", width: "original" };

const PREVIEW_WIDTH = 1800;

export function BrowserTool() {
  const [settings, update] = usePersistentState("waku:browser", DEFAULTS);
  const library = useImageLibrary("backgrounds");
  const [page, setPage] = useState<{ image: HTMLImageElement; size: Size } | null>(null);
  const placeholder = useMemo(() => (typeof document === "undefined" ? null : samplePage()), []);
  const canvas = useRef<HTMLCanvasElement>(null);

  const wallpaper = library.items.find((item) => item.id === settings.imageId) ?? null;

  const background = useMemo<PortraitBackground>(() => {
    if (settings.background === "image" && wallpaper) {
      return { kind: "image", image: wallpaper.image, size: sizeOf(wallpaper.image) };
    }
    if (settings.background === "black") return { kind: "black" };
    return { kind: "hue", hue: settings.hue };
  }, [settings.background, settings.hue, wallpaper]);

  useEffect(() => {
    const source = page?.image ?? placeholder;
    if (!canvas.current || !source) return;
    const size = page?.size ?? sizeOf(source);
    renderPortrait(canvas.current, source, size, background, settings.shape, Math.min(PREVIEW_WIDTH, size.width * 1.2));
  }, [page, placeholder, background, settings.shape]);

  const takePage = useCallback(async (file: Blob) => {
    try {
      const image = await loadImage(file);
      setPage({ image, size: sizeOf(image) });
    } catch (error) {
      toast.error((error as Error).message);
    }
  }, []);

  const dragging = useFileIntake(takePage, isImage);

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
    return renderPortrait(target, page.image, page.size, background, settings.shape, width);
  }, [page, background, settings.shape, settings.width]);

  const save = useCallback(async () => {
    try {
      const type = settings.format === "jpeg" ? "image/jpeg" : "image/png";
      const blob = await toBlob(renderFull(), type, 0.95);
      download(blob, `Portrait ${stamp()}.${settings.format === "jpeg" ? "jpeg" : "png"}`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }, [renderFull, settings.format]);

  const copy = useCallback(async () => {
    try {
      await copyImage(toBlob(renderFull()));
      toast.success("Copied to clipboard");
    } catch (error) {
      toast.error((error as Error).message || "Couldn't copy the image.");
    }
  }, [renderFull]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !page) return;
      const target = event.target as HTMLElement;
      if (/^(INPUT|TEXTAREA)$/.test(target.tagName) || target.isContentEditable) return;
      if (event.key === "s") {
        event.preventDefault();
        save();
      } else if (event.key === "c" && !window.getSelection()?.toString()) {
        event.preventDefault();
        copy();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, save, copy]);

  const outputSize = page ? renderSizeLabel(page.size, settings) : null;

  const shapeLabel = SHAPES.find((s) => s.value === settings.shape)?.label ?? "Fit";

  return (
    <ToolShell
      meta={[
        ...(page ? [{ icon: "media" as const, name: "Screenshot", label: `${page.size.width} × ${page.size.height}` }] : []),
        { icon: "canvas", name: "Output", label: outputSize ?? shapeLabel },
      ]}
      stage={
        <Stage
          dragging={dragging}
          empty={
            !page && (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl bg-(--ui-background)/90 p-5 text-center shadow-lg backdrop-blur">
                  <p className="text-sm font-medium">Paste, drop or choose a screenshot</p>
                  <p className="text-xs text-balance text-(--ui-muted-foreground)">
                    For a capture like Arc’s, open DevTools, press ⌘⇧P and run “Capture screenshot”. It saves the visible page at full resolution.
                  </p>
                  <Button data-variant="solid" onClick={async () => { const file = await pickFile("image/*"); if (file) takePage(file); }}>
                    Choose screenshot…
                  </Button>
                </div>
              </div>
            )
          }
        >
          <canvas ref={canvas} aria-label="Portrait preview" role="img" className={page ? "" : "opacity-60"} />
        </Stage>
      }
      sidebar={
        <>
          <Section
            title="Screenshot"
            action={
              page && (
                <Button className="h-6! px-2! text-xs" onClick={() => setPage(null)}>
                  Clear
                </Button>
              )
            }
          >
            {page ? (
              <p className="text-(--ui-muted-foreground) tabular-nums">
                {page.size.width} × {page.size.height}
              </p>
            ) : (
              <p className="text-(--ui-muted-foreground)">Paste with ⌘V or drop an image anywhere.</p>
            )}
            <Button onClick={async () => { const file = await pickFile("image/*"); if (file) takePage(file); }}>
              {page ? "Replace…" : "Choose…"}
            </Button>
          </Section>

          <Section title="Background">
            <Choice
              label="Background"
              hideLabel
              value={settings.background}
              onChange={(background) => update({ background })}
              options={[
                { value: "image", label: "Wallpaper" },
                { value: "hue", label: "Gradient" },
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

          <Section title="Canvas">
            <Choice label="Shape" value={settings.shape} onChange={(shape) => update({ shape })} options={SHAPES} />
          </Section>

          <Section title="Export">
            <Choice
              label="Format"
              value={settings.format}
              onChange={(format) => update({ format })}
              options={[
                { value: "png", label: "PNG" },
                { value: "jpeg", label: "JPEG" },
              ]}
            />
            <Choice
              label="Width"
              value={settings.width}
              onChange={(width) => update({ width })}
              options={[
                { value: "original", label: "Original" },
                { value: "5088", label: "5088" },
                { value: "2544", label: "2544" },
              ]}
            />
            {outputSize && <p className="text-(--ui-muted-foreground) tabular-nums">{outputSize}</p>}
            <div className="flex gap-2">
              <Button className="flex-1" disabled={!page} onClick={copy}>
                Copy
              </Button>
              <Button className="flex-1" data-variant="solid" disabled={!page} onClick={save}>
                Save
              </Button>
            </div>
          </Section>
        </>
      }
    />
  );
}

function renderSizeLabel(page: Size, settings: Settings) {
  const size = portraitSize(page, settings.shape);
  const scale = settings.width === "original" ? 1 : Number(settings.width) / size.width;
  return `${Math.round(size.width * scale)} × ${Math.round(size.height * scale)}`;
}
