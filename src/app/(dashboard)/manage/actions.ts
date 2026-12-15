"use server";

import { revalidatePath } from "next/cache";
import { graphql } from "@/lib/gql";
import type { AdminGroupInput, CreateEventInput } from "@/lib/gql/graphql";
import { adminRequest, errorMessage } from "@/lib/server/api";

export interface Result<T = true> {
  data?: T;
  error?: string;
}

const attempt = async <T,>(path: string | null, work: () => Promise<T>): Promise<Result<T>> => {
  try {
    const data = await work();
    if (path) revalidatePath(path);
    return { data };
  } catch (error) {
    return { error: errorMessage(error) };
  }
};

// ---- Hangouts -------------------------------------------------------------------------------

const HANGOUTS = "/manage/hangouts";

const SaveEvent = graphql(`
  mutation AdminSaveEvent($id: String, $input: CreateEventInput!) {
    adminSaveEvent(id: $id, input: $input) { id title }
  }
`);
const CancelEvent = graphql(`
  mutation AdminCancelEvent($input: AdminCancelEventInput!) {
    adminCancelEvent(input: $input)
  }
`);
const DeleteEvent = graphql(`
  mutation AdminDeleteEvent($input: AdminModerationInput!) {
    adminDeleteEvent(input: $input)
  }
`);
const TellWaitlist = graphql(`
  mutation AdminTellWaitlist($eventId: String!) {
    adminTellWaitlist(event_id: $eventId)
  }
`);
const Waitlist = graphql(`
  query AdminHangoutWaitlist($page: Int, $limit: Int, $show: String) {
    adminHangoutWaitlist(page: $page, limit: $limit, show: $show) {
      total
      page
      limit
      waiting
      told
      nodes {
        joined_at
        notified_at
        notified_event_title
        member { id name email image_url }
      }
    }
  }
`);

export async function saveEvent(id: string | null, input: CreateEventInput) {
  return attempt(HANGOUTS, () => adminRequest(SaveEvent, { id, input }));
}

export async function cancelEvent(id: string, reason: string, notify: boolean) {
  return attempt(HANGOUTS, () => adminRequest(CancelEvent, { input: { id, reason, notify_attendees: notify } }));
}

export async function deleteEvent(id: string, reason: string) {
  return attempt(HANGOUTS, () => adminRequest(DeleteEvent, { input: { id, reason } }));
}

export async function tellWaitlist(eventId: string) {
  return attempt(HANGOUTS, async () => (await adminRequest(TellWaitlist, { eventId })).adminTellWaitlist);
}

export async function loadWaitlist(show: "waiting" | "told", page: number) {
  return attempt(null, async () => (await adminRequest(Waitlist, { show, page, limit: 50 })).adminHangoutWaitlist);
}

// ---- Communities ----------------------------------------------------------------------------

const COMMUNITIES = "/manage/communities";

const SaveGroup = graphql(`
  mutation AdminSaveGroup($id: String, $input: AdminGroupInput!) {
    adminSaveGroup(id: $id, input: $input) { id name }
  }
`);
const DeleteGroup = graphql(`
  mutation AdminDeleteGroup($input: AdminModerationInput!) {
    adminDeleteGroup(input: $input)
  }
`);
const GroupRequests = graphql(`
  query AdminGroupRequests($groupId: String!) {
    adminGroupRequests(group_id: $groupId) {
      id
      requested_at
      member { id name email image_url }
    }
  }
`);
const AnswerRequest = graphql(`
  mutation AdminAnswerGroupRequest($input: AdminAnswerGroupRequestInput!) {
    adminAnswerGroupRequest(input: $input)
  }
`);

export async function saveGroup(id: string | null, input: AdminGroupInput) {
  return attempt(COMMUNITIES, () => adminRequest(SaveGroup, { id, input }));
}

export async function deleteGroup(id: string, reason: string) {
  return attempt(COMMUNITIES, () => adminRequest(DeleteGroup, { input: { id, reason } }));
}

export async function loadGroupRequests(groupId: string) {
  return attempt(null, async () => (await adminRequest(GroupRequests, { groupId })).adminGroupRequests);
}

export async function answerGroupRequest(id: string, accept: boolean) {
  return attempt(COMMUNITIES, () => adminRequest(AnswerRequest, { input: { id, accept } }));
}

// ---- Beta -----------------------------------------------------------------------------------

const SetBeta = graphql(`
  mutation AdminSetBetaUntil($input: AdminSetBetaInput!) {
    adminSetBetaUntil(input: $input) { updated not_found }
  }
`);

/**
 * `until`: an ISO date-time, or null for "back to the cutover date". Members are picked by id
 * (table selection) and/or by email (a pasted list).
 */
export async function setBetaUntil(input: { userIds?: string[]; emails?: string[]; until: string | null }) {
  return attempt("/manage/beta", async () =>
    (
      await adminRequest(SetBeta, {
        input: { user_ids: input.userIds ?? null, emails: input.emails ?? null, until: input.until },
      })
    ).adminSetBetaUntil,
  );
}
