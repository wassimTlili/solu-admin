"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, Download, Loader2, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDate } from "@/components/data/bits";
import { dayLabel, teamToday } from "@/lib/range";
import { importStoreReports, loadStoreDownloads, setStoreDownloads, type StoreReportFile } from "../actions";

type Day = { date: string; ios?: number | null; android?: number | null; source?: string | null };

const KIND_LABELS: Record<string, string> = {
  app_store_report: "App Store sales report",
  play_report: "Google Play installs report",
  template: "Downloads CSV",
};
const SOURCE_LABELS: Record<string, string> = {
  manual: "Typed in",
  app_store_report: "App Store report",
  play_report: "Play report",
  template: "CSV",
  mixed: "Reports + typed",
};
const TEMPLATE = `data:text/csv;charset=utf-8,${encodeURIComponent("date,ios,android\n2026-12-04,0,0\n")}`;

/**
 * Downloads come only from the stores (the API never sees an install): the team uploads the
 * stores' daily reports here, or types a day in.
 */
export function DownloadsCard({
  iosThrough,
  androidThrough,
}: {
  iosThrough?: string | null;
  androidThrough?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const nothing = !iosThrough && !androidThrough;
  return (
    <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-xl bg-primary/12 text-primary">
          <Download className="size-4" />
        </span>
        <div className="grid">
          <span className="text-sm font-medium">
            {nothing ? "No store downloads yet" : "Downloads come from the stores' reports"}
          </span>
          <span className="text-xs text-muted-foreground">
            {nothing
              ? "Upload the App Store and Google Play reports (or type the numbers in) to see downloads next to sign-ups."
              : `App Store up to ${iosThrough ? dayLabel(iosThrough) : "—"} · Google Play up to ${androidThrough ? dayLabel(androidThrough) : "—"}`}
          </span>
        </div>
      </div>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Add downloads
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full gap-0 overflow-y-auto data-[side=right]:sm:max-w-lg">
          {open ? <DownloadsSheet /> : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function DownloadsSheet() {
  const [days, setDays] = useState<Day[]>([]);
  const [results, setResults] = useState<StoreReportFile[]>([]);
  const [uploading, startUpload] = useTransition();
  const [saving, startSave] = useTransition();
  const [loading, startLoading] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const [today] = useState(() => teamToday());
  const [date, setDate] = useState(today);
  const [ios, setIos] = useState("");
  const [android, setAndroid] = useState("");

  const refresh = () =>
    startLoading(async () => {
      const result = await loadStoreDownloads(30);
      if (result.data) setDays(result.data);
      else toast.error(result.error ?? "Couldn't load the downloads.");
    });
  useEffect(refresh, []);

  // Picking a day that already has numbers shows them, so an edit starts from what's there.
  const pickDay = (next: string) => {
    const known = days.find((day) => day.date === next);
    setDate(next);
    setIos(known?.ios != null ? String(known.ios) : "");
    setAndroid(known?.android != null ? String(known.android) : "");
  };

  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    const form = new FormData();
    for (const file of Array.from(files)) form.append("files", file, file.name);
    startUpload(async () => {
      const result = await importStoreReports(form);
      if (fileInput.current) fileInput.current.value = "";
      if (result.error || !result.data) {
        toast.error(result.error ?? "The upload failed.");
        return;
      }
      setResults(result.data);
      const read = result.data.filter((file) => !file.error).length;
      if (read) toast.success(`${read} report${read === 1 ? "" : "s"} imported`);
      refresh();
    });
  };

  const save = () => {
    const toNumber = (value: string) => (value.trim() === "" ? null : Number(value));
    const input = { date, ios: toNumber(ios), android: toNumber(android) };
    if (input.ios === null && input.android === null) {
      toast.error("Type the App Store or Google Play number.");
      return;
    }
    if ([input.ios, input.android].some((value) => value !== null && (!Number.isInteger(value) || value < 0))) {
      toast.error("Downloads are whole numbers.");
      return;
    }
    startSave(async () => {
      const result = await setStoreDownloads(input);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`Saved ${dayLabel(date)}`);
      refresh();
    });
  };

  return (
    <>
      <SheetHeader className="border-b border-black/5">
        <SheetTitle>Store downloads</SheetTitle>
        <SheetDescription>
          A report replaces the days it covers. Typed numbers replace that day too.
        </SheetDescription>
      </SheetHeader>

      <section className="grid gap-3 border-b border-black/5 p-4">
        <h3 className="text-sm font-medium">Upload reports</h3>
        <ul className="grid gap-1.5 text-xs text-muted-foreground">
          <li>
            <span className="font-medium text-foreground">App Store Connect:</span> Sales and Trends → Reports → Summary
            Sales, <span className="font-medium">Daily</span>. The .txt.gz file works as it is.
          </li>
          <li>
            <span className="font-medium text-foreground">Google Play Console:</span> Download reports → Statistics →
            Installs → the month → Overview (CSV).
          </li>
          <li>
            Or a CSV with <code>date,ios,android</code>{" "}
            <a href={TEMPLATE} download="solu-downloads.csv" className="text-primary underline-offset-2 hover:underline">
              (template)
            </a>
            .
          </li>
        </ul>
        <input
          ref={fileInput}
          type="file"
          multiple
          accept=".txt,.gz,.csv,.tsv"
          className="hidden"
          onChange={(event) => upload(event.target.files)}
        />
        <Button variant="outline" className="justify-self-start" disabled={uploading} onClick={() => fileInput.current?.click()}>
          {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          Choose files
        </Button>
        {results.length ? (
          <ul className="grid gap-1.5 text-sm">
            {results.map((file, index) => (
              <li key={`${file.name}-${index}`} className="flex items-start gap-2">
                {file.error ? (
                  <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                )}
                <span className="grid">
                  <span className="truncate font-medium">{file.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {file.error
                      ? file.error
                      : `${KIND_LABELS[file.kind ?? ""] ?? "Report"}: ${file.downloads} downloads, ${dayLabel(file.from ?? "")}${
                          file.to !== file.from ? ` → ${dayLabel(file.to ?? "")}` : ""
                        }`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="grid gap-3 border-b border-black/5 p-4">
        <h3 className="text-sm font-medium">Type a day in</h3>
        <div className="grid grid-cols-3 gap-2">
          <label className="grid gap-1 text-xs text-muted-foreground">
            Day
            <Input type="date" value={date} max={today} onChange={(event) => pickDay(event.target.value)} />
          </label>
          <label className="grid gap-1 text-xs text-muted-foreground">
            App Store
            <Input inputMode="numeric" placeholder="—" value={ios} onChange={(event) => setIos(event.target.value)} />
          </label>
          <label className="grid gap-1 text-xs text-muted-foreground">
            Google Play
            <Input inputMode="numeric" placeholder="—" value={android} onChange={(event) => setAndroid(event.target.value)} />
          </label>
        </div>
        <Button className="justify-self-start" onClick={save} disabled={saving || !date}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : null}
          Save day
        </Button>
      </section>

      <section className="grid gap-2 p-4">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          Last 30 days {loading ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" /> : null}
        </h3>
        {days.length ? (
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="py-1 text-left font-normal">Day</th>
                <th className="py-1 text-right font-normal">App Store</th>
                <th className="py-1 text-right font-normal">Google Play</th>
                <th className="py-1 pl-3 text-left font-normal">From</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr
                  key={day.date}
                  className="cursor-pointer border-t border-black/5 hover:bg-black/[0.02]"
                  onClick={() => pickDay(day.date)}
                >
                  <td className="py-1.5">{formatDate(`${day.date}T08:00:00Z`)}</td>
                  <td className="py-1.5 text-right tabular-nums">{day.ios ?? "—"}</td>
                  <td className="py-1.5 text-right tabular-nums">{day.android ?? "—"}</td>
                  <td className="py-1.5 pl-3 text-xs text-muted-foreground">{SOURCE_LABELS[day.source ?? ""] ?? day.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="py-4 text-center text-sm text-muted-foreground">{loading ? "Loading…" : "Nothing yet."}</p>
        )}
      </section>
    </>
  );
}
