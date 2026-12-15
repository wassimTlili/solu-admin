"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { CalendarClock, MailPlus } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ADMIN_TIME_ZONE, formatDate, teamTimeToDate, toTeamTimeInput } from "@/components/data/bits";
import type { AdminBetaQuery } from "@/lib/gql/graphql";
import { cn } from "@/lib/utils";
import { setBetaUntil } from "../actions";

type Row = AdminBetaQuery["adminBetaMembers"]["nodes"][number];

/** Who a change is for: members ticked in the table, or emails pasted from a sheet. */
type Target = { kind: "members"; rows: Row[] } | { kind: "emails" };

const DAY_MS = 24 * 60 * 60 * 1000;
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

const planLabel = (row: Row) =>
  row.is_beta
    ? "Solu+ · beta"
    : row.plan === "PLUS"
      ? `Solu+ · ${row.paid_source ? row.paid_source.toLowerCase() : "paid"}`
      : "Free";

export function BetaTable({ rows, cutover }: { rows: Row[]; cutover: string }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<Target | null>(null);
  const [loadedAt] = useState(() => Date.now());
  const allPicked = rows.length > 0 && rows.every((row) => picked.has(row.member.id));

  const toggle = (id: string, on: boolean) =>
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">
          {picked.size ? `${picked.size} selected` : "Tick members to change several at once."}
        </span>
        <span className="flex gap-2">
          {picked.size ? (
            <Button
              variant="outline"
              onClick={() => setTarget({ kind: "members", rows: rows.filter((row) => picked.has(row.member.id)) })}
            >
              <CalendarClock /> Change beta for {picked.size}
            </Button>
          ) : null}
          <Button onClick={() => setTarget({ kind: "emails" })}>
            <MailPlus /> Add by email
          </Button>
        </span>
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 pl-4">
                  <Checkbox
                    checked={allPicked}
                    aria-label="Select all on this page"
                    onCheckedChange={(checked) => setPicked(checked ? new Set(rows.map((row) => row.member.id)) : new Set())}
                  />
                </TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Beta Solu+ until</TableHead>
                <TableHead>Plan now</TableHead>
                <TableHead className="pr-4 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length ? (
                rows.map((row) => {
                  const ended = !!row.beta_until && new Date(row.beta_until).getTime() <= loadedAt;
                  return (
                    <TableRow key={row.member.id} data-state={picked.has(row.member.id) ? "selected" : undefined}>
                      <TableCell className="pl-4">
                        <Checkbox
                          checked={picked.has(row.member.id)}
                          aria-label={`Select ${row.member.name}`}
                          onCheckedChange={(checked) => toggle(row.member.id, !!checked)}
                        />
                      </TableCell>
                      <TableCell>
                        <Link href={`/members/${row.member.id}`} className="flex items-center gap-3 hover:underline">
                          <Avatar className="size-8">
                            {row.member.image_url ? <AvatarImage src={row.member.image_url} alt="" /> : null}
                            <AvatarFallback>{row.member.name.slice(0, 1).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <span className="grid leading-tight">
                            <span className="font-medium">{row.member.name}</span>
                            <span className="text-xs text-muted-foreground">{row.member.email}</span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell>{formatDate(row.joined_at)}</TableCell>
                      <TableCell>
                        <span className={cn("inline-flex items-center gap-1.5", ended && "text-muted-foreground")}>
                          {row.beta_until ? formatDate(row.beta_until, true) : "No beta"}
                          {ended ? <span className="text-xs">(ended)</span> : null}
                          {row.beta_plus_until ? (
                            <span className="rounded bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                              OWN DATE
                            </span>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell>{planLabel(row)}</TableCell>
                      <TableCell className="pr-4 text-right">
                        <Button size="sm" variant="ghost" onClick={() => setTarget({ kind: "members", rows: [row] })}>
                          Change
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No members match.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={target !== null} onOpenChange={(open) => (open ? null : setTarget(null))}>
        <DialogContent className="sm:max-w-lg">
          {target ? (
            <BetaForm
              target={target}
              cutover={cutover}
              onDone={() => {
                setTarget(null);
                setPicked(new Set());
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

type Mode = "until" | "default" | "end";

function BetaForm({ target, cutover, onDone }: { target: Target; cutover: string; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<Mode>("until");
  const [emailText, setEmailText] = useState("");
  const [openedAt] = useState(() => Date.now());
  const single = target.kind === "members" && target.rows.length === 1 ? target.rows[0] : null;
  const cutoverMs = new Date(cutover).getTime();
  const [until, setUntil] = useState(() =>
    toTeamTimeInput(
      single?.beta_plus_until && new Date(single.beta_plus_until).getTime() > Date.now()
        ? single.beta_plus_until
        : new Date(Math.max(cutoverMs, Date.now()) + 30 * DAY_MS).toISOString(),
    ),
  );

  const emails = useMemo(() => {
    const tokens = emailText.split(/[\s,;]+/).map((token) => token.trim()).filter(Boolean);
    const valid = [...new Set(tokens.filter((token) => EMAIL.test(token)).map((token) => token.toLowerCase()))];
    return { valid, invalid: tokens.filter((token) => !EMAIL.test(token)) };
  }, [emailText]);

  const untilDate = until ? teamTimeToDate(until) : null;
  const beforeCutover = mode === "until" && !!untilDate && untilDate.getTime() < cutoverMs;
  const inPast = mode === "until" && !!untilDate && untilDate.getTime() <= openedAt;
  const who =
    target.kind === "emails"
      ? emails.valid.length
        ? `${emails.valid.length} email${emails.valid.length === 1 ? "" : "s"}`
        : "members by email"
      : single
        ? single.member.name
        : `${target.rows.length} members`;
  const ready =
    (target.kind === "members" || emails.valid.length > 0) && (mode !== "until" || (!!untilDate && !inPast));

  const submit = () =>
    startTransition(async () => {
      const result = await setBetaUntil({
        userIds: target.kind === "members" ? target.rows.map((row) => row.member.id) : undefined,
        emails: target.kind === "emails" ? emails.valid : undefined,
        until: mode === "default" ? null : mode === "end" ? new Date().toISOString() : untilDate!.toISOString(),
      });
      if (result.error || !result.data) {
        toast.error(result.error ?? "Nothing was changed.");
        return;
      }
      const { updated, not_found } = result.data;
      toast.success(`Beta changed for ${updated} member${updated === 1 ? "" : "s"}`);
      if (not_found.length) {
        toast.warning(
          `${not_found.length} email${not_found.length === 1 ? " has" : "s have"} no Solu account yet: ${not_found.slice(0, 5).join(", ")}${not_found.length > 5 ? "…" : ""}`,
          { duration: 12000 },
        );
      }
      onDone();
    });

  const options: { value: Mode; label: string; hint: string }[] = [
    { value: "until", label: "Solu+ until a date", hint: "Extends the beta, or gives it to someone who joined later." },
    {
      value: "default",
      label: `Back to the cutover (${formatDate(cutover, true)})`,
      hint: "Removes the member's own date. Members who joined after the cutover then have no beta.",
    },
    { value: "end", label: "End beta Solu+ now", hint: "The member goes to Solu Free at once, unless they pay." },
  ];

  return (
    <>
      <DialogHeader>
        <DialogTitle>Beta Solu+ for {who}</DialogTitle>
        <DialogDescription>
          Applies at once in the app. Every change is kept in the audit log.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-3">
        {target.kind === "emails" ? (
          <label className="grid gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Emails</span>
            <Textarea
              value={emailText}
              onChange={(event) => setEmailText(event.target.value)}
              rows={5}
              placeholder="Paste a column from Excel, one email per line (commas work too)"
              className="bg-white/60"
            />
            <span className="text-[11px] text-muted-foreground">
              {emails.valid.length} email{emails.valid.length === 1 ? "" : "s"}
              {emails.invalid.length ? `, ${emails.invalid.length} skipped (not an email): ${emails.invalid.slice(0, 3).join(", ")}` : ""}
              . Emails without a Solu account are listed after saving.
            </span>
          </label>
        ) : null}

        <div className="grid gap-2" role="radiogroup" aria-label="Change">
          {options.map((option) => (
            <label
              key={option.value}
              className={cn(
                "flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors",
                mode === option.value ? "border-primary/40 bg-primary/8" : "border-black/8 bg-white/40 hover:bg-white/70",
              )}
            >
              <input
                type="radio"
                name="beta-mode"
                value={option.value}
                checked={mode === option.value}
                onChange={() => setMode(option.value)}
                className="mt-1 accent-[#904EB4]"
              />
              <span className="grid gap-0.5">
                <span className="text-sm font-medium">{option.label}</span>
                <span className="text-xs text-muted-foreground">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>

        {mode === "until" ? (
          <label className="grid gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Solu+ ends at ({ADMIN_TIME_ZONE})</span>
            <input
              type="datetime-local"
              value={until}
              onChange={(event) => setUntil(event.target.value)}
              className="h-8 w-full rounded-lg border border-input bg-white/60 px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <span className="flex flex-wrap gap-1.5">
              {[7, 14, 30, 60].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setUntil(toTeamTimeInput(new Date(Math.max(cutoverMs, Date.now()) + days * DAY_MS).toISOString()))}
                  className="h-6 rounded-full border border-black/8 bg-white/50 px-2 text-[11px] text-muted-foreground hover:bg-white/80"
                >
                  Cutover + {days} days
                </button>
              ))}
            </span>
            {inPast ? (
              <span className="text-xs text-destructive">That moment has passed. Use “End beta Solu+ now” instead.</span>
            ) : beforeCutover ? (
              <span className="text-xs text-amber-700">
                This is before the cutover everyone else has, so it ends beta Solu+ sooner for{" "}
                {single ? "this member" : "these members"}.
              </span>
            ) : null}
          </label>
        ) : null}
      </div>

      <DialogFooter>
        <Button disabled={pending || !ready} onClick={submit} variant={mode === "end" ? "destructive" : "default"}>
          {mode === "end" ? "End beta now" : "Save"}
        </Button>
      </DialogFooter>
    </>
  );
}
