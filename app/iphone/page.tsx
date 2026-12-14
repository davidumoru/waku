import type { Metadata } from "next";
import { IphoneTool } from "@/components/iphone/iphone-tool";

export const metadata: Metadata = { title: "iPhone · waku" };

export default function Page() {
  return <IphoneTool />;
}
