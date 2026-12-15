import { graphql } from "@/lib/gql";
import { adminRequest } from "@/lib/server/api";
import { csvResponse } from "@/lib/server/csv";

const FeatureUseExport = graphql(`
  query AdminFeatureUseExport($from: String, $to: String) {
    adminFeatureUse(from: $from, to: $to) {
      from
      to
      active_members
      rows { key label area members total note }
      hangouts { title start_time views viewers signups confirmed }
    }
  }
`);

/** `GET /insights/feature-use/export?from=…&to=…`: the Features and Hangouts tables as one CSV. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const { adminFeatureUse: f } = await adminRequest(FeatureUseExport, {
    from: params.get("from") || undefined,
    to: params.get("to") || undefined,
  });
  const percent = (members: number) => (f.active_members ? Math.round((members / f.active_members) * 1000) / 10 : "");
  return csvResponse(
    `solu-feature-use-${f.from}-to-${f.to}.csv`,
    ["Section", "Item", "Area", "Members", "% of active members", "Times", "How it's counted"],
    [
      ["Base", "Active members (opened Solu)", "", f.active_members, 100, "", `${f.from} to ${f.to}, Dubai days`],
      ...f.rows.map((row) => ["Feature", row.label, row.area, row.members, percent(row.members), row.total, row.note ?? ""]),
      ...f.hangouts.map((hangout) => [
        "Hangout",
        `${hangout.title} (${new Date(hangout.start_time).toISOString().slice(0, 10)})`,
        "Community",
        hangout.viewers,
        percent(hangout.viewers),
        hangout.views,
        `${hangout.signups} sign-ups, ${hangout.confirmed} still booked`,
      ]),
    ],
  );
}
