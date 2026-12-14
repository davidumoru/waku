"use client";

import { toast } from "@ui-sdk/react/toast";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionButton, Choice, HueSlider, ImageLibrary, MediaRow, Section } from "@/components/controls";
import { DropTarget, Keys, Stage, ToolShell, useIsMac } from "@/components/shell";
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
const SAMPLE_SIZE = { width: 2880, height: 1800 };
const COPY_KEY = { key: "c", label: "⌘C" };
const SAVE_KEY = { key: "s", label: "⌘S" };

export function BrowserTool() {
  const [settings, update] = usePersistentState("waku:browser", DEFAULTS);
  const library = useImageLibrary("backgrounds");
  const mac = useIsMac();
  const [page, setPage] = useState<{ image: HTMLImageElement; size: Size; name: string; bytes: number } | null>(null);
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
      setPage({ image, size: sizeOf(image), name: file instanceof File && file.name ? file.name : "Pasted image", bytes: file.size });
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

  const choose = async () => {
    const file = await pickFile("image/*");
    if (file) takePage(file);
  };

  const shownSize = page?.size ?? SAMPLE_SIZE;
  const frameSize = portraitSize(shownSize, settings.shape);
  const pageBox =
    frameSize
      ? {
          left: `${((frameSize.width - shownSize.width) / 2 / frameSize.width) * 100}%`,
          top: `${((frameSize.height - shownSize.height) / 2 / frameSize.height) * 100}%`,
          width: `${(shownSize.width / frameSize.width) * 100}%`,
          height: `${(shownSize.height / frameSize.height) * 100}%`,
          borderRadius: "0.6%",
        }
      : null;

  return (
    <ToolShell
      title="Browser frame"
      meta={[
        ...(page ? [{ icon: "media" as const, name: "Screenshot", label: `${page.size.width} × ${page.size.height}` }] : []),
        { icon: "canvas", name: "Output", label: page ? renderSizeLabel(page.size, settings) : SHAPES.find((s) => s.value === settings.shape)!.label },
      ]}
      stage={
        <Stage dragging={dragging}>
          <canvas ref={canvas} aria-label="Portrait preview" role="img" />
          {!page && pageBox && (
            <DropTarget
              box={pageBox}
              tone="dark"
              onClick={choose}
              label="Drop, paste or click to add a screenshot"
              hint={
                <>
                  For a clean capture: <Keys keys={mac ? ["⌘", "⌥", "I"] : ["Ctrl", "Shift", "I"]} /> then{" "}
                  <Keys keys={mac ? ["⌘", "⇧", "P"] : ["Ctrl", "Shift", "P"]} /> and run <span className="whitespace-nowrap">“Capture screenshot”</span>
                </>
              }
            />
          )}
        </Stage>
      }
      actions={
        <div className="flex gap-2">
          <ActionButton done="Copied" shortcut={COPY_KEY} disabled={!page} onAction={copy}>
            Copy
          </ActionButton>
          <ActionButton done="Saved" shortcut={SAVE_KEY} solid disabled={!page} onAction={save}>
            Save
          </ActionButton>
        </div>
      }
      sidebar={
        <>
          {page && (
            <Section title="Screenshot">
              <MediaRow
                thumb={page.image.src}
                title={page.name}
                detail={formatBytes(page.bytes)}
                onReplace={choose}
                onRemove={() => setPage(null)}
              />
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

          <Section title="Shape">
            <Choice label="Shape" hideLabel value={settings.shape} onChange={(shape) => update({ shape })} options={SHAPES} />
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
                { value: "5088", label: "5088 px" },
                { value: "2544", label: "2544 px" },
              ]}
            />
          </Section>
        </>
      }
    />
  );
}

function formatBytes(bytes: number) {
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1e3)} KB`;
}

function renderSizeLabel(page: Size, settings: Settings) {
  const size = portraitSize(page, settings.shape);
  const scale = settings.width === "original" ? 1 : Number(settings.width) / size.width;
  return `${Math.round(size.width * scale)} × ${Math.round(size.height * scale)}`;
}
