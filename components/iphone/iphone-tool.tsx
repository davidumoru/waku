"use client";

import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Radio, RadioGroup } from "@ui-sdk/react/radio";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@ui-sdk/react/select";
import { toast } from "@ui-sdk/react/toast";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Choice, ColorField, HueSlider, ImageLibrary, Section, SwitchRow } from "@/components/controls";
import { Stage, ToolShell } from "@/components/shell";
import { createCanvas, paletteFrom, sizeOf, toBlob, type Size } from "@/lib/canvas";
import { copyImage, download, isImage, isVideo, loadImage, loadVideo, pickFile, stamp, useFileIntake } from "@/lib/files";
import { bezelPath, DEVICES, findColor, findDevice } from "@/lib/iphone/devices";
import { frameFromImage, loadFrame, type FrameAsset } from "@/lib/iphone/frame";
import {
  ASPECTS,
  DEFAULT_SETTINGS,
  ZOOMS,
  canvasSize,
  renderMockup,
  type Assets,
} from "@/lib/iphone/render";
import { autoTone } from "@/lib/iphone/status-bar";
import { exportVideo, hasAudioTrack } from "@/lib/iphone/video";
import { useImageLibrary, usePersistentState } from "@/lib/store";

type Media =
  | { kind: "image"; file: File; element: HTMLImageElement; size: Size }
  | { kind: "video"; file: File; element: HTMLVideoElement; size: Size; duration: number; hasAudio: boolean };

const BASE_SWATCHES = ["#ffffff", "#000000", "#f5f5f4", "#4285f4", "#db4437", "#f4b400", "#0f9d58", "#ab47bc"];
const CUSTOM = "custom:";

function formatBytes(bytes: number) {
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1e3)} KB`;
}

export function IphoneTool() {
  const [settings, update] = usePersistentState("waku:iphone", DEFAULT_SETTINGS);
  const backgrounds = useImageLibrary("backgrounds");
  const frames = useImageLibrary("frames");
  const [media, setMedia] = useState<Media | null>(null);
  const [frame, setFrame] = useState<FrameAsset | null>(null);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [palette, setPalette] = useState<string[]>([]);
  const [font, setFont] = useState("system-ui, sans-serif");
  const [playing, setPlaying] = useState(true);
  const [exportKind, setExportKind] = useState<"image" | "video">("image");
  const [scale, setScale] = useState("2");
  const [exporting, setExporting] = useState<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tone = useRef<"light" | "dark">("light");
  const video = useRef<HTMLVideoElement | null>(null);
  const [screenBox, setScreenBox] = useState<{ left: string; top: string; width: string; height: string } | null>(null);

  const customFrameId = settings.deviceId.startsWith(CUSTOM) ? settings.deviceId.slice(CUSTOM.length) : null;
  const customFrame = frames.items.find((item) => item.id === customFrameId) ?? null;
  const device = findDevice(settings.deviceId);
  const color = findColor(device, settings.colorId);
  const background = backgrounds.items.find((item) => item.id === settings.imageId) ?? null;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the body's font is only known after hydration
    setFont(getComputedStyle(document.body).fontFamily || "system-ui, sans-serif");
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (customFrameId) {
      if (!customFrame) return;
      try {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- derived from an async-loaded image
        setFrame(frameFromImage(customFrame.image));
      } catch (error) {
        toast.error((error as Error).message);
        update({ deviceId: DEFAULT_SETTINGS.deviceId });
      }
      return;
    }
    loadFrame(device, color).then((asset) => !cancelled && setFrame(asset));
    return () => {
      cancelled = true;
    };
  }, [device, color, customFrameId, customFrame, update]);

  const assets = useMemo<Assets>(
    () => ({
      frame: settings.mode === "frame" ? frame : null,
      media: media?.element ?? null,
      mediaSize: media?.size ?? null,
      backgroundImage: settings.background === "image" && background ? { image: background.image, size: sizeOf(background.image) } : null,
      logo,
      tone: "light",
      font,
    }),
    [settings.mode, settings.background, frame, media, background, logo, font],
  );

  const latest = useRef({ settings, assets });
  useEffect(() => {
    latest.current = { settings, assets };
  });

  const draw = useCallback(() => {
    if (!canvas.current) return;
    const { settings, assets } = latest.current;
    const layout = renderMockup(canvas.current, settings, { ...assets, tone: tone.current }, { scale: 1, placeholder: true });
    const pct = (v: number, of: number) => `${(v / of) * 100}%`;
    const next = {
      left: pct(layout.screen.x, layout.W),
      top: pct(layout.screen.y, layout.H),
      width: pct(layout.screen.width, layout.W),
      height: pct(layout.screen.height, layout.H),
    };
    setScreenBox((box) => (box && box.left === next.left && box.top === next.top && box.width === next.width && box.height === next.height ? box : next));
  }, []);

  useEffect(() => {
    if (media && settings.statusBar === "auto") tone.current = autoTone(media.element, media.size);
    if (media?.kind !== "video") {
      draw();
      return;
    }
    let frameId = 0;
    let lastTone = 0;
    const tick = (now: number) => {
      if (settings.statusBar === "auto" && now - lastTone > 500) {
        tone.current = autoTone(media.element, media.size);
        lastTone = now;
      }
      draw();
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [draw, media, settings, assets]);

  useEffect(() => {
    const element = video.current;
    if (!element || media?.kind !== "video") return;
    element.muted = !settings.audio;
    if (!playing) return element.pause();
    element.play().catch(() => {
      element.muted = true;
      element.play().catch(() => {});
    });
  }, [media, playing, settings.audio]);

  useEffect(() => {
    const element = media?.kind === "video" ? video.current : null;
    return () => {
      if (media) URL.revokeObjectURL(media.element.src);
      element?.pause();
    };
  }, [media]);

  const takeMedia = useCallback(async (file: File) => {
    try {
      if (isVideo(file)) {
        const [element, hasAudio] = await Promise.all([loadVideo(file), hasAudioTrack(file)]);
        const size = sizeOf(element);
        video.current = element;
        setMedia({ kind: "video", file, element, size, duration: element.duration, hasAudio });
        setPalette(paletteFrom(element, 5));
        setPlaying(true);
        setExportKind("video");
        setScale("1");
      } else {
        const element = await loadImage(file);
        video.current = null;
        setMedia({ kind: "image", file, element, size: sizeOf(element) });
        setPalette(paletteFrom(element, 5));
        setExportKind("image");
        setScale("2");
      }
    } catch (error) {
      toast.error((error as Error).message);
    }
  }, []);

  const dragging = useFileIntake(takeMedia, (file) => isImage(file) || isVideo(file));

  const chooseMedia = useCallback(async () => {
    const file = await pickFile("image/*,video/mp4,video/quicktime,video/webm,.mov");
    if (file) takeMedia(file);
  }, [takeMedia]);

  const addFrame = useCallback(async () => {
    const file = await pickFile("image/png,image/webp");
    if (!file) return;
    try {
      const image = await loadImage(file);
      frameFromImage(image);
      const id = await frames.add(file);
      update({ mode: "frame", deviceId: CUSTOM + id });
    } catch (error) {
      toast.error((error as Error).message);
    }
  }, [frames, update]);

  const addBackground = useCallback(async () => {
    const file = await pickFile("image/*");
    if (!file) return;
    try {
      const id = await backgrounds.add(file);
      update({ background: "image", imageId: id });
    } catch {
      toast.error("Couldn't read that image.");
    }
  }, [backgrounds, update]);

  const chooseLogo = useCallback(async () => {
    const file = await pickFile("image/*");
    if (!file) return;
    try {
      setLogo(await loadImage(file));
    } catch {
      toast.error("Couldn't read that image.");
    }
  }, []);

  const renderStill = useCallback(() => {
    const target = createCanvas(1, 1);
    const tone = media && settings.statusBar === "auto" ? autoTone(media.element, media.size) : "light";
    renderMockup(target, settings, { ...assets, tone }, { scale: Number(scale) });
    return target;
  }, [assets, media, scale, settings]);

  const saveImage = useCallback(async () => {
    try {
      download(await toBlob(renderStill()), `Mockup ${stamp()}.png`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }, [renderStill]);

  const copy = useCallback(async () => {
    try {
      await copyImage(toBlob(renderStill()));
      toast.success("Copied to clipboard");
    } catch (error) {
      toast.error((error as Error).message || "Couldn't copy the image.");
    }
  }, [renderStill]);

  const saveVideo = useCallback(async () => {
    if (media?.kind !== "video") return;
    const controller = new AbortController();
    const id = toast.loading("Exporting video…", {
      description: "0%",
      action: { label: "Cancel", onAction: () => controller.abort() },
    });
    setExporting(0);
    try {
      const blob = await exportVideo({
        file: media.file,
        settings,
        assets: { ...assets, tone: tone.current },
        scale: Number(scale),
        signal: controller.signal,
        onProgress: (p) => {
          setExporting(p);
          toast.update(id, { description: `${Math.round(p * 100)}%` });
        },
      });
      download(blob, `Mockup ${stamp()}.mp4`);
      toast.update(id, { type: "success", title: "Video exported", description: formatBytes(blob.size), action: undefined, duration: 4000 });
    } catch (error) {
      if ((error as Error).name === "AbortError" || controller.signal.aborted) toast.dismiss(id);
      else toast.update(id, { type: "error", title: "Export failed", description: (error as Error).message, action: undefined, duration: 8000 });
    } finally {
      setExporting(null);
    }
  }, [assets, media, scale, settings]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable || target.closest("[role=slider],[role=radiogroup],[role=listbox]")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const index = ZOOMS.indexOf(settings.zoom);
      if (event.key === "+" || event.key === "=") update({ zoom: ZOOMS[Math.min(ZOOMS.length - 1, (index < 0 ? 2 : index) + 1)] });
      else if (event.key === "-") update({ zoom: ZOOMS[Math.max(0, (index < 0 ? 2 : index) - 1)] });
      else if (event.key === "0") update({ zoom: 0.9 });
      else if (event.key === "ArrowUp") update({ position: settings.position === "bottom" ? "center" : "top" });
      else if (event.key === "ArrowDown") update({ position: settings.position === "top" ? "center" : "bottom" });
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settings.zoom, settings.position, update]);

  const swatches = useMemo(() => {
    const list = palette.length ? ["#ffffff", "#000000", ...palette] : BASE_SWATCHES;
    return [...new Set(list.map((c) => c.toLowerCase()))];
  }, [palette]);

  const size = canvasSize(settings.aspect);
  const isVideoMedia = media?.kind === "video";
  const scales = exportKind === "video" ? ["1", "1.5", "2"] : ["1", "2", "3"];

  return (
    <ToolShell
      meta={[
        ...(media ? [{ icon: "media" as const, name: "Media", label: `${media.size.width} × ${media.size.height}` }] : []),
        { icon: "canvas", name: "Canvas", label: settings.aspect },
      ]}
      stage={
        <Stage dragging={dragging} checker={settings.background === "none"}>
          <canvas ref={canvas} role="img" aria-label="Mockup preview" />
          {!media && screenBox && (
            <button
              type="button"
              onClick={chooseMedia}
              className="absolute flex items-center justify-center p-[6%] text-center text-[clamp(10px,1.4vw,14px)] text-balance text-white/80 transition-colors hover:text-white"
              style={screenBox}
            >
              Click, paste or drop an image or screen recording
            </button>
          )}
        </Stage>
      }
      sidebar={
        <>
          <Section
            title="Media"
            action={
              media && (
                <Button className="h-6! px-2! text-xs" onClick={() => setMedia(null)}>
                  Clear
                </Button>
              )
            }
          >
            {media ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-(--ui-muted-foreground) [&_dd]:text-right [&_dd]:text-(--ui-foreground) [&_dd]:tabular-nums">
                <dt>Dimensions</dt>
                <dd>
                  {media.size.width} × {media.size.height}
                </dd>
                <dt>Size</dt>
                <dd>{formatBytes(media.file.size)}</dd>
                {media.kind === "video" && (
                  <>
                    <dt>Duration</dt>
                    <dd>{media.duration.toFixed(1)} s</dd>
                    <dt>Audio</dt>
                    <dd>{media.hasAudio ? "Yes" : "None"}</dd>
                  </>
                )}
              </dl>
            ) : (
              <p className="text-(--ui-muted-foreground)">Images, MP4 or MOV. Paste with ⌘V or drop anywhere.</p>
            )}
            <div className="flex gap-2">
              <Button className="flex-1" onClick={chooseMedia}>
                {media ? "Replace…" : "Choose…"}
              </Button>
              {isVideoMedia && (
                <Button className="flex-1" onClick={() => setPlaying((p) => !p)}>
                  {playing ? "Pause" : "Play"}
                </Button>
              )}
            </div>
            {media?.kind === "video" && media.hasAudio && (
              <SwitchRow label="Include audio" checked={settings.audio} onChange={(audio) => update({ audio })} />
            )}
          </Section>

          <Section title="Device">
            <Choice
              label="Style"
              hideLabel
              value={settings.mode}
              onChange={(mode) => update({ mode, ...(mode !== "frame" && settings.mode === "frame" ? { shadow: "medium" } : {}) })}
              options={[
                { value: "frame", label: "iPhone" },
                { value: "border", label: "Border" },
                { value: "none", label: "None" },
              ]}
            />
            {settings.mode === "frame" ? (
              <>
                <Field className="gap-1.5">
                  <FieldLabel className="text-(--ui-muted-foreground)">Model</FieldLabel>
                  <Select
                    value={settings.deviceId}
                    onValueChange={(deviceId) => {
                      if (!deviceId) return;
                      const next = findDevice(deviceId);
                      update({ deviceId, colorId: findColor(next, settings.colorId).id });
                    }}
                    items={[
                      ...DEVICES.map((d) => ({ value: d.id, label: d.name })),
                      ...frames.items.map((f, i) => ({ value: CUSTOM + f.id, label: `Custom frame ${i + 1}` })),
                    ]}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DEVICES.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                      {frames.items.length > 0 && <SelectSeparator />}
                      {frames.items.map((f, i) => (
                        <SelectItem key={f.id} value={CUSTOM + f.id}>
                          Custom frame {i + 1}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {!customFrameId && (
                  <Field className="gap-1.5">
                    <FieldLabel className="text-(--ui-muted-foreground)">Color · {color.name}</FieldLabel>
                    <RadioGroup value={color.id} onValueChange={(colorId) => colorId && update({ colorId })} className="flex-row! gap-2!">
                      {device.colors.map((c) => (
                        <Radio
                          key={c.id}
                          value={c.id}
                          aria-label={c.name}
                          render={(props) => (
                            <button
                              {...props}
                              className="size-6 rounded-full ring-1 ring-black/15 outline-offset-2 ring-inset data-checked:outline-2 data-checked:outline-(--ui-foreground)"
                              style={{ background: c.metal }}
                            />
                          )}
                        />
                      ))}
                    </RadioGroup>
                  </Field>
                )}
                {frame?.source === "drawn" && !customFrameId && (
                  <p className="text-xs text-(--ui-muted-foreground)">
                    Drawn frame. Add <code className="break-all text-(--ui-foreground)">{decodeURIComponent(bezelPath(device, color).slice(9))}</code> from Apple’s
                    Design Resources to <code className="text-(--ui-foreground)">public/devices</code> for the real bezel.
                  </p>
                )}
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={addFrame}>
                    Upload frame…
                  </Button>
                  {customFrameId && (
                    <Button
                      className="flex-1"
                      onClick={() => {
                        frames.remove(customFrameId);
                        update({ deviceId: DEFAULT_SETTINGS.deviceId });
                      }}
                    >
                      Remove frame
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <Choice
                label="Corner radius"
                value={settings.radius}
                onChange={(radius) => update({ radius })}
                options={[
                  { value: "none", label: "None" },
                  { value: "small", label: "Small" },
                  { value: "medium", label: "Medium" },
                  { value: "ios", label: "iOS" },
                ]}
              />
            )}
          </Section>

          <Section title="Status bar">
            <Choice
              label="Status bar"
              hideLabel
              value={settings.statusBar}
              onChange={(statusBar) => update({ statusBar })}
              options={[
                { value: "none", label: "None" },
                { value: "auto", label: "Auto" },
                { value: "light", label: "White" },
                { value: "dark", label: "Black" },
              ]}
            />
            {settings.statusBar !== "none" && (settings.mode !== "frame" || frame?.needsIsland) && <SwitchRow label="Dynamic Island" checked={settings.island} onChange={(island) => update({ island })} />}
          </Section>

          <Section title="Layout">
            <Choice label="Canvas" value={settings.aspect} onChange={(aspect) => update({ aspect })} options={ASPECTS} />
            <Field className="gap-1.5">
              <FieldLabel className="text-(--ui-muted-foreground)">Zoom</FieldLabel>
              <Select
                value={String(settings.zoom)}
                onValueChange={(zoom) => zoom && update({ zoom: Number(zoom) })}
                items={ZOOMS.map((z) => ({ value: String(z), label: `${z}×` }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ZOOMS.map((z) => (
                    <SelectItem key={z} value={String(z)}>
                      {z}×
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {settings.zoom > 1 && (
              <Choice
                label="Position"
                value={settings.position}
                onChange={(position) => update({ position })}
                options={[
                  { value: "top", label: "Top" },
                  { value: "center", label: "Center" },
                  { value: "bottom", label: "Bottom" },
                ]}
              />
            )}
            <Choice
              label="Shadow"
              value={settings.shadow}
              onChange={(shadow) => update({ shadow })}
              options={[
                { value: "none", label: "None" },
                { value: "soft", label: "Soft" },
                { value: "medium", label: "Medium" },
                { value: "hard", label: "Hard" },
              ]}
            />
          </Section>

          <Section title="Background">
            <Choice
              label="Background"
              hideLabel
              value={settings.background}
              onChange={(background) => update({ background })}
              options={[
                { value: "color", label: "Color" },
                { value: "gradient", label: "Gradient" },
                { value: "image", label: "Image" },
                { value: "blur", label: "Blur", disabled: !media },
                { value: "none", label: "None" },
              ]}
            />
            {settings.background === "color" && (
              <ColorField label="Background color" value={settings.color} swatches={swatches} onChange={(color) => update({ color })} />
            )}
            {settings.background === "gradient" && <HueSlider value={settings.hue} onChange={(hue) => update({ hue })} />}
            {settings.background === "image" && (
              <ImageLibrary
                label="Background image"
                items={backgrounds.items}
                value={background?.id ?? null}
                onChange={(imageId) => update({ imageId })}
                onAdd={addBackground}
                onRemove={(id) => backgrounds.remove(id)}
              />
            )}
          </Section>

          <Section title="App">
            <div className="flex gap-2">
              <Button onClick={logo ? () => setLogo(null) : chooseLogo} className="shrink-0">
                {logo ? "Remove logo" : "Add logo…"}
              </Button>
              <Input
                aria-label="App name"
                placeholder="App name"
                value={settings.appName}
                onChange={(event) => update({ appName: event.currentTarget.value })}
                className="min-w-0 flex-1"
              />
            </div>
          </Section>

          <Section title="Export">
            {isVideoMedia && (
              <Choice
                label="Export"
                hideLabel
                value={exportKind}
                onChange={(kind) => {
                  setExportKind(kind);
                  setScale(kind === "video" ? "1" : "2");
                }}
                options={[
                  { value: "image", label: "Image" },
                  { value: "video", label: "Video" },
                ]}
              />
            )}
            <Choice label="Scale" value={scales.includes(scale) ? scale : scales[0]} onChange={setScale} options={scales.map((s) => ({ value: s, label: `${s}×` }))} />
            <p className="text-(--ui-muted-foreground) tabular-nums">
              {Math.round(size.width * Number(scale))} × {Math.round(size.height * Number(scale))}
              {exportKind === "video" && isVideoMedia ? " · MP4 · 60 fps" : " · PNG"}
            </p>
            <div className="flex gap-2">
              {exportKind === "image" && (
                <Button className="flex-1" disabled={!media} onClick={copy}>
                  Copy
                </Button>
              )}
              <Button
                className="flex-1"
                data-variant="solid"
                disabled={!media || exporting !== null}
                onClick={exportKind === "video" && isVideoMedia ? saveVideo : saveImage}
              >
                {exporting !== null ? `Exporting ${Math.round(exporting * 100)}%` : exportKind === "video" && isVideoMedia ? "Export video" : "Save image"}
              </Button>
            </div>
          </Section>
        </>
      }
    />
  );
}

