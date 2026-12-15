import { graphql } from "@/lib/gql";
import { adminRequest } from "@/lib/server/api";
import { csvResponse } from "@/lib/server/csv";

const QuestionsExport = graphql(`
  query AdminAiQuestionsExport($from: String, $to: String, $page: Int) {
    adminAiQuestions(from: $from, to: $to, page: $page, limit: 200) {
      total
      nodes { text phase plan notify created_at }
    }
  }
`);

/** Enough for the beta many times over; the dashboard pages through the rest. */
const MAX_PAGES = 50;

/** `GET /insights/feature-use/questions?from=…&to=…`: every Solu AI question as a CSV, no names. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const from = params.get("from") || undefined;
  const to = params.get("to") || undefined;
  const rows: unknown[][] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { adminAiQuestions } = await adminRequest(QuestionsExport, { from, to, page });
    for (const question of adminAiQuestions.nodes) {
      rows.push([
        new Date(question.created_at).toISOString(),
        question.text,
        question.phase ?? "",
        question.plan === "PLUS" ? "Solu+" : "Free",
        question.notify ? "yes" : "",
      ]);
    }
    if ((page + 1) * 200 >= adminAiQuestions.total) break;
  }
  return csvResponse(`solu-ai-questions-${from ?? "beta"}-to-${to ?? "today"}.csv`, ["Asked (UTC)", "Question", "Phase", "Plan", "Notify me"], rows);
}
