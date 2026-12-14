import Link from "next/link";

const TOOLS = [
  {
    href: "/browser",
    title: "Browser",
    description: "Frame a page screenshot in glass on a wallpaper or gradient, like Arc’s portrait capture.",
  },
  {
    href: "/iphone",
    title: "iPhone",
    description: "Put screenshots and screen recordings in an iPhone, then export a PNG or a 60 fps MP4.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center gap-10 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">waku</h1>
        <p className="text-(--ui-muted-foreground)">Frames for screenshots and screen recordings.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {TOOLS.map((tool) => (
          <li key={tool.href}>
            <Link
              href={tool.href}
              className="flex h-full flex-col gap-1.5 rounded-xl no-underline border border-(--ui-border) bg-(--ui-background) p-5 transition-colors hover:border-(--ui-input)"
            >
              <span className="font-medium">{tool.title}</span>
              <span className="text-sm text-(--ui-muted-foreground)">{tool.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
