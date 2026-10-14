import { Apple, Play } from "lucide-react";

import { cn } from "@/core/utils/cn";

// Linki do sklepów zostaną podmienione po publikacji aplikacji.
function StoreBadge({ icon: Icon, store, tone }: { icon: typeof Apple; store: string; tone: "dark" | "light" }) {
  return (
    <span
      role="link"
      aria-disabled="true"
      aria-label={`${store}: aplikacja wkrótce dostępna`}
      className={cn(
        "inline-flex h-14 min-w-48 cursor-not-allowed items-center gap-3 rounded-xl border px-4 text-left",
        tone === "dark" ? "border-white/25 bg-white/5 text-white/90" : "border-border bg-card text-foreground",
      )}
    >
      <Icon aria-hidden="true" className="size-6" />
      <span>
        <span className={cn("block text-[11px] uppercase tracking-wider", tone === "dark" ? "text-white/60" : "text-muted-foreground")}>
          Wkrótce w
        </span>
        <span className="block text-base font-semibold leading-tight">{store}</span>
      </span>
    </span>
  );
}

export function StoreBadges({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row", className)}>
      <StoreBadge icon={Apple} store="App Store" tone={tone} />
      <StoreBadge icon={Play} store="Google Play" tone={tone} />
    </div>
  );
}
