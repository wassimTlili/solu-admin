"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Check, Loader2, Lock, MapPin, MessagesSquare, Pencil, Plus, Trash2, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, PhaseDot } from "@/components/data/bits";
import { Chips, Field } from "@/components/content/form";
import { ReasonDialog } from "@/components/community/reason-dialog";
import { ImageField, isImageReference, useMediaUrl } from "@/components/media/media";
import type { AdminGroupRequestsQuery, AdminGroupsQuery } from "@/lib/gql/graphql";
import { answerGroupRequest, deleteGroup, loadGroupRequests, saveGroup } from "../actions";

type Community = AdminGroupsQuery["adminGroups"]["nodes"][number];
type Interest = AdminGroupsQuery["adminInterests"][number];
type Request = AdminGroupRequestsQuery["adminGroupRequests"][number];

export function CommunityGrid({ communities, interests }: { communities: Community[]; interests: Interest[] }) {
  const [editing, setEditing] = useState<Community | "new" | null>(null);
  const [deleting, setDeleting] = useState<Community | null>(null);
  const [pending, startTransition] = useTransition();
  const media = useMediaUrl();

  return (
    <>
      <div className="flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus /> New community
        </Button>
      </div>

      {communities.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {communities.map((community) => (
            <div key={community.id} className="glass grid content-start overflow-hidden rounded-2xl">
              <div className="relative h-28 bg-gradient-to-br from-[#904EB4]/25 to-[#FC7B00]/25">
                {community.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={media(community.image_url) ?? undefined} alt="" className="size-full object-cover" />
                ) : null}
                {community.type === "PRIVATE" ? (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-white/85 px-2 py-0.5 text-[11px]">
                    <Lock className="size-3" /> Private
                  </span>
                ) : null}
              </div>
              <div className="grid gap-2.5 p-3.5">
                <div className="grid gap-0.5">
                  <p className="font-medium">{community.name}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    {community.location ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" /> {community.location}
                      </span>
                    ) : null}
                    {community.phase_tag ? <PhaseDot phase={community.phase_tag} /> : null}
                  </p>
                </div>
                {community.description ? (
                  <p className="line-clamp-2 text-sm text-muted-foreground">{community.description}</p>
                ) : null}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" />
                    <span className="font-semibold text-foreground">{community.members}</span> member
                    {community.members === 1 ? "" : "s"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessagesSquare className="size-3.5" /> {community.posts} post{community.posts === 1 ? "" : "s"}
                  </span>
                  {community.pending ? (
                    <button
                      type="button"
                      onClick={() => setEditing(community)}
                      className="inline-flex items-center gap-1 text-amber-700 hover:underline"
                    >
                      <UserPlus className="size-3.5" /> {community.pending} waiting
                    </button>
                  ) : null}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <Avatar className="size-5">
                    {community.owner.image_url ? <AvatarImage src={community.owner.image_url} alt="" /> : null}
                    <AvatarFallback className="text-[10px]">{community.owner.name.slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <span className="text-muted-foreground">
                    Owner{" "}
                    {community.team_owned ? (
                      <span className="text-foreground">Solu team</span>
                    ) : (
                      <Link href={`/members/${community.owner.id}`} className="text-foreground hover:underline">
                        {community.owner.name}
                      </Link>
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-t border-black/5 pt-2.5">
                  <span className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditing(community)}>
                      <Pencil /> Edit
                    </Button>
                    <Link
                      href={`/community/posts?group=${community.id}&group_name=${encodeURIComponent(community.name)}`}
                      className={buttonVariants({ variant: "ghost", size: "sm" })}
                    >
                      Posts
                    </Link>
                  </span>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleting(community)}>
                    <Trash2 /> Delete
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="glass rounded-2xl py-14 text-center text-sm text-muted-foreground">No communities match.</div>
      )}

      <Sheet open={editing !== null} onOpenChange={(next) => (next ? null : setEditing(null))}>
        <SheetContent className="w-full gap-0 data-[side=right]:sm:max-w-xl">
          {editing ? (
            <CommunityForm
              key={editing === "new" ? "new" : editing.id}
              community={editing === "new" ? null : editing}
              interests={interests}
              onDone={() => setEditing(null)}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <ReasonDialog
        key={deleting?.id ?? "none"}
        open={deleting !== null}
        onOpenChange={(next) => (next ? null : setDeleting(null))}
        title={`Delete ${deleting?.name ?? "this community"}?`}
        description={`Its ${deleting?.members ?? 0} memberships and ${deleting?.posts ?? 0} posts (with their comments) are removed for good. Members are not told.`}
        confirmLabel="Delete community"
        destructive
        confirmText={deleting?.name}
        pending={pending}
        onConfirm={(reason) =>
          startTransition(async () => {
            if (!deleting) return;
            const result = await deleteGroup(deleting.id, reason);
            if (result.error) toast.error(result.error);
            else {
              toast.success("Community deleted");
              setDeleting(null);
            }
          })
        }
      />
    </>
  );
}

function CommunityForm({
  community,
  interests,
  onDone,
}: {
  community: Community | null;
  interests: Interest[];
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(community?.name ?? "");
  const [description, setDescription] = useState(community?.description ?? "");
  const [isPrivate, setPrivate] = useState(community?.type === "PRIVATE");
  const [image, setImage] = useState(community?.image_url ?? "");
  const [city, setCity] = useState(community?.location ?? "");
  const [pinned, setPinned] = useState(community?.pinned_message ?? "");
  const [topics, setTopics] = useState<string[]>(community?.topics ?? []);

  const isNew = !community;
  const valid =
    name.trim().length >= 2 &&
    name.trim().length <= 100 &&
    description.length <= 500 &&
    pinned.length <= 1000 &&
    isImageReference(image);

  const save = () =>
    startTransition(async () => {
      const result = await saveGroup(community?.id ?? null, {
        name: name.trim(),
        description: description.trim() || null,
        type: isPrivate ? "PRIVATE" : "PUBLIC",
        image_url: image || null,
        location: city.trim() || null,
        pinned_message: pinned.trim() || null,
        topics,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(isNew ? "Community created" : "Community saved");
      onDone();
    });

  return (
    <>
      <SheetHeader className="border-b border-black/5">
        <SheetTitle>{isNew ? "New community" : community.name}</SheetTitle>
        <SheetDescription>
          {isNew
            ? "It belongs to the Solu team account, so no one's personal name shows as its owner. Members find it in Community and in suggestions that match its topics."
            : `${community.members} member${community.members === 1 ? "" : "s"} · ${community.posts} post${community.posts === 1 ? "" : "s"} · made ${formatDate(community.created_at)}`}
        </SheetDescription>
      </SheetHeader>

      <div className="grid flex-1 content-start gap-4 overflow-y-auto p-4">
        {community?.phase_tag ? (
          <p className="rounded-xl bg-primary/8 px-3 py-2 text-sm">
            Phase community: members join and leave by themselves as their phase changes.
          </p>
        ) : null}

        <Field label="Name" count={name.length} max={100}>
          <Input value={name} onChange={(event) => setName(event.target.value)} className="bg-white/60" />
        </Field>
        <Field label="Description" count={description.length} max={500}>
          <Textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className="bg-white/60" />
        </Field>
        <Field label="Image" hint={isImageReference(image) ? "The cover at the top of the community." : "Start the link with https://"}>
          <ImageField value={image} onChange={setImage} />
        </Field>

        <label className="glass flex items-center justify-between gap-3 rounded-xl p-3">
          <span className="grid">
            <span className="text-sm font-medium">Private</span>
            <span className="text-xs text-muted-foreground">
              Members ask to join and wait for a yes. You answer requests here.
            </span>
          </span>
          <Switch checked={isPrivate} onCheckedChange={(checked) => setPrivate(checked)} />
        </label>

        <Field label="City" hint="Optional, e.g. Dubai">
          <Input value={city} onChange={(event) => setCity(event.target.value)} className="bg-white/60" />
        </Field>
        <Field label="Pinned message" count={pinned.length} max={1000} hint="Shown at the top of the community.">
          <Textarea value={pinned} onChange={(event) => setPinned(event.target.value)} rows={2} className="bg-white/60" />
        </Field>
        <Field label="Topics" hint="Members who chose these interests in onboarding see it in their suggestions.">
          <Chips
            options={interests.map((interest) => ({ value: interest.id, label: interest.name }))}
            value={topics}
            onChange={setTopics}
            max={10}
          />
        </Field>

        {community && (community.pending > 0 || community.type === "PRIVATE") ? <Requests communityId={community.id} /> : null}
      </div>

      <SheetFooter className="flex-row justify-end border-t border-black/5">
        <Button disabled={pending || !valid} onClick={save}>
          {isNew ? "Create community" : "Save changes"}
        </Button>
      </SheetFooter>
    </>
  );
}

/** Join requests for a private community: accept (she's told) or decline. */
function Requests({ communityId }: { communityId: string }) {
  const [requests, setRequests] = useState<Request[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    let live = true;
    loadGroupRequests(communityId).then((result) => {
      if (!live) return;
      if (result.error) toast.error(result.error);
      setRequests(result.data ?? []);
    });
    return () => {
      live = false;
    };
  }, [communityId]);

  const answer = (request: Request, accept: boolean) => {
    setBusy(request.id);
    startTransition(async () => {
      const result = await answerGroupRequest(request.id, accept);
      setBusy(null);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(accept ? `${request.member.name} is in, and was told` : "Request declined");
      setRequests((current) => current?.filter((item) => item.id !== request.id) ?? null);
    });
  };

  return (
    <section className="grid gap-2 border-t border-black/5 pt-4">
      <h3 className="text-sm font-medium">Join requests</h3>
      {requests === null ? (
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      ) : requests.length ? (
        requests.map((request) => (
          <div key={request.id} className="flex items-center gap-3 rounded-xl bg-white/50 px-2.5 py-2">
            <Avatar className="size-8">
              {request.member.image_url ? <AvatarImage src={request.member.image_url} alt="" /> : null}
              <AvatarFallback>{request.member.name.slice(0, 1)}</AvatarFallback>
            </Avatar>
            <span className="grid min-w-0 flex-1">
              <Link href={`/members/${request.member.id}`} className="truncate text-sm hover:underline">
                {request.member.name}
              </Link>
              <span className="text-xs text-muted-foreground">Asked {formatDate(request.requested_at)}</span>
            </span>
            <Button size="sm" variant="outline" disabled={busy === request.id} onClick={() => answer(request, true)}>
              <Check /> Accept
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Decline ${request.member.name}`}
              disabled={busy === request.id}
              onClick={() => answer(request, false)}
            >
              <X />
            </Button>
          </div>
        ))
      ) : (
        <p className="text-sm text-muted-foreground">No requests waiting.</p>
      )}
    </section>
  );
}
