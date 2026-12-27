"use client";

import { Input } from "@ui-sdk/react/input";
import { Radio, RadioGroup } from "@ui-sdk/react/radio";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@ui-sdk/react/select";
import { toast } from "@ui-sdk/react/toast";
import { useEffect, useMemo, useRef, useState } from "react";
import { Choice, ColorField, HueSlider, ImageLibrary, Section, SwitchRow } from "@/components/controls";
import { ExportActions, MediaSection, mediaMeta, useMedia, useVideoExport } from "@/components/media";
import { DropTarget, Stage, ToolShell, type Box } from "@/components/shell";
import { createCanvas, paletteFrom, sizeOf, toBlob } from "@/lib/canvas";
import { copyImage, download, isTyping, loadImage, onVideoFrame, pickFile, stamp } from "@/lib/files";
import { DEVICES, findColor, findDevice } from "@/lib/iphone/devices";
import { frameFromImage, loadFrame, type FrameAsset } from "@/lib/iphone/frame";
import {
  ASPECTS,
  DEFAULT_SETTINGS,
  ZOOMS,
  canvasSize,
  layoutMockup,
  renderMockup,
  type Assets,
} from "@/lib/iphone/render";
import { autoTone } from "@/lib/iphone/status-bar";
import { exportVideo } from "@/lib/video";
import { useImageLibrary, usePersistentState } from "@/lib/store";

const BASE_SWATCHES = ["#ffffff", "#000000", "#f5f5f4", "#e7e5e4", "#dbeafe", "#fde68a", "#fecdd3"];
const SWATCH =
  "size-[22px] rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14),inset_0_1px_0_rgb(255_255_255/0.3)] ring-offset-2 ring-offset-(--ui-muted) outline-offset-4 transition-[box-shadow,scale] duration-150 ease-out hover:ring-[1.5px] hover:ring-(--ui-input) data-checked:ring-[1.5px] data-checked:ring-(--ui-foreground) motion-reduce:transition-none";
const CUSTOM = "custom:";

function clip(box: Box): Box {
  const n = (v: string) => parseFloat(v);
  const left = Math.max(0, n(box.left));
  const top = Math.max(0, n(box.top));
  const right = Math.min(100, n(box.left) + n(box.width));
  const bottom = Math.min(100, n(box.top) + n(box.height));
  return { left: `${left}%`, top: `${top}%`, width: `${right - left}%`, height: `${bottom - top}%`, borderRadius: box.borderRadius };
}

export function IphoneTool() {
  const [settings, update] = usePersistentState("waku:iphone", DEFAULT_SETTINGS);
  const backgrounds = useImageLibrary("backgrounds");
  const frames = useImageLibrary("frames");
  const [frame, setFrame] = useState<FrameAsset | null>(null);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [palette, setPalette] = useState<string[]>([]);
  const [exportKind, setExportKind] = useState<"image" | "video">("image");
  const [scale, setScale] = useState("2");
  const { media, playing, setPlaying, choose, remove, dragging } = useMedia({
    audio: settings.audio,
    onLoad: (media) => {
      setPalette(paletteFrom(media.element, 5));
      setExportKind(media.kind);
      setScale(media.kind === "video" ? "1" : "2");
    },
  });
  const exporter = useVideoExport();
  const canvas = useRef<HTMLCanvasElement>(null);

  const customFrameId = settings.deviceId.startsWith(CUSTOM) ? settings.deviceId.slice(CUSTOM.length) : null;
  const customFrame = frames.items.find((item) => item.id === customFrameId) ?? null;
  const device = findDevice(settings.deviceId);
  const color = findColor(device, settings.colorId);
  const background = backgrounds.items.find((item) => item.id === settings.imageId) ?? null;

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
    loadFrame(device, color).then(
      (asset) => !cancelled && setFrame(asset),
      () => !cancelled && toast.error(`Couldn't load the ${device.name} frame.`),
    );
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
    }),
    [settings.mode, settings.background, frame, media, background, logo],
  );

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const auto = settings.statusBar === "auto" && media;
    let tone = auto ? autoTone(media.element, media.size) : assets.tone;
    let badgeColor: string | undefined;
    const draw = () => {
      badgeColor = renderMockup(target, settings, { ...assets, tone }, { scale: 1, placeholder: true, badgeColor }).badgeColor;
    };
    draw();
    if (media?.kind !== "video") return;
    let sampled = performance.now();
    return onVideoFrame(media.element, (now) => {
      if (now - sampled > 500) {
        if (auto) tone = autoTone(media.element, media.size);
        badgeColor = undefined;
        sampled = now;
      }
      draw();
    });
  }, [media, settings, assets]);

  const addFrame = async () => {
    const file = await pickFile("image/png,image/webp");
    if (!file) return;
    try {
      frameFromImage(await loadImage(file));
      const id = await frames.add(file);
      update({ mode: "frame", deviceId: CUSTOM + id });
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const addBackground = async () => {
    const file = await pickFile("image/*");
    if (!file) return;
    try {
      const id = await backgrounds.add(file);
      update({ background: "image", imageId: id });
    } catch {
      toast.error("Couldn't read that image.");
    }
  };

  const chooseLogo = async () => {
    const file = await pickFile("image/*");
    if (!file) return;
    try {
      setLogo(await loadImage(file));
    } catch {
      toast.error("Couldn't read that image.");
    }
  };

  const renderStill = () => {
    const target = createCanvas(1, 1);
    const tone = media && settings.statusBar === "auto" ? autoTone(media.element, media.size) : "light";
    renderMockup(target, settings, { ...assets, tone }, { scale: Number(scale) });
    return target;
  };

  const exportMp4 = () => {
    if (media?.kind !== "video") return Promise.resolve(false);
    const factor = Number(scale);
    const base = canvasSize(settings.aspect);
    const target = createCanvas(1, 1);
    let tone = assets.tone;
    let badgeColor: string | undefined;
    return exporter.run(`Mockup ${stamp()}.mp4`, (signal, onProgress) =>
      exportVideo({
        file: media.file,
        size: { width: base.width * factor, height: base.height * factor },
        audio: settings.audio,
        signal,
        onProgress,
        draw: (frame, index) => {
          const mediaSize = { width: frame.width, height: frame.height };
          if (index % 30 === 0) {
            if (settings.statusBar === "auto") tone = autoTone(frame, mediaSize);
            badgeColor = undefined;
          }
          badgeColor = renderMockup(target, settings, { ...assets, media: frame, mediaSize, tone }, { scale: factor, badgeColor }).badgeColor;
          return target;
        },
      }),
    );
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || (event.target as HTMLElement).closest("[role=slider],[role=radiogroup],[role=listbox]")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const index = ZOOMS.indexOf(settings.zoom);
      if (event.key === "+" || event.key === "=") update({ zoom: ZOOMS[Math.min(ZOOMS.length - 1, (index < 0 ? 2 : index) + 1)] });
      else if (event.key === "-") update({ zoom: ZOOMS[Math.max(0, (index < 0 ? 2 : index) - 1)] });
      else if (event.key === "0") update({ zoom: DEFAULT_SETTINGS.zoom });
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
    return [...new Set(list.map((c) => c.toLowerCase()))].slice(0, 7);
  }, [palette]);

  const size = canvasSize(settings.aspect);
  const isVideoMedia = media?.kind === "video";
  const exportsVideo = exportKind === "video" && isVideoMedia;
  const scales = exportsVideo ? ["1", "1.5", "2"] : ["1", "2", "3"];
  const activeScale = scales.includes(scale) ? scale : scales[0];
  const output = `${Math.round(size.width * Number(activeScale))} × ${Math.round(size.height * Number(activeScale))}`;
  const layout = layoutMockup(settings, assets, 1);
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const screenBox: Box = {
    left: pct(layout.screen.x, layout.W),
    top: pct(layout.screen.y, layout.H),
    width: pct(layout.screen.width, layout.W),
    height: pct(layout.screen.height, layout.H),
    borderRadius: `${pct(layout.radius, layout.screen.width)} / ${pct(layout.radius, layout.screen.height)}`,
  };

  return (
    <ToolShell
      title="iPhone mockup"
      meta={[
        ...mediaMeta(media),
        { icon: "canvas", name: "Output", label: output },
      ]}
      stage={
        <Stage dragging={dragging} checker={settings.background === "none"}>
          <canvas ref={canvas} role="img" aria-label="Mockup preview" />
          {!media && (
            <DropTarget box={clip(screenBox)} onClick={choose} label="Drop, paste or click to add a screenshot or recording" hint="PNG, JPEG, MP4 or MOV" />
          )}
        </Stage>
      }
      actions={
        <ExportActions
          video={exportsVideo}
          progress={exporter.progress}
          disabled={!media}
          onExportVideo={exportMp4}
          onCopy={() => copyImage(toBlob(renderStill()))}
          onSave={async () => download(await toBlob(renderStill()), `Mockup ${stamp()}.png`)}
        />
      }
      sidebar={
        <>
          {media && (
            <MediaSection
              media={media}
              playing={playing}
              onPlayingChange={setPlaying}
              onReplace={choose}
              onRemove={remove}
              audio={settings.audio}
              onAudioChange={(audio) => update({ audio })}
            />
          )}

          <Section
            title="Device"
            action={
              settings.mode === "frame" && (
                <button type="button" onClick={addFrame} className="text-xs text-(--ui-muted-foreground) transition-colors duration-150 hover:text-(--ui-foreground)">
                  Upload frame
                </button>
              )
            }
          >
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
                  <SelectTrigger aria-label="Model" className="w-full">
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
                {customFrameId ? (
                  <button
                    type="button"
                    onClick={() => {
                      frames.remove(customFrameId);
                      update({ deviceId: DEFAULT_SETTINGS.deviceId });
                    }}
                    className="self-start text-xs text-(--ui-muted-foreground) transition-colors duration-150 hover:text-(--ui-foreground)"
                  >
                    Delete this frame
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <RadioGroup aria-label="Color" value={color.id} onValueChange={(colorId) => colorId && update({ colorId })} className="flex-row! gap-2!">
                      {device.colors.map((c) => (
                        <Radio
                          key={c.id}
                          value={c.id}
                          aria-label={c.name}
                          render={(props) => (
                            <button
                              {...props}
                              data-swatch=""
                              className={SWATCH}
                              style={{
                                background: `linear-gradient(160deg, color-mix(in oklab, ${c.metal} 82%, white), ${c.metal} 55%, color-mix(in oklab, ${c.metal} 88%, black))`,
                              }}
                            />
                          )}
                        />
                      ))}
                    </RadioGroup>
                    <span className="truncate text-(--ui-muted-foreground)">{color.name}</span>
                  </div>
                )}
              </>
            ) : (
              <Choice
                label="Corners"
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
            {settings.statusBar !== "none" && settings.mode !== "frame" && (
              <SwitchRow label="Dynamic Island" checked={settings.island} onChange={(island) => update({ island })} />
            )}
          </Section>

          <Section title="Layout">
            <Choice label="Canvas" value={settings.aspect} onChange={(aspect) => update({ aspect })} options={ASPECTS} />
            <Choice
              label="Zoom"
              value={String(ZOOMS.includes(settings.zoom) ? settings.zoom : DEFAULT_SETTINGS.zoom)}
              onChange={(zoom) => update({ zoom: Number(zoom) })}
              options={ZOOMS.map((z) => ({ value: String(z), label: `${z}×` }))}
            />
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

          <Section title="App badge">
            <div className="flex items-center gap-2">
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={chooseLogo}
                  aria-label={logo ? "Replace logo" : "Add logo"}
                  className="flex size-8 items-center justify-center rounded-lg border border-dashed border-(--ui-input) bg-cover bg-center text-(--ui-muted-foreground) transition-[color,border-color,background-color,scale] duration-150 ease-out hover:border-(--ui-foreground) hover:text-(--ui-foreground) active:scale-95 data-filled:border-solid data-filled:border-transparent data-filled:[box-shadow:inset_0_0_0_1px_oklch(0_0_0/0.1)] motion-reduce:transition-none"
                  data-filled={logo ? "" : undefined}
                  style={logo ? { backgroundImage: `url(${logo.src})` } : undefined}
                >
                  {!logo && (
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="size-4">
                      <path d="M8 3.5v9M3.5 8h9" />
                    </svg>
                  )}
                </button>
                {logo && (
                  <button
                    type="button"
                    aria-label="Remove logo"
                    onClick={() => setLogo(null)}
                    className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-(--ui-foreground) text-(--ui-background) before:absolute before:-inset-1.5"
                  >
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-2">
                      <path d="m4 4 8 8M12 4l-8 8" />
                    </svg>
                  </button>
                )}
              </div>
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
                  { value: "image", label: "PNG" },
                  { value: "video", label: "MP4 · 60 fps" },
                ]}
              />
            )}
            <Choice label="Scale" value={activeScale} onChange={setScale} options={scales.map((s) => ({ value: s, label: `${s}×` }))} />
          </Section>
        </>
      }
    />
  );
}
