import Link from "next/link";
import type { ReactNode } from "react";
import { MockupPreview, PortraitPreview } from "@/components/previews";
import { Mark } from "@/components/shell";

const TOOLS: { href: string; title: string; description: string; preview: ReactNode }[] = [
  { href: "/browser", title: "Browser", description: "Screenshots in Arc-style glass", preview: <PortraitPreview /> },
  { href: "/iphone", title: "iPhone", description: "Screens and recordings in a real bezel", preview: <MockupPreview /> },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center gap-8 px-6 py-16">
      <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight">
        <Mark className="size-7" />
        waku
      </h1>
      <ul className="grid gap-3 sm:grid-cols-2">
        {TOOLS.map((tool) => (
          <li key={tool.href}>
            <Link
              href={tool.href}
              className="group flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-background) p-2 pb-3 no-underline transition-[border-color,scale] duration-150 ease-out hover:border-(--ui-input) active:scale-[0.99] motion-reduce:transition-none"
            >
              <div className="overflow-hidden rounded-lg bg-(--ui-muted) [&>canvas]:transition-[scale] [&>canvas]:duration-300 [&>canvas]:ease-[cubic-bezier(0.2,0,0,1)] group-hover:[&>canvas]:scale-[1.02] motion-reduce:[&>canvas]:transition-none">
                {tool.preview}
              </div>
              <div className="flex items-baseline justify-between gap-3 px-2">
                <span className="font-medium">{tool.title}</span>
                <span className="truncate text-sm text-(--ui-muted-foreground)">{tool.description}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
