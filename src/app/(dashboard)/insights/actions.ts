"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { graphql } from "@/lib/gql";
import type { AdminStoreDownloadsInput } from "@/lib/gql/graphql";
import { adminRequest, errorMessage } from "@/lib/server/api";
import { ACCESS_COOKIE, API_ORIGIN } from "@/lib/server/session";

const SetStoreDownloads = graphql(`
  mutation AdminSetStoreDownloads($input: AdminStoreDownloadsInput!) {
    adminSetStoreDownloads(input: $input) {
      date
      ios
      android
      source
    }
  }
`);

const StoreDownloads = graphql(`
  query AdminStoreDownloads($days: Int) {
    adminStoreDownloads(days: $days) {
      date
      ios
      android
      source
    }
  }
`);

export interface StoreReportFile {
  name: string;
  kind: "app_store_report" | "play_report" | "template" | null;
  days: number;
  from: string | null;
  to: string | null;
  downloads: number;
  error: string | null;
}

const MAX_FILES = 31;
const MAX_BYTES = 4 * 1024 * 1024;

export async function setStoreDownloads(input: AdminStoreDownloadsInput) {
  try {
    const { adminSetStoreDownloads } = await adminRequest(SetStoreDownloads, { input });
    revalidatePath("/insights/users");
    return { data: adminSetStoreDownloads };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function loadStoreDownloads(days = 30) {
  try {
    return { data: (await adminRequest(StoreDownloads, { days })).adminStoreDownloads };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

/** Sends store reports to `POST /v1/admin/insights/store-downloads` as the signed-in admin. */
export async function importStoreReports(form: FormData): Promise<{ data?: StoreReportFile[]; error?: string }> {
  const files = form.getAll("files").filter((entry): entry is File => entry instanceof File && entry.size > 0);
  if (!files.length) return { error: "Choose a report from App Store Connect or Google Play." };
  if (files.length > MAX_FILES) return { error: `Up to ${MAX_FILES} files at a time.` };
  if (files.some((file) => file.size > MAX_BYTES)) return { error: "Each file must be under 4 MB." };

  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) redirect("/login");

  const body = new FormData();
  for (const file of files) body.append("files", file, file.name);
  let response: Response;
  try {
    response = await fetch(`${API_ORIGIN}/v1/admin/insights/store-downloads`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body,
      cache: "no-store",
    });
  } catch {
    return { error: "The API isn't answering. Is it running?" };
  }
  if (response.status === 401) redirect("/login?expired=1");
  const json = (await response.json().catch(() => null)) as
    | { files?: StoreReportFile[]; message?: string; explanation?: string }
    | null;
  if (!response.ok || !json?.files) {
    return { error: json?.explanation ?? json?.message ?? `The API answered ${response.status}.` };
  }
  if (json.files.some((file) => !file.error)) revalidatePath("/insights/users");
  return { data: json.files };
}
