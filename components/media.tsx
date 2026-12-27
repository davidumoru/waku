"use client";

import { toast } from "@ui-sdk/react/toast";
import { useEffect, useRef, useState } from "react";
import { ActionButton, IconButton, MediaRow, Section, SwitchRow } from "@/components/controls";
import type { Meta } from "@/components/shell";
import { sizeOf, type Size } from "@/lib/canvas";
import { download, formatBytes, isImage, isVideo, loadImage, loadVideo, pickFile, thumbnail, useFileIntake } from "@/lib/files";
import { hasAudioTrack } from "@/lib/video";

export type Media =
  | { kind: "image"; file: File; element: HTMLImageElement; size: Size; thumb: string }
  | { kind: "video"; file: File; element: HTMLVideoElement; size: Size; thumb: string; duration: number; hasAudio: boolean };

const MEDIA_TYPES = "image/*,video/mp4,video/quicktime,video/webm,.mov";
const COPY_KEY = { key: "c", label: "⌘C" };
const SAVE_KEY = { key: "s", label: "⌘S" };

export function useMedia({ audio, onLoad }: { audio: boolean; onLoad?: (media: Media) => void }) {
  const [media, setMedia] = useState<Media | null>(null);
  const [playing, setPlaying] = useState(true);
  const video = useRef<HTMLVideoElement | null>(null);
  const element = media?.element;

  useEffect(() => {
    const current = video.current;
    if (!current || media?.kind !== "video") return;
    current.muted = !audio;
    if (!playing) return current.pause();
    current.play().catch(() => {
      current.muted = true;
      current.play().catch(() => {});
    });
  }, [media, playing, audio]);

  useEffect(() => {
    if (!element) return;
    return () => {
      if (element instanceof HTMLVideoElement) element.pause();
      URL.revokeObjectURL(element.src);
    };
  }, [element]);

  const take = async (file: File) => {
    try {
      let next: Media;
      if (isVideo(file)) {
        const loaded = await loadVideo(file);
        const size = sizeOf(loaded);
        next = { kind: "video", file, element: loaded, size, thumb: thumbnail(loaded, size), duration: loaded.duration, hasAudio: false };
        video.current = loaded;
        setPlaying(true);
        const shown = next;
        hasAudioTrack(file).then((hasAudio) => hasAudio && setMedia((current) => (current === shown ? { ...shown, hasAudio } : current)));
      } else {
        const loaded = await loadImage(file);
        next = { kind: "image", file, element: loaded, size: sizeOf(loaded), thumb: loaded.src };
        video.current = null;
      }
      setMedia(next);
      onLoad?.(next);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const choose = async () => {
    const file = await pickFile(MEDIA_TYPES);
    if (file) take(file);
  };

  const dragging = useFileIntake(take, (file) => isImage(file) || isVideo(file));

  return { media, playing, setPlaying, choose, remove: () => setMedia(null), dragging };
}

export function mediaMeta(media: Media | null): Meta[] {
  if (!media) return [];
  const video = media.kind === "video";
  return [{ icon: video ? "video" : "media", name: video ? "Video" : "Screenshot", label: `${media.size.width} × ${media.size.height}` }];
}

export function useVideoExport() {
  const [progress, setProgress] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const run = async (name: string, encode: (signal: AbortSignal, onProgress: (progress: number) => void) => Promise<Blob>) => {
    if (abort.current) {
      abort.current.abort();
      return false;
    }
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    let shown = 0;
    try {
      const blob = await encode(controller.signal, (value) => {
        const percent = Math.floor(value * 100);
        if (percent === shown) return;
        shown = percent;
        setProgress(percent / 100);
      });
      download(blob, name);
      return true;
    } catch (error) {
      if ((error as Error).name !== "AbortError" && !controller.signal.aborted) toast.error("Export failed", { description: (error as Error).message });
      return false;
    } finally {
      abort.current = null;
      setProgress(null);
    }
  };

  return { progress, run };
}

async function attempt(task: () => Promise<unknown>) {
  try {
    await task();
    return true;
  } catch (error) {
    toast.error((error as Error).message);
    return false;
  }
}

export function ExportActions({
  video,
  progress,
  disabled,
  onExportVideo,
  onCopy,
  onSave,
}: {
  video: boolean;
  progress: number | null;
  disabled: boolean;
  onExportVideo: () => Promise<boolean>;
  onCopy: () => Promise<unknown>;
  onSave: () => Promise<unknown>;
}) {
  return (
    <div className="flex gap-2">
      {video ? (
        <ActionButton done="Exported" shortcut={SAVE_KEY} solid progress={progress} onAction={onExportVideo}>
          {progress !== null ? `Cancel · ${Math.round(progress * 100)}%` : "Export video"}
        </ActionButton>
      ) : (
        <>
          <ActionButton done="Copied" shortcut={COPY_KEY} disabled={disabled} onAction={() => attempt(onCopy)}>
            Copy
          </ActionButton>
          <ActionButton done="Saved" shortcut={SAVE_KEY} solid disabled={disabled} onAction={() => attempt(onSave)}>
            Save
          </ActionButton>
        </>
      )}
    </div>
  );
}

export function MediaSection({
  media,
  playing,
  onPlayingChange,
  onReplace,
  onRemove,
  audio,
  onAudioChange,
}: {
  media: Media;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  onReplace: () => void;
  onRemove: () => void;
  audio: boolean;
  onAudioChange: (audio: boolean) => void;
}) {
  const size = formatBytes(media.file.size);
  return (
    <Section title={media.kind === "video" ? "Video" : "Screenshot"}>
      <MediaRow
        thumb={media.thumb}
        title={media.file.name || "Pasted image"}
        detail={media.kind === "video" ? `${size} · ${media.duration.toFixed(1)} s` : size}
        onReplace={onReplace}
        onRemove={onRemove}
      >
        {media.kind === "video" && (
          <IconButton label={playing ? "Pause" : "Play"} onClick={() => onPlayingChange(!playing)}>
            {playing ? <path d="M5.5 3.5v9M10.5 3.5v9" /> : <path d="M5 3.5v9l7.5-4.5z" />}
          </IconButton>
        )}
      </MediaRow>
      {media.kind === "video" && media.hasAudio && <SwitchRow label="Include audio" checked={audio} onChange={onAudioChange} />}
    </Section>
  );
}
