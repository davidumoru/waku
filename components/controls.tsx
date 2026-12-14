"use client";

import { Button } from "@ui-sdk/react/button";
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerEyeDropper,
  ColorPickerInput,
  ColorPickerSlider,
  ColorPickerSliderThumb,
  ColorPickerSwatch,
  ColorPickerSwatches,
  ColorPickerSwatchItem,
} from "@ui-sdk/react/color-picker";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { Radio, RadioGroup } from "@ui-sdk/react/radio";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { Slider, SliderControl, SliderIndicator, SliderThumb, SliderTrack, SliderValue } from "@ui-sdk/react/slider";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Kbd } from "@/components/shell";
import { hueGradientCss } from "@/lib/portrait";
import type { StoredImage } from "@/lib/store";

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-(--ui-border) px-5 pt-4 pb-5 first:pt-[13px] last:border-b-0">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h2 className="text-[11px] font-medium tracking-[0.06em] text-(--ui-muted-foreground) uppercase">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; disabled?: boolean }[];
  onChange: (value: T) => void;
  hideLabel?: boolean;
}) {
  const control = (
    <SegmentedControl
      aria-label={hideLabel ? label : undefined}
      value={value}
      onValueChange={(next) => next && onChange(next as T)}
      className="w-full"
    >
      <SegmentedControlIndicator />
      {options.map((option) => (
        <SegmentedControlItem key={option.value} value={option.value} disabled={option.disabled} className="min-w-0 px-2">
          {option.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
  if (hideLabel) return control;
  return (
    <Field className="gap-1.5">
      <FieldLabel className="text-(--ui-muted-foreground)">{label}</FieldLabel>
      {control}
    </Field>
  );
}

export function Range({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  return (
    <Field className="gap-1.5">
      <Slider
        value={value}
        min={min}
        max={max}
        step={step}
        format={format}
        onValueChange={(next) => onChange(next as number)}
        className="min-w-0"
      >
        <div className="flex items-center justify-between">
          <FieldLabel className="text-(--ui-muted-foreground)">{label}</FieldLabel>
          <SliderValue className="text-(--ui-muted-foreground) tabular-nums" />
        </div>
        <SliderControl>
          <SliderTrack>
            <SliderIndicator />
            <SliderThumb />
          </SliderTrack>
        </SliderControl>
      </Slider>
    </Field>
  );
}

export function HueSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <Slider value={value} min={0} max={1} step={0.005} onValueChange={(next) => onChange(next as number)} className="min-w-0" data-hue>
      <SliderControl>
        <SliderTrack style={{ background: hueGradientCss() }} className="h-2.5! rounded-full!">
          <SliderThumb aria-label="Hue" />
        </SliderTrack>
      </SliderControl>
    </Slider>
  );
}

export function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-(--ui-foreground)">
      {label}
      <Switch checked={checked} onCheckedChange={onChange}>
        <SwitchThumb />
      </Switch>
    </label>
  );
}

export function ColorField({
  label,
  value,
  swatches,
  onChange,
}: {
  label: string;
  value: string;
  swatches: string[];
  onChange: (value: string) => void;
}) {
  return (
    <ColorPicker aria-label={label} value={value} onValueChange={onChange} format="hex" className="w-full max-w-none flex-row! flex-wrap items-center gap-2!">
      <ColorPickerSwatches aria-label={`${label} presets`} className="flex! flex-wrap gap-2!">
        {swatches.map((swatch) => (
          <ColorPickerSwatchItem
            key={swatch}
            value={swatch}
            aria-label={swatch}
            className="size-[22px]! rounded-full! shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] ring-offset-2 ring-offset-(--ui-muted) outline-offset-4! transition-[box-shadow,scale] duration-150 ease-out not-focus-visible:outline-0! hover:ring-[1.5px] hover:ring-(--ui-input) data-selected:ring-[1.5px] data-selected:ring-(--ui-foreground) motion-reduce:transition-none"
          />
        ))}
      </ColorPickerSwatches>
      <Popover>
        <PopoverTrigger
          aria-label={`Custom ${label.toLowerCase()}`}
          data-swatch=""
          className="size-[22px] shrink-0 rounded-full border-0 bg-[conic-gradient(from_180deg,#f43f3f,#f7931e,#f5d90a,#3ddc6b,#22c3e6,#4f6fe0,#f06bb4,#f43f3f)] p-[5px]"
        >
          <ColorPickerSwatch className="size-full! rounded-full! ring-2 ring-(--ui-muted)" />
        </PopoverTrigger>
        <PopoverContent sideOffset={8} className="flex w-60 flex-col gap-3 rounded-xl border border-(--ui-border) bg-(--ui-background) p-3 shadow-xl">
          <ColorPickerArea className="h-36 rounded-md">
            <ColorPickerAreaThumb />
          </ColorPickerArea>
          <ColorPickerSlider channel="hue">
            <ColorPickerSliderThumb />
          </ColorPickerSlider>
          <div className="flex gap-2">
            <ColorPickerInput aria-label="Hex" />
            <ColorPickerEyeDropper aria-label="Pick from screen" className="data-unsupported:hidden" />
          </div>
        </PopoverContent>
      </Popover>
    </ColorPicker>
  );
}

export function ImageLibrary({
  label,
  items,
  value,
  onChange,
  onAdd,
  onRemove,
}: {
  label: string;
  items: StoredImage[];
  value: string | null;
  onChange: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.length > 0 && (
        <RadioGroup aria-label={label} value={value} onValueChange={(id) => id && onChange(id)} className="contents!">
          {items.map((item, index) => (
            <div key={item.id} className="group relative">
              <Radio
                value={item.id}
                aria-label={`${label} ${index + 1}`}
                render={(props) => (
                  <button
                    {...props}
                    data-swatch=""
                    className="block size-12 rounded-lg bg-cover bg-center outline-offset-2 [box-shadow:inset_0_0_0_1px_oklch(0_0_0/0.1)] data-checked:outline-2 data-checked:outline-(--ui-foreground)"
                    style={{ backgroundImage: `url(${item.url})` }}
                  />
                )}
              />
              {item.id === value && (
                <button
                  type="button"
                  aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}
                  onClick={() => onRemove(item.id)}
                  className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-(--ui-foreground) text-(--ui-background) shadow-sm transition-[scale,opacity] duration-150 ease-out before:absolute before:-inset-1.5 hover:scale-110 active:scale-95 motion-reduce:transition-none"
                >
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-2.5">
                    <path d="m4 4 8 8M12 4l-8 8" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </RadioGroup>
      )}
      <button
        type="button"
        onClick={onAdd}
        aria-label={`Add ${label.toLowerCase()}`}
        className="flex size-12 items-center justify-center rounded-lg border border-dashed border-(--ui-input) text-(--ui-muted-foreground) transition-[color,border-color,background-color,scale] duration-150 ease-out hover:border-(--ui-foreground) hover:bg-(--ui-background) hover:text-(--ui-foreground) active:scale-95 motion-reduce:transition-none"
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="size-4">
          <path d="M8 3.5v9M3.5 8h9" />
        </svg>
      </button>
    </div>
  );
}

const SWAP = "absolute inset-0 flex items-center justify-center gap-1.5 transition-[opacity,scale,filter] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none";

export function ActionButton({
  children,
  done,
  shortcut,
  onAction,
  solid,
  disabled,
  progress,
}: {
  children: ReactNode;
  done: string;
  shortcut?: { key: string; label: string };
  onAction: () => Promise<boolean | void>;
  solid?: boolean;
  disabled?: boolean;
  progress?: number | null;
}) {
  const [state, setState] = useState<"idle" | "done">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = async () => {
    const ok = await onAction();
    if (ok === false) return;
    setState("done");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1600);
  };
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    if (!shortcut || disabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== shortcut.key) return;
      const target = event.target as HTMLElement;
      if (/^(INPUT|TEXTAREA)$/.test(target.tagName) || target.isContentEditable) return;
      if (shortcut.key === "c" && window.getSelection()?.toString()) return;
      event.preventDefault();
      latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut, disabled]);
  const idle = state === "idle";
  return (
    <Button
      data-variant={solid ? "solid" : undefined}
      disabled={disabled}
      onClick={progress === undefined ? run : () => void run()}
      aria-keyshortcuts={shortcut && progress == null ? `Meta+${shortcut.key.toUpperCase()}` : undefined}
      className="relative flex-1 overflow-hidden"
    >
      {progress != null && (
        <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-current/15 transition-[width] duration-200 ease-out motion-reduce:transition-none" style={{ width: `${progress * 100}%` }} />
      )}
      <span aria-hidden={!idle} className={`${SWAP} ${idle ? "" : "scale-[0.25] opacity-0 blur-[4px]"}`}>
        {children}
        {shortcut && progress == null && <span aria-hidden="true" className="opacity-60"><Kbd>{shortcut.label}</Kbd></span>}
      </span>
      <span aria-hidden={idle} className={`${SWAP} ${idle ? "scale-[0.25] opacity-0 blur-[4px]" : ""}`}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3.5">
          <path d="m3.5 8.5 3 3 6-7" />
        </svg>
        {done}
      </span>
      <span aria-hidden="true" className="invisible flex gap-1.5">{children}{shortcut && <Kbd>{shortcut.label}</Kbd>}</span>
      <span role="status" className="sr-only">{idle ? "" : done}</span>
    </Button>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Button aria-label={label} onClick={onClick} className="size-8! shrink-0 p-0! text-(--ui-muted-foreground) hover:text-(--ui-foreground)">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
        {children}
      </svg>
    </Button>
  );
}

export function MediaRow({
  thumb,
  title,
  detail,
  onReplace,
  onRemove,
  children,
}: {
  thumb: string;
  title: string;
  detail: string;
  onReplace: () => void;
  onRemove: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="size-10 shrink-0 rounded-md bg-(--ui-background) bg-cover bg-center [box-shadow:inset_0_0_0_1px_oklch(0_0_0/0.1)]"
        style={{ backgroundImage: `url(${thumb})` }}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium" title={title}>
          {title}
        </span>
        <span className="text-xs text-(--ui-muted-foreground) tabular-nums">{detail}</span>
      </div>
      {children}
      <IconButton label="Replace" onClick={onReplace}>
        <path d="M2.5 8a5.5 5.5 0 0 1 9.5-3.75M13.5 8A5.5 5.5 0 0 1 4 11.75" />
        <path d="M12.5 2v2.5H10M3.5 14v-2.5H6" />
      </IconButton>
      <IconButton label="Remove" onClick={onRemove}>
        <path d="m4.5 4.5 7 7M11.5 4.5l-7 7" />
      </IconButton>
    </div>
  );
}

export { IconButton };
