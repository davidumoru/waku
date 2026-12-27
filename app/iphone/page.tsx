import type { Metadata } from "next";
import { preload } from "react-dom";
import { IphoneTool } from "@/components/iphone/iphone-tool";
import { bezelPath, findColor, findDevice } from "@/lib/iphone/devices";
import { DEFAULT_SETTINGS } from "@/lib/iphone/render";

export const metadata: Metadata = { title: "iPhone · waku" };

export default function Page() {
  const device = findDevice(DEFAULT_SETTINGS.deviceId);
  preload(bezelPath(device, findColor(device, DEFAULT_SETTINGS.colorId)), { as: "image" });
  return <IphoneTool />;
}
