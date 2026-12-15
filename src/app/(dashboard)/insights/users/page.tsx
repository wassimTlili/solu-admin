import type { Metadata } from "next";
import { Activity, CalendarCheck2, Repeat, Smartphone, UserPlus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DailyBars, Donut, TrendChart } from "@/components/overview/charts";
import { BarList, formatNumber, KpiTile } from "@/components/overview/stats";
import { RangeNav } from "@/components/insights/range-nav";
import { graphql } from "@/lib/gql";
import { adminRequest } from "@/lib/server/api";
import { dayLabel, pickRange, teamToday } from "@/lib/range";
import { DownloadsCard } from "./downloads-card";

export const metadata: Metadata = { title: "Users" };

const UsersInsights = graphql(`
  query AdminUsersInsights($from: String, $to: String) {
    adminUsersInsights(from: $from, to: $to) {
      from
      to
      signups
      signups_ios
      signups_android
      signups_unknown
      downloads_ios
      downloads_android
      downloads_ios_through
      downloads_android_through
      series { key points { date value } }
      dau
      wau
      dau_average
      retention { day eligible returned }
      cohorts { week signups retention { day eligible returned } }
      onboarded
      user_types { key label count }
      cycle_answers { key label count }
      goals { key label count }
    }
  }
`);

const TYPE_COLORS: Record<string, string> = {
  NATURAL: "#FA7521",
  CONTRACEPTION: "#1D9E75",
  COMMUNITY: "#E8648C",
  NOT_SURE: "#8B6FE0",
  OTHER: "#587CEF",
  NO_ANSWER: "#C9C8CF",
};

type Retention = { day: number; eligible: number; returned: number };
const rate = (row?: Retention) => (row && row.eligible ? `${Math.round((row.returned / row.eligible) * 100)}%` : "–");
const rateHint = (row?: Retention) =>
  row && row.eligible ? `${row.returned} of ${row.eligible} came back` : "No sign-ups old enough yet";

export default async function UsersPage({ searchParams }: PageProps<"/insights/users">) {
  const picked = pickRange(await searchParams, "30");
  const { adminUsersInsights: u } = await adminRequest(UsersInsights, { from: picked.from, to: picked.to });
  const series = Object.fromEntries(u.series.map((item) => [item.key, item.points]));
  const day1 = u.retention.find((row) => row.day === 1);
  const day7 = u.retention.find((row) => row.day === 7);
  const downloads = u.downloads_ios + u.downloads_android;
  const hasDownloads = !!(u.downloads_ios_through || u.downloads_android_through);

  return (
    <div className="grid gap-4 md:gap-6">
      <div className="grid gap-1">
        <h2 className="text-xl font-semibold tracking-tight">Users</h2>
        <RangeNav path="/insights/users" picked={picked} presets={["7", "30", "90", "beta"]} fallback="30" shown={u} />
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiTile
          label="Downloads"
          value={hasDownloads ? formatNumber(downloads) : "–"}
          hint={hasDownloads ? `${formatNumber(u.downloads_ios)} iOS · ${formatNumber(u.downloads_android)} Android` : "Add the store reports below"}
          icon={Smartphone}
        />
        <KpiTile
          label="Sign-ups"
          value={formatNumber(u.signups)}
          hint={`${u.signups_ios} iOS · ${u.signups_android} Android${u.signups_unknown ? ` · ${u.signups_unknown} not known` : ""}`}
          icon={UserPlus}
        />
        <KpiTile
          label={u.to === teamToday() ? "Active today" : `Active on ${dayLabel(u.to).slice(0, -5)}`}
          value={formatNumber(u.dau)}
          hint={`Weekly active: ${formatNumber(u.wau)} · daily average ${u.dau_average}`}
          icon={Activity}
        />
        <KpiTile label="Back on day 1" value={rate(day1)} hint={rateHint(day1)} icon={Repeat} />
        <KpiTile label="Back on day 7" value={rate(day7)} hint={rateHint(day7)} icon={CalendarCheck2} />
      </section>

      <DownloadsCard iosThrough={u.downloads_ios_through} androidThrough={u.downloads_android_through} />

      <section className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Downloads per day</CardTitle>
            <CardDescription>First-time downloads from the App Store and Google Play reports</CardDescription>
          </CardHeader>
          <CardContent>
            {hasDownloads ? (
              <DailyBars
                stacked
                series={{ downloads_ios: series.downloads_ios ?? [], downloads_android: series.downloads_android ?? [] }}
                config={{
                  downloads_ios: { label: "iOS", color: "var(--chart-1)" },
                  downloads_android: { label: "Android", color: "var(--chart-4)" },
                }}
              />
            ) : (
              <p className="py-16 text-center text-sm text-muted-foreground">No store reports yet.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Sign-ups per day</CardTitle>
            <CardDescription>Accounts created, by the phone she signed up on</CardDescription>
          </CardHeader>
          <CardContent>
            <DailyBars
              stacked
              series={{
                signups_ios: series.signups_ios ?? [],
                signups_android: series.signups_android ?? [],
                ...(u.signups_unknown ? { signups_unknown: series.signups_unknown ?? [] } : {}),
              }}
              config={{
                signups_ios: { label: "iOS", color: "var(--chart-1)" },
                signups_android: { label: "Android", color: "var(--chart-4)" },
                signups_unknown: { label: "Not known", color: "#C9C8CF" },
              }}
            />
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Daily and weekly active</CardTitle>
            <CardDescription>
              Members who opened Solu that day, and in the 7 days up to it (team accounts left out)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart
              series={{ wau: series.wau ?? [], dau: series.dau ?? [] }}
              config={{
                wau: { label: "Weekly active", color: "var(--chart-2)" },
                dau: { label: "Daily active", color: "var(--chart-1)" },
              }}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Coming back</CardTitle>
            <CardDescription>
              By sign-up week: opened Solu 1 day and 7 days after signing up (her own day). Only days that are over count.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Week of</TableHead>
                  <TableHead className="text-right">Sign-ups</TableHead>
                  <TableHead className="text-right">Day 1</TableHead>
                  <TableHead className="pr-6 text-right">Day 7</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {u.cohorts.length ? (
                  u.cohorts.map((cohort) => (
                    <TableRow key={cohort.week}>
                      <TableCell className="pl-6">{dayLabel(cohort.week)}</TableCell>
                      <TableCell className="text-right tabular-nums">{cohort.signups}</TableCell>
                      {[1, 7].map((day) => {
                        const row = cohort.retention.find((item) => item.day === day);
                        return (
                          <TableCell
                            key={day}
                            className={day === 7 ? "pr-6 text-right tabular-nums" : "text-right tabular-nums"}
                            title={rateHint(row)}
                          >
                            {rate(row)}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      No sign-ups in this range.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Onboarding: user type</CardTitle>
            <CardDescription>
              {formatNumber(u.signups)} sign-ups in this range · {formatNumber(u.onboarded)} answered the cycle question
            </CardDescription>
          </CardHeader>
          <CardContent className="grid min-w-0 gap-4">
            <Donut slices={u.user_types.map((item) => ({ ...item, color: TYPE_COLORS[item.key] ?? "#9897A0" }))} />
            <BarList
              items={u.user_types.map((item) => ({ ...item, color: TYPE_COLORS[item.key] }))}
              total={u.signups}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Onboarding: every answer</CardTitle>
            <CardDescription>Natural cycle includes recently off the pill and irregular</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList items={u.cycle_answers} total={u.onboarded} color="#FA7521" empty="No answers in this range" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Onboarding: first goal</CardTitle>
            <CardDescription>% of sign-ups in this range, per goal picked</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList items={u.goals} total={u.signups} color="#8B6FE0" />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
