import {
  ALL_FORMATS,
  AudioBufferSink,
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  Input,
  Mp4OutputFormat,
  Output,
  QUALITY_VERY_HIGH,
  canEncodeAudio,
  getFirstEncodableVideoCodec,
} from "mediabunny";
import { createCanvas } from "../canvas";
import { autoTone } from "./status-bar";
import { canvasSize, renderMockup, type Assets, type MockupSettings } from "./render";

export async function hasAudioTrack(file: Blob) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    return (await input.getPrimaryAudioTrack()) !== null;
  } catch {
    return false;
  } finally {
    input.dispose();
  }
}

export async function exportVideo({
  file,
  settings,
  assets,
  scale,
  fps = 60,
  onProgress,
  signal,
}: {
  file: Blob;
  settings: MockupSettings;
  assets: Assets;
  scale: number;
  fps?: number;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) throw new Error("That file has no video track.");
    if (!(await videoTrack.canDecode())) throw new Error("This browser can't decode that video.");
    const audioTrack = settings.audio ? await input.getPrimaryAudioTrack() : null;
    const start = await videoTrack.getFirstTimestamp();
    const duration = (await videoTrack.computeDuration()) - start;

    const base = canvasSize(settings.aspect);
    const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
    const width = even(base.width * scale);
    const height = even(base.height * scale);
    const canvas = createCanvas(width, height);

    const codec = await getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width, height });
    if (!codec) throw new Error("This browser can't encode video.");

    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const videoSource = new CanvasSource(canvas, { codec, bitrate: QUALITY_VERY_HIGH, keyFrameInterval: 2 });
    output.addVideoTrack(videoSource, { frameRate: fps });

    let audioSource: AudioBufferSource | null = null;
    if (audioTrack && (await audioTrack.canDecode())) {
      const audioCodec = (await canEncodeAudio("aac")) ? "aac" : (await canEncodeAudio("opus")) ? "opus" : null;
      if (audioCodec) {
        audioSource = new AudioBufferSource({ codec: audioCodec, bitrate: 192_000 });
        output.addAudioTrack(audioSource);
      }
    }

    signal?.addEventListener("abort", () => void output.cancel(), { once: true });
    await output.start();

    const audio = (async () => {
      if (!audioSource || !audioTrack) return;
      for await (const { buffer } of new AudioBufferSink(audioTrack).buffers(start, start + duration)) {
        if (signal?.aborted) return;
        await audioSource.add(buffer);
      }
      audioSource.close();
    })();

    const video = (async () => {
      const frames = Math.max(1, Math.floor(duration * fps));
      const timestamps = Array.from({ length: frames }, (_, i) => start + i / fps);
      const sink = new CanvasSink(videoTrack, { poolSize: 2 });
      let tone = assets.tone;
      let i = 0;
      for await (const frame of sink.canvasesAtTimestamps(timestamps)) {
        if (signal?.aborted) return;
        if (frame) {
          const mediaSize = { width: frame.canvas.width, height: frame.canvas.height };
          if (settings.statusBar === "auto" && i % 30 === 0) tone = autoTone(frame.canvas, mediaSize);
          renderMockup(canvas, settings, { ...assets, media: frame.canvas, mediaSize, tone }, { scale: width / base.width });
        }
        await videoSource.add(i / fps, 1 / fps);
        onProgress?.((i + 1) / frames);
        i++;
      }
      videoSource.close();
    })();

    await Promise.all([audio, video]);
    if (signal?.aborted) throw new DOMException("Export cancelled", "AbortError");
    await output.finalize();
    return new Blob([output.target.buffer!], { type: "video/mp4" });
  } finally {
    input.dispose();
  }
}
