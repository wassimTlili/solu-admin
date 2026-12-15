"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDate } from "@/components/data/bits";
import type { AdminHangoutWaitlistQuery } from "@/lib/gql/graphql";
import { cn } from "@/lib/utils";
import { loadWaitlist } from "../actions";

type Entry = AdminHangoutWaitlistQuery["adminHangoutWaitlist"]["nodes"][number];
type Show = "waiting" | "told";

/**
 * The waitlist from the app's empty Hangouts page ("We'll tell you as soon as the next hangout
 * opens"). A new hangout tells everyone waiting by itself; this shows who that is.
 */
export function WaitlistCard({ waiting, told }: { waiting: number; told: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-xl bg-primary/12 text-primary">
          <BellRing className="size-4" />
        </span>
        <div className="grid">
          <span className="text-sm font-medium">
            {waiting === 0
              ? "Nobody is on the waitlist"
              : `${waiting} member${waiting === 1 ? " is" : "s are"} waiting for the next hangout`}
          </span>
          <span className="text-xs text-muted-foreground">
            Members join it from the app when there&apos;s no hangout coming up. Creating a hangout tells them first.
            {told ? ` ${told} already told.` : ""}
          </span>
        </div>
      </div>
      <Button variant="outline" onClick={() => setOpen(true)} disabled={!waiting && !told}>
        See the waitlist
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full gap-0 data-[side=right]:sm:max-w-md">
          {open ? <WaitlistSheet waiting={waiting} told={told} /> : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function WaitlistSheet({ waiting, told }: { waiting: number; told: number }) {
  const [show, setShow] = useState<Show>(waiting || !told ? "waiting" : "told");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, startLoading] = useTransition();

  const load = (which: Show, next: number) =>
    startLoading(async () => {
      const result = await loadWaitlist(which, next);
      if (result.error || !result.data) {
        toast.error(result.error ?? "Couldn't load the waitlist.");
        return;
      }
      const data = result.data;
      setEntries((current) => (next === 0 ? data.nodes : [...current, ...data.nodes]));
      setTotal(data.total);
      setPage(next);
    });

  useEffect(() => {
    load(show, 0);
  }, [show]);

  return (
    <>
      <SheetHeader className="border-b border-black/5">
        <SheetTitle>Hangouts waitlist</SheetTitle>
        <SheetDescription>
          Waiting: first in line at the top. Told: who heard about which hangout; they join again from the app if
          they want the next one.
        </SheetDescription>
        <nav className="glass mt-2 flex w-fit gap-1 rounded-xl p-1" aria-label="Show">
          {(
            [
              ["waiting", `Waiting (${waiting})`],
              ["told", `Told (${told})`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={show === value}
              onClick={() => setShow(value)}
              className={cn(
                "inline-flex h-8 items-center rounded-lg px-3 text-sm transition-colors",
                show === value ? "bg-white shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </nav>
      </SheetHeader>
      <div className="grid flex-1 content-start gap-1 overflow-y-auto p-3">
        {entries.map((entry) => (
          <Link
            key={entry.member.id}
            href={`/members/${entry.member.id}`}
            className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/60"
          >
            <Avatar className="size-8">
              {entry.member.image_url ? <AvatarImage src={entry.member.image_url} alt="" /> : null}
              <AvatarFallback>{entry.member.name.slice(0, 1)}</AvatarFallback>
            </Avatar>
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-sm">{entry.member.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {entry.notified_at
                  ? `Told ${formatDate(entry.notified_at)} about ${entry.notified_event_title ?? "a hangout"}`
                  : `Joined ${formatDate(entry.joined_at)}`}
              </span>
            </span>
          </Link>
        ))}
        {loading ? <Loader2 className="mx-auto my-4 size-5 animate-spin text-muted-foreground" /> : null}
        {!loading && !entries.length ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Nobody here.</p>
        ) : null}
        {!loading && entries.length < total ? (
          <Button variant="ghost" onClick={() => load(show, page + 1)}>
            Show more
          </Button>
        ) : null}
      </div>
    </>
  );
}
