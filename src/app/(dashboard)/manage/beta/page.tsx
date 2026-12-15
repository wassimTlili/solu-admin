import Link from "next/link";
import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FilterSelect, formatDate, Pager, param, query } from "@/components/data/bits";
import { graphql } from "@/lib/gql";
import { adminRequest } from "@/lib/server/api";
import { BetaTable } from "./beta-table";

export const metadata: Metadata = { title: "Beta users" };

const Beta = graphql(`
  query AdminBeta($page: Int, $limit: Int, $search: String, $show: String) {
    adminBetaSummary {
      cutover
      founding_deadline
      active
      extended
      ended
      not_beta
    }
    adminBetaMembers(page: $page, limit: $limit, search: $search, show: $show) {
      total
      page
      limit
      nodes {
        status
        joined_at
        beta_plus_until
        beta_until
        is_beta
        plan
        paid_source
        member { id name email image_url }
      }
    }
  }
`);

const SHOWS = [
  { value: "", label: "Everyone" },
  { value: "active", label: "On beta Solu+ now" },
  { value: "extended", label: "With their own date" },
  { value: "ended", label: "Beta ended" },
  { value: "not_beta", label: "Joined after the cutover" },
];

export default async function BetaPage({ searchParams }: PageProps<"/manage/beta">) {
  const params = await searchParams;
  const q = param(params.q);
  const show = param(params.show);
  const page = Math.max(0, Number(param(params.page) ?? 0) || 0);

  const { adminBetaSummary: summary, adminBetaMembers } = await adminRequest(Beta, {
    page,
    limit: 50,
    search: q || undefined,
    show: show || undefined,
  });
  const keep = { q, show };

  const stats = [
    { label: "On beta Solu+ now", value: summary.active },
    { label: "With their own date", value: summary.extended },
    { label: "Beta ended", value: summary.ended },
    { label: "Joined after the cutover", value: summary.not_beta },
  ];

  return (
    <div className="grid gap-4">
      <div className="glass grid gap-3 rounded-2xl p-4">
        <p className="text-sm">
          Everyone who joined before{" "}
          <span className="font-semibold">{formatDate(summary.cutover, true)}</span> has Solu+ until then. A date you
          set here replaces it for that member: later to extend, earlier to end sooner. Beta members keep the founding
          price until {formatDate(summary.founding_deadline, true)}.
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl bg-white/50 px-3 py-2">
              <div className="text-xl font-semibold tabular-nums">{stat.value}</div>
              <div className="text-xs text-muted-foreground">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      <form className="glass flex flex-wrap items-end gap-3 rounded-xl p-3" action="/manage/beta">
        <label className="grid min-w-56 flex-1 gap-1 text-xs text-muted-foreground">
          Search
          <span className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input name="q" defaultValue={q} placeholder="Name or email" className="h-9 bg-white/60 pl-8" />
          </span>
        </label>
        <FilterSelect name="show" label="Show" value={show} options={SHOWS} />
        <Button type="submit" className="h-9">
          Apply
        </Button>
        {q || show ? (
          <Link href="/manage/beta" className="h-9 content-center px-1 text-sm text-muted-foreground hover:text-foreground">
            Clear
          </Link>
        ) : null}
      </form>

      <BetaTable rows={adminBetaMembers.nodes} cutover={summary.cutover} />

      <Pager
        page={adminBetaMembers.page}
        limit={adminBetaMembers.limit}
        total={adminBetaMembers.total}
        href={(next) => `/manage/beta${query({ ...keep, page: next || undefined })}`}
      />
    </div>
  );
}
