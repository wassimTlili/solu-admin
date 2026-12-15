import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, BadgeCheck, Crown, Sparkles, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/components/data/bits";
import { Donut } from "@/components/overview/charts";
import { BarList, formatNumber, KpiTile, StatRows } from "@/components/overview/stats";
import { RangeNav } from "@/components/insights/range-nav";
import { graphql } from "@/lib/gql";
import { adminRequest } from "@/lib/server/api";
import { pickRange } from "@/lib/range";

export const metadata: Metadata = { title: "Subscriptions" };

const Subscriptions = graphql(`
  query AdminSubscriptions($from: String, $to: String) {
    adminSubscriptions(from: $from, to: $to) {
      from
      to
      members
      free
      plus_paid
      plus_trial
      beta
      beta_cutover
      paid_by_source { key label count }
      trials_started
      trials_ended
      converted
      subscribed
      cancellations
      trial_cancellations
      refunds
      refunded { currency amount }
      founding_taken
      founding_total
      founding_by_source { key label count }
      stripe_ready
      events {
        id
        kind
        source
        email
        user_id
        member_name
        plan
        founding
        channel
        in_trial
        amount
        currency
        occurred_at
      }
    }
  }
`);

const KIND_LABELS: Record<string, string> = {
  TRIAL_STARTED: "Trial started",
  SUBSCRIBED: "Subscribed",
  CONVERTED: "Trial → paid",
  CANCELED: "Cancelled",
  ENDED: "Ended",
  REFUNDED: "Refunded",
};
const SOURCE_LABELS: Record<string, string> = { APPLE: "Apple", GOOGLE: "Google Play", STRIPE: "Website", ADMIN: "Team" };
const PLAN_COLORS = { free: "#C9C8CF", plus: "#FA7521", beta: "#8B6FE0" };

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "–");
const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency: currency || "AED", maximumFractionDigits: 2 }).format(amount);

export default async function SubscriptionsPage({ searchParams }: PageProps<"/insights/subscriptions">) {
  const picked = pickRange(await searchParams, "30");
  const { adminSubscriptions: s } = await adminRequest(Subscriptions, { from: picked.from, to: picked.to });
  const left = Math.max(0, s.founding_total - s.founding_taken);

  return (
    <div className="grid gap-4 md:gap-6">
      <div className="grid gap-1">
        <h2 className="text-xl font-semibold tracking-tight">Subscriptions</h2>
        <RangeNav path="/insights/subscriptions" picked={picked} presets={["7", "30", "90", "beta"]} fallback="30" shown={s} />
      </div>

      {!s.stripe_ready ? (
        <div className="glass flex items-start gap-3 rounded-2xl p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <span>
            <span className="font-medium">Payments aren&apos;t connected on this API yet.</span>{" "}
            <span className="text-muted-foreground">
              Trials, conversions, cancellations and refunds start counting once the Stripe keys and webhook are set (and,
              for the apps, once in-app purchases ship). Plan counts below are live.
            </span>
          </span>
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile label="Members" value={formatNumber(s.members)} hint="Right now · team accounts left out" icon={Users} />
        <KpiTile
          label="Free"
          value={formatNumber(s.free)}
          hint={`${percent(s.free, s.members)} of members`}
          icon={Sparkles}
        />
        <KpiTile
          label="Solu+ (paid)"
          value={formatNumber(s.plus_paid)}
          hint={`${s.plus_trial} in a free trial · ${percent(s.plus_paid, s.members)} of members`}
          icon={BadgeCheck}
        />
        <KpiTile
          label="Beta users"
          value={formatNumber(s.beta)}
          hint={`Solu+ through the beta until ${formatDate(s.beta_cutover)} (or their own date)`}
          icon={Crown}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Plans now</CardTitle>
            <CardDescription>
              <Link href="/manage/beta" className="underline-offset-2 hover:underline">
                Beta users
              </Link>{" "}
              move to Free at their end date unless they subscribe
            </CardDescription>
          </CardHeader>
          <CardContent className="grid min-w-0 gap-4">
            <Donut
              slices={[
                { key: "free", label: "Free", count: s.free, color: PLAN_COLORS.free },
                { key: "plus", label: "Solu+ (paid)", count: s.plus_paid, color: PLAN_COLORS.plus },
                { key: "beta", label: "Beta", count: s.beta, color: PLAN_COLORS.beta },
              ]}
            />
            <BarList
              total={s.members}
              items={[
                { key: "free", label: "Free", count: s.free, color: PLAN_COLORS.free },
                { key: "plus", label: "Solu+ (paid)", count: s.plus_paid, color: PLAN_COLORS.plus },
                { key: "beta", label: "Beta", count: s.beta, color: PLAN_COLORS.beta },
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>In this range</CardTitle>
            <CardDescription>Trials, payments, cancellations and refunds</CardDescription>
          </CardHeader>
          <CardContent>
            <StatRows
              rows={[
                { label: "Trials started", value: s.trials_started },
                { label: "Trials that ended", value: s.trials_ended },
                { label: "· turned into paid", value: s.converted },
                { label: "Trial → paid", value: percent(s.converted, s.trials_ended) },
                { label: "Paid without a trial", value: s.subscribed },
                { label: "Cancellations", value: s.cancellations },
                { label: "· during the trial", value: s.trial_cancellations },
                { label: "Refunds", value: s.refunds },
                {
                  label: "Refunded",
                  value: s.refunded.length ? s.refunded.map((row) => money(row.amount, row.currency)).join(" + ") : "–",
                },
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Founding spots</CardTitle>
            <CardDescription>
              {s.founding_taken} of {s.founding_total} taken · {left} left. A spot stays taken after a cancel.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-1.5">
              <div className="h-3 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(100, (s.founding_taken / Math.max(1, s.founding_total)) * 100)}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">{percent(s.founding_taken, s.founding_total)} of the founding spots</p>
            </div>
            <div className="grid gap-2">
              <p className="text-xs font-medium text-muted-foreground uppercase">By source</p>
              <BarList items={s.founding_by_source} total={s.founding_taken} color="#FA7521" empty="No founding members yet" />
              <p className="text-xs text-muted-foreground">
                Website channels come from <code>?src=instagram</code> (or tiktok, linkedin…) on the solu.ae checkout links.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Paid Solu+ by store</CardTitle>
            <CardDescription>Where each live subscription was bought</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList items={s.paid_by_source} total={s.plus_paid} empty="No paid subscriptions yet" />
          </CardContent>
        </Card>
        <Card className="py-0 pt-6 xl:col-span-2">
          <CardHeader>
            <CardTitle>Latest events</CardTitle>
            <CardDescription>The 50 most recent in this range</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">When</TableHead>
                  <TableHead>What</TableHead>
                  <TableHead>Who</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead className="pr-6">Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.events.length ? (
                  s.events.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell className="pl-6 whitespace-nowrap">{formatDate(event.occurred_at, true)}</TableCell>
                      <TableCell>
                        {KIND_LABELS[event.kind] ?? event.kind}
                        {event.in_trial && event.kind !== "TRIAL_STARTED" ? (
                          <span className="ml-1 text-xs text-muted-foreground">(in trial)</span>
                        ) : null}
                        {event.amount != null ? (
                          <span className="ml-1 text-xs text-muted-foreground">{money(event.amount, event.currency ?? "AED")}</span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {event.user_id ? (
                          <Link href={`/members/${event.user_id}`} className="underline-offset-2 hover:underline">
                            {event.member_name || event.email}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">{event.email ?? "—"} (no account yet)</span>
                        )}
                      </TableCell>
                      <TableCell className="capitalize">
                        {event.plan ?? "—"}
                        {event.founding && event.plan !== "founding" ? " · founding" : ""}
                      </TableCell>
                      <TableCell className="pr-6">
                        {SOURCE_LABELS[event.source] ?? event.source}
                        {event.channel ? <span className="text-muted-foreground"> · {event.channel}</span> : null}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                      Nothing in this range yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
