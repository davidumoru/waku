import type { Metadata } from "next";
import { BrowserTool } from "@/components/browser/browser-tool";

export const metadata: Metadata = { title: "Browser · waku" };

export default function Page() {
  return <BrowserTool />;
}
