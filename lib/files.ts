"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { createCanvas, type Size } from "./canvas";

export function thumbnail(source: HTMLImageElement | HTMLVideoElement, size: Size) {
  const canvas = createCanvas(80, 80);
  const scale = Math.max(80 / size.width, 80 / size.height);
  canvas.getContext("2d")!.drawImage(source, (80 - size.width * scale) / 2, (80 - size.height * scale) / 2, size.width * scale, size.height * scale);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function formatBytes(bytes: number) {
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1e3)} KB`;
}

export function loadImage(src: string | Blob) {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => {
      if (typeof src !== "string") URL.revokeObjectURL(url);
      reject(new Error("Couldn't read that image."));
    };
    image.src = url;
  });
}

export function loadVideo(file: Blob) {
  const url = URL.createObjectURL(file);
  return new Promise<HTMLVideoElement>((resolve, reject) => {
    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onloadeddata = () => resolve(video);
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This browser can't play that video."));
    };
    video.src = url;
  });
}

export function onVideoFrame(video: HTMLVideoElement, draw: (now: number) => void) {
  let frame = 0;
  let shown = video.currentTime;
  const tick = (now: number) => {
    if (video.currentTime !== shown) {
      shown = video.currentTime;
      draw(now);
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

export function isImage(file: File) {
  return file.type.startsWith("image/");
}

export function isVideo(file: File) {
  return file.type.startsWith("video/") || /\.(mov|mp4|m4v|webm)$/i.test(file.name);
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function copyImage(blob: Blob | Promise<Blob>) {
  // Safari only allows clipboard writes started in the same task as the click, so the promise goes in unresolved.
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  } catch {
    throw new Error("Couldn't copy. Allow clipboard access for this site, or use Save.");
  }
}

export function stamp() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} at ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`;
}

export function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

export function useFileIntake(onFile: (file: File) => void, accepts: (file: File) => boolean) {
  const [dragging, setDragging] = useState(false);
  const take = useEffectEvent((files: FileList | null | undefined) => {
    const file = [...(files ?? [])].find(accepts);
    if (file) onFile(file);
  });

  useEffect(() => {
    let depth = 0;
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files");
    const onPaste = (event: ClipboardEvent) => {
      if (isTyping(event.target)) return;
      take(event.clipboardData?.files);
    };
    const onEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth++;
      setDragging(true);
    };
    const onLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const onOver = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      take(event.dataTransfer?.files);
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  return dragging;
}

export function pickFile(accept: string) {
  return new Promise<File | null>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}
