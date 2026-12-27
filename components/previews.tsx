"use client";

import { useEffect, useRef } from "react";
import { sizeOf } from "@/lib/canvas";
import { findColor, findDevice } from "@/lib/iphone/devices";
import { loadFrame } from "@/lib/iphone/frame";
import { DEFAULT_SETTINGS, renderMockup } from "@/lib/iphone/render";
import { renderPortrait, samplePage } from "@/lib/portrait";

const CLASS = "aspect-[16/10] w-full rounded-lg object-cover";

export function PortraitPreview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current) return;
    const page = samplePage();
    renderPortrait(canvas.current, page, sizeOf(page), { kind: "hue", hue: 0.85 }, { shape: "16:9", layout: "center", corner: "top-left" }, 960);
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className={CLASS} />;
}

export function MockupPreview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    const device = findDevice(DEFAULT_SETTINGS.deviceId);
    loadFrame(device, findColor(device, DEFAULT_SETTINGS.colorId)).then((frame) => {
      if (cancelled || !canvas.current) return;
      renderMockup(
        canvas.current,
        { ...DEFAULT_SETTINGS, aspect: "16:9", zoom: 1, background: "gradient", hue: 0.08, statusBar: "light" },
        { frame, media: null, mediaSize: null, backgroundImage: null, logo: null, tone: "light", font: "system-ui" },
        { scale: 0.5, placeholder: true },
      );
    }, () => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className={CLASS} />;
}
