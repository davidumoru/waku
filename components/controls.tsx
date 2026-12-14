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
import type { ReactNode } from "react";
import { hueGradientCss } from "@/lib/portrait";
import type { StoredImage } from "@/lib/store";

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-(--ui-border) px-5 py-4 last:border-b-0">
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
    <ColorPicker aria-label={label} value={value} onValueChange={onChange} format="hex" className="flex items-center gap-2">
      <ColorPickerSwatches aria-label={`${label} presets`} className="flex! flex-1 flex-wrap gap-2!">
        {swatches.map((swatch) => (
          <ColorPickerSwatchItem key={swatch} value={swatch} className="size-6! rounded-full!" />
        ))}
      </ColorPickerSwatches>
      <Popover>
        <PopoverTrigger aria-label={`Custom ${label.toLowerCase()}`} className="rounded-full p-0.5 ring-1 ring-(--ui-border)">
          <ColorPickerSwatch className="size-6! rounded-full!" />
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
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {items.length > 0 && (
          <RadioGroup aria-label={label} value={value} onValueChange={(id) => id && onChange(id)} className="flex-row! flex-wrap gap-2!">
            {items.map((item, index) => (
              <Radio
                key={item.id}
                value={item.id}
                aria-label={`${label} ${index + 1}`}
                render={(props) => (
                  <button
                    {...props}
                    className="size-11 rounded-md bg-cover bg-center ring-1 ring-black/10 outline-offset-2 data-checked:outline-2 data-checked:outline-(--ui-foreground)"
                    style={{ backgroundImage: `url(${item.url})` }}
                  />
                )}
              />
            ))}
          </RadioGroup>
        )}
        <Button onClick={onAdd} className="h-11! px-3!">
          Add image…
        </Button>
      </div>
      {value && items.some((item) => item.id === value) && (
        <Button onClick={() => onRemove(value)} className="self-start text-(--ui-muted-foreground)">
          Remove selected
        </Button>
      )}
    </div>
  );
}
