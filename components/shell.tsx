"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, type ReactNode } from "react";

const TOOLS = [
  { href: "/browser", label: "Browser" },
  { href: "/iphone", label: "iPhone" },
];

export type Meta = { icon: "media" | "canvas"; label: string; name: string };

const ICONS: Record<Meta["icon"], ReactNode> = {
  media: (
    <>
      <rect x="2.5" y="3.5" width="11" height="9" rx="1.5" />
      <circle cx="6" cy="6.75" r="1" />
      <path d="m13.5 10.5-3-3-5.5 5" />
    </>
  ),
  canvas: <rect x="1.5" y="4" width="13" height="8" rx="1.5" />,
};

export function ToolShell({ stage, sidebar, meta = [] }: { stage: ReactNode; sidebar: ReactNode; meta?: Meta[] }) {
  const pathname = usePathname();
  return (
    <div className="flex h-dvh flex-col gap-2 bg-(--ui-muted) p-2 text-(--ui-foreground) md:flex-row">
      <main className="relative flex min-h-[60dvh] min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-background)">
        <header className="flex items-center gap-3 px-4 pt-3">
          <Link href="/" className="text-(--ui-muted-foreground) no-underline transition-colors hover:text-(--ui-foreground)">
            waku
          </Link>
          <nav aria-label="Tools" className="flex gap-0.5">
            {TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                aria-current={pathname === tool.href ? "page" : undefined}
                className="rounded-md px-2 py-0.5 text-(--ui-muted-foreground) no-underline transition-colors hover:text-(--ui-foreground) aria-[current=page]:bg-(--ui-muted) aria-[current=page]:text-(--ui-foreground)"
              >
                {tool.label}
              </Link>
            ))}
          </nav>
        </header>
        {stage}
        {meta.length > 0 && (
          <dl className="absolute bottom-3 left-3 flex h-8 items-center gap-2.5 rounded-lg border border-(--ui-border) bg-(--ui-background) px-2.5 font-mono text-xs text-(--ui-foreground) shadow-xs">
            {meta.map((item, index) => (
              <Fragment key={item.name}>
                {index > 0 && <span aria-hidden="true" className="h-4 w-px bg-(--ui-border)" />}
                <div className="flex items-center gap-1.5">
                  <dt>
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25" className="size-3.5 text-(--ui-muted-foreground)">
                      <title>{item.name}</title>
                      {ICONS[item.icon]}
                    </svg>
                  </dt>
                  <dd className="tabular-nums">{item.label}</dd>
                </div>
              </Fragment>
            ))}
          </dl>
        )}
      </main>
      <aside className="flex w-full shrink-0 flex-col overflow-y-auto md:w-[340px]">{sidebar}</aside>
    </div>
  );
}

export function Stage({
  children,
  dragging,
  empty,
  checker,
}: {
  children: ReactNode;
  dragging: boolean;
  empty?: ReactNode;
  checker?: boolean;
}) {
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center px-6 pt-6 pb-16 md:px-12 md:pt-8 md:pb-16">
      <div
        className="relative flex max-h-full max-w-full items-center justify-center [&>canvas]:max-h-[calc(100dvh-9rem)] [&>canvas]:max-w-full [&>canvas]:rounded-[10px] [&>canvas]:ring-1 [&>canvas]:ring-black/5 data-checker:[&>canvas]:bg-[conic-gradient(#e5e5e5_25%,#fff_0_50%,#e5e5e5_0_75%,#fff_0)] data-checker:[&>canvas]:bg-size-[20px_20px]"
        data-checker={checker ? "" : undefined}
      >
        {children}
        {empty}
      </div>
      {dragging && (
        <div className="pointer-events-none absolute inset-3 flex items-center justify-center rounded-lg border-2 border-dashed border-(--ui-foreground)/30 bg-(--ui-background)/70 text-sm font-medium backdrop-blur-sm">
          Drop to add
        </div>
      )}
    </div>
  );
}
