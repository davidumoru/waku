"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, type ReactNode } from "react";

const TOOLS = [
  { href: "/browser", label: "Browser" },
  { href: "/iphone", label: "iPhone" },
];

export type Meta = { icon: "media" | "canvas" | "video"; label: string; name: string };

const ICONS: Record<Meta["icon"], ReactNode> = {
  media: (
    <>
      <rect x="2.5" y="3.5" width="11" height="9" rx="1.5" />
      <circle cx="6" cy="6.75" r="1" />
      <path d="m13.5 10.5-3-3-5.5 5" />
    </>
  ),
  video: (
    <>
      <rect x="2.5" y="3.5" width="11" height="9" rx="1.5" />
      <path d="M7 6.25v3.5L10 8z" />
    </>
  ),
  canvas: <rect x="1.5" y="4" width="13" height="8" rx="1.5" />,
};

export function ToolShell({
  title,
  stage,
  sidebar,
  actions,
  meta = [],
  ready,
}: {
  title: string;
  stage: ReactNode;
  sidebar: ReactNode;
  actions: ReactNode;
  meta?: Meta[];
  ready: boolean;
}) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-dvh flex-col gap-2 bg-(--ui-muted) p-2 text-(--ui-foreground) md:h-dvh md:flex-row">
      <main className="relative flex min-h-[70dvh] min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-background) md:min-h-0">
        <h1 className="sr-only">{title}</h1>
        <header className="flex h-12 shrink-0 items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight no-underline transition-opacity duration-150 hover:opacity-70">
            <Mark />
            waku
          </Link>
          <span aria-hidden="true" className="h-4 w-px bg-(--ui-border)" />
          <nav aria-label="Tools" className="-ml-1 flex gap-0.5">
            {TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                aria-current={pathname === tool.href ? "page" : undefined}
                className="rounded-md px-2 py-0.5 text-(--ui-muted-foreground) no-underline transition-colors duration-150 hover:text-(--ui-foreground) aria-[current=page]:bg-(--ui-muted) aria-[current=page]:text-(--ui-foreground)"
              >
                {tool.label}
              </Link>
            ))}
          </nav>
        </header>
        {stage}
        {meta.length > 0 && (
          <dl className="pointer-events-none absolute bottom-3 left-3 flex h-8 items-center gap-2.5 rounded-lg border border-(--ui-border) bg-(--ui-background) px-2.5 font-mono text-xs shadow-xs">
            {meta.map((item, index) => (
              <Fragment key={item.name}>
                {index > 0 && <span aria-hidden="true" className="h-4 w-px bg-(--ui-border)" />}
                <div className="flex items-center gap-1.5">
                  <dt>
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" className="size-3.5 text-(--ui-muted-foreground)">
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
      <aside className="flex w-full shrink-0 flex-col md:w-[340px]">
        {/* Remounting once saved settings load keeps the segmented controls from sliding over from the defaults. */}
        <div key={String(ready)} className={`flex flex-1 flex-col md:min-h-0 md:overflow-y-auto ${ready ? "" : "invisible"}`}>
          {sidebar}
        </div>
        <div className="sticky bottom-0 flex flex-col gap-3 border-t border-(--ui-border) bg-(--ui-muted) px-5 pt-4 pb-3">{actions}</div>
      </aside>
    </div>
  );
}

export function Stage({ children, dragging, checker }: { children: ReactNode; dragging: boolean; checker?: boolean }) {
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center px-6 pb-16 md:px-12">
      <div
        className="relative flex max-h-full max-w-full items-center justify-center [&>canvas]:max-h-[calc(100dvh-9rem)] [&>canvas]:max-w-full [&>canvas]:rounded-[10px] [&>canvas]:outline-1 [&>canvas]:-outline-offset-1 [&>canvas]:outline-black/10 dark:[&>canvas]:outline-white/10 data-checker:[&>canvas]:bg-[conic-gradient(#e5e5e5_25%,#fff_0_50%,#e5e5e5_0_75%,#fff_0)] data-checker:[&>canvas]:bg-size-[20px_20px]"
        data-checker={checker ? "" : undefined}
      >
        {children}
      </div>
      <div
        data-active={dragging ? "" : undefined}
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 flex scale-[0.99] items-center justify-center rounded-lg border-2 border-dashed border-(--ui-foreground)/25 bg-(--ui-background)/75 font-medium opacity-0 backdrop-blur-sm transition-[opacity,scale] duration-150 ease-out data-active:scale-100 data-active:opacity-100 motion-reduce:transition-none"
      >
        Drop to add
      </div>
    </div>
  );
}

export type Box = { x: number; y: number; width: number; height: number };

const percent = (value: number) => `${value * 100}%`;

export function DropTarget({
  box,
  radius,
  label,
  hint,
  onClick,
  tone = "light",
}: {
  box: Box;
  radius: string;
  label: string;
  hint?: ReactNode;
  onClick: () => void;
  tone?: "light" | "dark";
}) {
  const left = Math.max(0, box.x);
  const top = Math.max(0, box.y);
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        left: percent(left),
        top: percent(top),
        width: percent(Math.min(1, box.x + box.width) - left),
        height: percent(Math.min(1, box.y + box.height) - top),
        borderRadius: radius,
      }}
      data-tone={tone}
      className="group absolute flex flex-col items-center justify-center gap-2 overflow-hidden p-4 text-center outline-offset-[-6px] focus-visible:outline-2 focus-visible:outline-current data-[tone=dark]:text-black/55 data-[tone=light]:text-white/70"
    >
      <span className="flex size-9 items-center justify-center rounded-full bg-current/10 transition-[scale,background-color] duration-150 ease-out group-hover:scale-105 group-hover:bg-current/15 group-active:scale-95 motion-reduce:transition-none">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="size-4">
          <path d="M8 3.5v9M3.5 8h9" />
        </svg>
      </span>
      <span className="text-[13px] font-medium text-balance">{label}</span>
      {hint && <span className="text-xs text-balance opacity-80">{hint}</span>}
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-[4px] bg-current/10 px-1 py-px tabular-nums">{children}</kbd>;
}


export function Mark({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="waku-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FAD4DD" />
          <stop offset=".45" stopColor="#F06BB4" />
          <stop offset="1" stopColor="#4F6FE0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="#141414" />
      <rect x="6.5" y="6.5" width="19" height="19" rx="5" fill="url(#waku-mark)" stroke="#fff" strokeOpacity=".9" strokeWidth="2" />
    </svg>
  );
}
