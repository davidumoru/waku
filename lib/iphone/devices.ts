export type DeviceColor = { id: string; name: string; metal: string };

export type Device = {
  id: string;
  name: string;
  file?: { model: string; view: string };
  colors: DeviceColor[];
};

const pro17: DeviceColor[] = [
  { id: "cosmic-orange", name: "Cosmic Orange", metal: "#e0763a" },
  { id: "deep-blue", name: "Deep Blue", metal: "#33405a" },
  { id: "silver", name: "Silver", metal: "#d5d6d8" },
];

const pro18: DeviceColor[] = [
  { id: "black", name: "Black", metal: "#2b2b2e" },
  { id: "burgundy", name: "Burgundy", metal: "#6b2a36" },
  { id: "glacier", name: "Glacier", metal: "#c7d9e2" },
  { id: "silver", name: "Silver", metal: "#d5d6d8" },
];

const duo: DeviceColor[] = [
  { id: "night-sky", name: "Night Sky", metal: "#1f2534" },
  { id: "star-white", name: "Star White", metal: "#ebeae5" },
];

const base16: DeviceColor[] = [
  { id: "black", name: "Black", metal: "#38383a" },
  { id: "white", name: "White", metal: "#f3f3ee" },
  { id: "pink", name: "Pink", metal: "#efc3d0" },
  { id: "teal", name: "Teal", metal: "#a3cdc8" },
  { id: "ultramarine", name: "Ultramarine", metal: "#5e78d6" },
];

const pro16: DeviceColor[] = [
  { id: "black-titanium", name: "Black Titanium", metal: "#3d3d3f" },
  { id: "white-titanium", name: "White Titanium", metal: "#e4e2dc" },
  { id: "natural-titanium", name: "Natural Titanium", metal: "#b9b3a8" },
  { id: "desert-titanium", name: "Desert Titanium", metal: "#c4a688" },
];

export const DEVICES: Device[] = [
  {
    id: "iphone-18-pro",
    name: "iPhone 18 Pro",
    colors: pro18,
  },
  {
    id: "iphone-18-pro-max",
    name: "iPhone 18 Pro Max",
    colors: pro18,
  },
  {
    id: "iphone-duo-open",
    name: "iPhone Duo (open)",
    file: { model: "iPhone Duo", view: "Inner Open Portrait" },
    colors: duo,
  },
  {
    id: "iphone-duo-closed",
    name: "iPhone Duo (closed)",
    file: { model: "iPhone Duo", view: "Outer Closed Portrait" },
    colors: duo,
  },
  {
    id: "iphone-17-pro",
    name: "iPhone 17 Pro",
    colors: pro17,
  },
  {
    id: "iphone-17-pro-max",
    name: "iPhone 17 Pro Max",
    colors: pro17,
  },
  {
    id: "iphone-air",
    name: "iPhone Air",
    colors: [
      { id: "space-black", name: "Space Black", metal: "#26272a" },
      { id: "cloud-white", name: "Cloud White", metal: "#efeee9" },
      { id: "light-gold", name: "Light Gold", metal: "#e5d6b6" },
      { id: "sky-blue", name: "Sky Blue", metal: "#bcd3e6" },
    ],
  },
  {
    id: "iphone-17",
    name: "iPhone 17",
    colors: [
      { id: "black", name: "Black", metal: "#2c2c2e" },
      { id: "white", name: "White", metal: "#ebebeb" },
      { id: "mist-blue", name: "Mist Blue", metal: "#a8bbd2" },
      { id: "sage", name: "Sage", metal: "#b6c0a2" },
      { id: "lavender", name: "Lavender", metal: "#c8b8dc" },
    ],
  },
  {
    id: "iphone-16-pro",
    name: "iPhone 16 Pro",
    colors: pro16,
  },
  {
    id: "iphone-16-pro-max",
    name: "iPhone 16 Pro Max",
    colors: pro16,
  },
  {
    id: "iphone-16-plus",
    name: "iPhone 16 Plus",
    colors: base16,
  },
  {
    id: "iphone-16",
    name: "iPhone 16",
    colors: base16,
  },
];

export function bezelPath(device: Device, color: DeviceColor) {
  const { model, view } = device.file ?? { model: device.name, view: "Portrait" };
  return `/devices/${encodeURIComponent(`${model} - ${color.name} - ${view}.webp`)}`;
}

export function findDevice(id: string) {
  return DEVICES.find((d) => d.id === id) ?? DEVICES[0];
}

export function findColor(device: Device, id: string) {
  return device.colors.find((c) => c.id === id) ?? device.colors[0];
}
