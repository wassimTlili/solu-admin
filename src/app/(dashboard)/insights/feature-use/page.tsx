import Link from "next/link";
import type { Metadata } from "next";
import { CalendarDays, Download, MessageCircleQuestion, Search, ShieldCheck, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FilterSelect, formatDate, Pager, param, PhaseDot, query } from "@/components/data/bits";
import { formatNumber, KpiTile } from "@/components/overview/stats";
import { RangeNav } from "@/components/insights/range-nav";
import { graphql } from "@/lib/gql";
import type { CyclePhase, PlanTier } from "@/lib/gql/graphql";
import { adminRequest } from "@/lib/server/api";
import { dayLabel, pickRange } from "@/lib/range";

export const metadata: Metadata = { title: "Feature use" };

const FeatureUse = graphql(`
  query AdminFeatureUse($from: String, $to: String) {
    adminFeatureUse(from: $from, to: $to) {
      from
      to
      active_members
      rows { key label area members total note }
      hangouts { id title start_time views viewers signups confirmed }
      hangout_views_since
      ai_questions
      ai_notify
    }
  }
`);

const AiQuestions = graphql(`
  query AdminAiQuestions(
    $from: String
    $to: String
    $page: Int
    $limit: Int
    $search: String
    $phase: CyclePhase
    $plan: PlanTier
  ) {
    adminAiQuestions(from: $from, to: $to, page: $page, limit: $limit, search: $search, phase: $phase, plan: $plan) {
      total
      page
      limit
      nodes { id text phase plan notify created_at }
    }
  }
`);

const AREA_ORDER = ["Today", "Body", "Community", "Health"];
const NEXT_RELEASE = /next app release/i;
const PHASES = ["MENSTRUAL", "FOLLICULAR", "OVULATION", "LUTEAL"];

const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : null);

export default async function FeatureUsePage({ searchParams }: PageProps<"/insights/feature-use">) {
  const params = await searchParams;
  const picked = pickRange(params, "beta");
  const q = param(params.q);
  const phase = param(params.phase);
  const plan = param(params.plan);
  const page = Math.max(0, Number(param(params.page) ?? 0) || 0);
  const [{ adminFeatureUse: f }, { adminAiQuestions: ai }] = await Promise.all([
    adminRequest(FeatureUse, { from: picked.from, to: picked.to }),
    adminRequest(AiQuestions, {
      from: picked.from,
      to: picked.to,
      page,
      limit: 25,
      search: q || undefined,
      phase: (phase as CyclePhase) || undefined,
      plan: (plan as PlanTier) || undefined,
    }),
  ]);
  const rangeQuery = picked.key === "custom" ? { from: picked.from, to: picked.to } : { range: picked.key === "beta" ? undefined : picked.key };
  const keep = { ...rangeQuery, q, phase, plan };
  const rows = [...f.rows].sort((a, b) => AREA_ORDER.indexOf(a.area) - AREA_ORDER.indexOf(b.area));
  const row = (key: string) => f.rows.find((item) => item.key === key);
  const privateHealth = row("private_health");
  const views = row("hangout_views");
  const exportQuery = query({ from: f.from, to: f.to });

  return (
    <div className="grid gap-4 md:gap-6">
      <div className="grid gap-1">
        <h2 className="text-xl font-semibold tracking-tight">Feature use during the beta</h2>
        <RangeNav path="/insights/feature-use" picked={picked} presets={["beta", "7", "30"]} fallback="beta" shown={f} />
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="Active members"
          value={formatNumber(f.active_members)}
          hint="Opened Solu or used anything in this range: the base for every %"
          icon={Users}
        />
        <KpiTile
          label="Private Health Mode on"
          value={share(privateHealth?.members ?? 0, f.active_members) === null ? "–" : `${share(privateHealth?.members ?? 0, f.active_members)}%`}
          hint={`${privateHealth?.members ?? 0} of the active members have it on now`}
          icon={ShieldCheck}
        />
        <KpiTile
          label="Hangout views"
          value={formatNumber(views?.total ?? 0)}
          hint={
            f.hangout_views_since
              ? `${views?.members ?? 0} members · counted since ${formatDate(f.hangout_views_since)}`
              : "Counted from when this dashboard version went live"
          }
          icon={CalendarDays}
        />
        <KpiTile
          label="Solu AI questions"
          value={formatNumber(f.ai_questions)}
          hint={`${f.ai_notify} asked to be told when it launches`}
          icon={MessageCircleQuestion}
        />
      </section>

      <Card className="py-0 pt-6">
        <CardHeader>
          <CardTitle>Features</CardTitle>
          <CardDescription>
            Members who used each one at least once in this range, and how many times. Team accounts are left out.
          </CardDescription>
          <CardAction>
            <a href={`/insights/feature-use/export${exportQuery}`} download className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Download className="size-4" /> CSV
            </a>
          </CardAction>
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Feature</TableHead>
                <TableHead>Area</TableHead>
                <TableHead className="text-right">Members</TableHead>
                <TableHead className="w-48">% of active</TableHead>
                <TableHead className="text-right">Times</TableHead>
                <TableHead className="pr-6">How it&apos;s counted</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((item) => {
                const percent = share(item.members, f.active_members);
                const pending = NEXT_RELEASE.test(item.note ?? "") && item.total === 0;
                return (
                  <TableRow key={item.key}>
                    <TableCell className="pl-6 font-medium">{item.label}</TableCell>
                    <TableCell className="text-muted-foreground">{item.area}</TableCell>
                    <TableCell className="text-right tabular-nums">{pending ? "–" : formatNumber(item.members)}</TableCell>
                    <TableCell>
                      {pending ? (
                        <Badge variant="outline">Next app release</Badge>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, percent ?? 0)}%` }} />
                          </div>
                          <span className="w-10 text-right text-sm tabular-nums">{percent === null ? "–" : `${percent}%`}</span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{pending ? "–" : formatNumber(item.total)}</TableCell>
                    <TableCell className="max-w-xs pr-6 text-xs whitespace-normal text-muted-foreground">{item.note ?? ""}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="py-0 pt-6">
        <CardHeader>
          <CardTitle>Hangouts</CardTitle>
          <CardDescription>
            Views are page opens by signed-in members, once a day per member. Sign-ups are bookings made in this range.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Hangout</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Views</TableHead>
                <TableHead className="text-right">Viewers</TableHead>
                <TableHead className="text-right">Sign-ups</TableHead>
                <TableHead className="pr-6 text-right">Still booked</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {f.hangouts.length ? (
                f.hangouts.map((hangout) => (
                  <TableRow key={hangout.id}>
                    <TableCell className="pl-6 font-medium">{hangout.title}</TableCell>
                    <TableCell>{formatDate(hangout.start_time, true)}</TableCell>
                    <TableCell className="text-right tabular-nums">{hangout.views}</TableCell>
                    <TableCell className="text-right tabular-nums">{hangout.viewers}</TableCell>
                    <TableCell className="text-right tabular-nums">{hangout.signups}</TableCell>
                    <TableCell className="pr-6 text-right tabular-nums">{hangout.confirmed}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No hangouts viewed, booked or held in this range.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="py-0 pt-6">
        <CardHeader>
          <CardTitle>Solu AI questions</CardTitle>
          <CardDescription>
            Every question asked, with her phase and plan when she asked. Who asked is never shown.
          </CardDescription>
          <CardAction>
            <a href={`/insights/feature-use/questions${exportQuery}`} download className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Download className="size-4" /> CSV
            </a>
          </CardAction>
        </CardHeader>
        <CardContent className="grid gap-3 px-0">
          <form className="flex flex-wrap items-end gap-3 px-6" action="/insights/feature-use">
            {Object.entries(rangeQuery).map(([key, value]) =>
              value ? <input key={key} type="hidden" name={key} value={value} /> : null,
            )}
            <label className="grid min-w-56 flex-1 gap-1 text-xs text-muted-foreground">
              Search
              <span className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input name="q" defaultValue={q} placeholder="Words in the question" className="h-9 bg-white/60 pl-8" />
              </span>
            </label>
            <FilterSelect
              name="phase"
              label="Phase"
              value={phase}
              options={[{ value: "", label: "Any" }, ...PHASES.map((value) => ({ value, label: value.charAt(0) + value.slice(1).toLowerCase() }))]}
            />
            <FilterSelect
              name="plan"
              label="Plan"
              value={plan}
              options={[
                { value: "", label: "Any" },
                { value: "FREE", label: "Free" },
                { value: "PLUS", label: "Solu+" },
              ]}
            />
            <Button type="submit" className="h-9">
              Apply
            </Button>
            {q || phase || plan ? (
              <Link href={`/insights/feature-use${query(rangeQuery)}`} className="h-9 content-center px-1 text-sm text-muted-foreground hover:text-foreground">
                Clear
              </Link>
            ) : null}
          </form>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Question</TableHead>
                <TableHead>Phase</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead className="pr-6">Asked</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ai.nodes.length ? (
                ai.nodes.map((question) => (
                  <TableRow key={question.id}>
                    <TableCell className="max-w-xl pl-6 whitespace-normal" dir="auto">
                      {question.text}
                      {question.notify ? (
                        <span className="ml-2 rounded bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                          NOTIFY ME
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>{question.phase ? <PhaseDot phase={question.phase} /> : <span className="text-muted-foreground">Not known</span>}</TableCell>
                    <TableCell>{question.plan === "PLUS" ? "Solu+" : "Free"}</TableCell>
                    <TableCell className="pr-6 whitespace-nowrap">{formatDate(question.created_at, true)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    {q || phase || plan ? "No questions match." : `No questions between ${dayLabel(f.from)} and ${dayLabel(f.to)}.`}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <div className="px-6 pb-4">
            <Pager
              page={ai.page}
              limit={ai.limit}
              total={ai.total}
              href={(next) => `/insights/feature-use${query({ ...keep, page: next || undefined })}`}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
