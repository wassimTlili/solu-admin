import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dayLabel, type PickedRange, type RangeKey } from "@/lib/range";
import { cn } from "@/lib/utils";

const LABELS: Record<Exclude<RangeKey, "custom">, string> = {
  beta: "Beta (4 Dec – 4 Jan)",
  "7": "7 days",
  "30": "30 days",
  "90": "90 days",
};

/**
 * Preset ranges as links, and two date fields for any other days. `shown` is what the API
 * answered (a range still running stops at today).
 */
export function RangeNav({
  path,
  picked,
  presets,
  fallback,
  shown,
}: {
  path: string;
  picked: PickedRange;
  presets: Exclude<RangeKey, "custom">[];
  fallback: Exclude<RangeKey, "custom">;
  shown: { from: string; to: string };
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {dayLabel(shown.from)} → {dayLabel(shown.to)} · Dubai days
        {picked.to > shown.to ? ` (runs to ${dayLabel(picked.to)})` : ""}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <nav className="glass flex rounded-full p-1" aria-label="Date range">
          {presets.map((preset) => (
            <Link
              key={preset}
              href={preset === fallback ? path : `${path}?range=${preset}`}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm whitespace-nowrap transition-colors",
                picked.key === preset
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {LABELS[preset]}
            </Link>
          ))}
        </nav>
        <form action={path} className="glass flex items-center gap-1.5 rounded-full py-1 pr-1 pl-3">
          <Input
            type="date"
            name="from"
            defaultValue={picked.from}
            required
            aria-label="First day"
            className="h-7 w-36 border-0 bg-transparent px-1 shadow-none"
          />
          <span className="text-muted-foreground">→</span>
          <Input
            type="date"
            name="to"
            defaultValue={picked.to}
            required
            aria-label="Last day"
            className="h-7 w-36 border-0 bg-transparent px-1 shadow-none"
          />
          <Button
            type="submit"
            size="sm"
            variant={picked.key === "custom" ? "default" : "outline"}
            className="h-7 rounded-full"
          >
            Show
          </Button>
        </form>
      </div>
    </div>
  );
}
