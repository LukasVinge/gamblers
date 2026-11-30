import Link from "next/link";
import QRCode from "qrcode";
import { regenerateInvite } from "./actions";
import { getAuth } from "@/lib/supabase/server";
import { getMainGroup } from "@/lib/group";
import { getBaseUrl } from "@/lib/url";
import { getTails } from "@/lib/tails";
import { inviteMessage, openTipsDigest } from "@/lib/shareText";
import { legsMissing, TIP_SELECT, TIP_SELECT_BASIC, toTipView, type TipRow as TipDbRow } from "@/lib/types";
import { sortBookmakers } from "@/lib/bookmakerLogo";
import { orderFeed } from "@/lib/feedOrder";
import type { BookmakerOption } from "@/components/BetFields";
import { BookmakerFilter, TipsterFilter } from "@/components/BookmakerFilter";
import { TipRow } from "@/components/TipRow";
import { GroupHeader, NotInGroup } from "@/components/GroupHeader";
import { SegmentedLinks } from "@/components/Segmented";
import { Avatar } from "@/components/Avatar";
import { InstallHint } from "@/components/InstallHint";
import { NotificationToggle } from "@/components/NotificationToggle";
import { RemoveMemberButton } from "@/components/RemoveMemberButton";
import { MakeAdminButton } from "@/components/MakeAdminButton";
import { getSocial } from "@/lib/social";
import { ShareSheet } from "@/components/ShareSheet";
import { btnGhost, btnPrimary, Card, Notice } from "@/components/ui";

type View = "upcoming" | "settled" | "all";
type Member = { user_id: string; role: string; profile: { username: string; avatar_url?: string | null } | null };

function Landing() {
  return (
    <section className="space-y-8 py-10">
      <div className="space-y-4">
        <p className="text-sm font-medium uppercase tracking-widest text-accent">Gamblers · invite only</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Post your tips. Track every hit and miss. Settle the arguments.
        </h1>
        <p className="max-w-xl text-muted">
          Share odds from any bookmaker, settle results, and let the leaderboard show who really has the best ROI.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/login" className={btnPrimary}>
          Log in
        </Link>
        <Link href="/signup" className={btnGhost}>
          I have an invite
        </Link>
      </div>
      <InstallHint />
    </section>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; error?: string; notice?: string; fixture?: string; bm?: string; by?: string }>;
}) {
  const { supabase, user } = await getAuth();
  if (!user) return <Landing />;

  const group = await getMainGroup(supabase);
  if (!group) return <NotInGroup />;

  const sp = await searchParams;
  const view: View = sp.view === "settled" || sp.view === "all" ? sp.view : "upcoming";
  const id = group.id;

  const fixtureId = /^\d+$/.test(sp.fixture ?? "") ? Number(sp.fixture) : null;
  // ?bm=2,14 → only spilforslag from these bookmakers
  const bmIds = [...new Set((sp.bm ?? "").split(",").filter((x) => /^\d+$/.test(x)).map(Number))];
  // ?by=<user id> → only one tipster's spilforslag
  const byId = /^[0-9a-f-]{36}$/i.test(sp.by ?? "") ? sp.by! : null;

  const tipsQuery = (select: string) => {
    let q = supabase.from("tips").select(select).eq("group_id", id).limit(100);
    if (fixtureId) q = q.eq("fixture_id", fixtureId);
    if (bmIds.length) q = q.in("bookmaker_id", bmIds);
    if (byId) q = q.eq("author_id", byId);
    if (view === "upcoming") q = q.eq("status", "pending").order("kickoff_at", { ascending: true });
    else if (view === "settled") q = q.neq("status", "pending").order("kickoff_at", { ascending: false });
    else q = q.order("kickoff_at", { ascending: false });
    return q;
  };

  const [firstTips, { data: memberRows }, { data: tipBookmakers }, { data: bookmakers }] = await Promise.all([
    tipsQuery(TIP_SELECT),
    supabase.from("group_members").select("user_id, role, profile:profiles(username, avatar_url)").eq("group_id", id).order("joined_at"),
    supabase.from("tips").select("bookmaker_id, author_id").eq("group_id", id),
    supabase.from("bookmakers").select("id, name, url").order("id"),
  ]);
  // Before migration 0012 there's no tip_legs table – load the feed without combo matches.
  const { data: tipRows } = legsMissing(firstTips.error) ? await tipsQuery(TIP_SELECT_BASIC) : firstTips;

  const tips = ((tipRows ?? []) as unknown as TipDbRow[]).map(toTipView);
  const allTips = (tipBookmakers ?? []) as { bookmaker_id: number; author_id: string }[];
  const totalTips = allTips.length;
  // Filter chips: only bookmakers the group has actually used (plus any already selected)
  const usedBm = new Set([...allTips.map((t) => t.bookmaker_id), ...bmIds]);
  const filterBookmakers = sortBookmakers(((bookmakers ?? []) as BookmakerOption[]).filter((b) => usedBm.has(b.id)));
  const members = (memberRows ?? []) as unknown as Member[];
  const isAdmin = members.some((m) => m.user_id === user.id && m.role === "admin");

  // One parallel round trip for everything else:
  //  · 🤝 who's on which tip
  //  · 💬 comments + reactions
  //  · (admin) the invite code – the database hides it from everyone else
  const [tails, social, inviteRes, baseUrl] = await Promise.all([
    getTails(supabase, tips.map((t) => t.id)),
    getSocial(supabase, tips.map((t) => t.id), user.id),
    isAdmin ? supabase.rpc("get_invite_code", { p_group: id }) : null,
    getBaseUrl(),
  ]);

  const tipCounts = new Map<string, number>();
  allTips.forEach((r) => tipCounts.set(r.author_id, (tipCounts.get(r.author_id) ?? 0) + 1));

  const tipUrl = (slug: string) => `${baseUrl}/t/${slug}`;
  const inviteCode = inviteRes && !inviteRes.error ? (inviteRes.data as string | null) : null;
  const inviteUrl = inviteCode ? `${baseUrl}/join/${inviteCode}` : null;
  const qrSvg = inviteUrl ? await QRCode.toString(inviteUrl, { type: "svg", margin: 1 }) : undefined;
  const now = Date.now();
  // Next kickoff at the top; started/settled ones below (Settled view: most recent first, as before)
  const { coming, started: startedTips } = orderFeed(tips, now);
  const feed = view === "settled" ? tips : [...coming, ...startedTips];
  const firstStarted = view === "settled" ? -1 : coming.length;
  // Links that keep the other filters: view + sites + tipster
  const feedHref = (o: { view?: View; bm?: number[]; by?: string | null }) => {
    const p = new URLSearchParams({ view: o.view ?? view });
    const bm = o.bm ?? bmIds;
    if (bm.length) p.set("bm", bm.join(","));
    const by = o.by === undefined ? byId : o.by;
    if (by) p.set("by", by);
    return `/?${p.toString().replace(/%2C/g, ",")}`;
  };
  const filtered = bmIds.length > 0 || byId !== null;
  // Tipster chips: members who have posted something (plus one already selected)
  const tipsters = members
    .filter((m) => tipCounts.has(m.user_id) || m.user_id === byId)
    .map((m) => ({ id: m.user_id, username: m.profile?.username ?? "member", avatar_url: m.profile?.avatar_url ?? null }));

  const needsFriends = isAdmin && inviteUrl !== null && members.length < 2;
  const needsTips = (totalTips ?? 0) === 0;

  const invite = (label: string, primary: boolean) =>
    inviteUrl ? (
      <ShareSheet
        title={`Invite friends to ${group.name}`}
        message={inviteMessage(group.name)}
        url={inviteUrl}
        label={label}
        primary={primary}
        qrSvg={qrSvg}
      />
    ) : null;

  return (
    <div className="space-y-6">
      <GroupHeader active="tips" />
      <InstallHint />
      <NotificationToggle variant="prompt" />
      <Notice error={sp.error} notice={sp.notice} />

      {(needsFriends || needsTips) && (
        <Card className="space-y-4 border-accent/30 bg-accent-soft p-5">
          <h2 className="font-semibold">Get {group.name} going 🚀</h2>
          <ol className="space-y-3 text-sm">
            {isAdmin && (
              <li className="flex items-center justify-between gap-3">
                <span className={needsFriends ? "" : "text-muted line-through"}>
                  <b>1.</b> Invite your friends – they sign up and land straight in {group.name}
                </span>
                {needsFriends && invite("Invite", true)}
              </li>
            )}
            <li className="flex items-center justify-between gap-3">
              <span className={needsTips ? "" : "text-muted line-through"}>
                {isAdmin && <b>2. </b>}Post the first tip and share it in your group chat
              </span>
              {needsTips && (
                <Link href="/new" className={btnPrimary}>
                  Post tip
                </Link>
              )}
            </li>
          </ol>
        </Card>
      )}

      {fixtureId && (
        <div className="flex items-center justify-between rounded-lg bg-surface px-4 py-2 text-sm ring-1 ring-line">
          <span className="text-ink-2">Showing spilforslag for one match</span>
          <Link href="/" className="text-accent hover:underline">
            Show all
          </Link>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedLinks
          active={view}
          className="sm:w-80"
          items={[
            { key: "upcoming", href: feedHref({ view: "upcoming" }), label: "Upcoming" },
            { key: "settled", href: feedHref({ view: "settled" }), label: "Settled" },
            { key: "all", href: feedHref({ view: "all" }), label: "All" },
          ]}
        />
        {view === "upcoming" && tips.length > 1 && (
          <div className="self-end sm:self-auto">
            <ShareSheet
              size="sm"
              label={`Share all ${tips.length} open tips`}
              title="Share all open tips"
              message={openTipsDigest(group.name, feed, (t) => tipUrl(t.share_slug))}
            />
          </div>
        )}
      </div>

      {(filterBookmakers.length > 1 || tipsters.length > 1) && (
        <div className="space-y-2">
          {tipsters.length > 1 && <TipsterFilter tipsters={tipsters} selected={byId} hrefFor={(by) => feedHref({ by })} />}
          {filterBookmakers.length > 1 && (
            <BookmakerFilter bookmakers={filterBookmakers} selected={bmIds} hrefFor={(bm) => feedHref({ bm })} />
          )}
        </div>
      )}

      {tips.length === 0 ? (
        <Card className="space-y-3 p-8 text-center text-muted">
          <p>
            {filtered
              ? "Ingen spilforslag med de valgte filtre her."
              : view === "upcoming"
                ? "No open spilforslag right now – find a match in the Kampprogram."
                : "Nothing here yet."}
          </p>
          {view === "upcoming" && !filtered && (
            <Link href="/kampprogram" className={btnPrimary}>
              Open Kampprogram
            </Link>
          )}
        </Card>
      ) : (
        // Compact list: one row per spilforslag; the row opens it (comments, reactions, settle, edit live there)
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {feed.map((t, i) => {
              // divider between the coming matches and the ones that have already started
              const divider = i === firstStarted && i > 0;
              const s = social?.get(t.id);
              const counts = {
                comments: s?.comments.length ?? 0,
                reactions: s ? Object.values(s.reactions).reduce((n, r) => n + r.count, 0) : 0,
              };
              const onIt = tails.get(t.id) ?? [];
              const tail = {
                count: onIt.length,
                mine: onIt.some((u) => u.user_id === user.id),
                // not your own tip, and only until kickoff (the database checks the same)
                canTail: t.author_id !== user.id && t.status === "pending" && Date.parse(t.kickoff_at) > now,
              };
              return (
                <li key={t.id}>
                  {divider && (
                    <h2 className="border-b border-line bg-subtle px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      {view === "upcoming" ? "⏳ Startet – venter på resultat" : "Startede og afgjorte"}
                    </h2>
                  )}
                  <TipRow tip={t} counts={counts} tail={tail} />
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <div className={`grid gap-4 ${inviteUrl ? "sm:grid-cols-2" : ""}`}>
        {inviteUrl && (
          <Card className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Invite friends</h2>
              <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] text-muted">only you see this</span>
            </div>
            <p className="text-sm text-muted">Send the link in your group chat, or show the QR code to friends next to you.</p>
            {invite("Invite friends", false)}
            <form action={regenerateInvite}>
              <input type="hidden" name="groupId" value={id} />
              <button className="text-xs text-muted hover:text-ink-2">Reset invite link (old one stops working)</button>
            </form>
          </Card>
        )}
        <Card className="space-y-3 p-5">
          <h2 className="font-semibold">Members ({members.length})</h2>
          {isAdmin ? (
            <ul className="divide-y divide-line text-sm">
              {members.map((m) => (
                <li key={m.user_id} className="flex items-center justify-between gap-3 py-2">
                  <span className="flex items-center gap-2">
                    <Avatar url={m.profile?.avatar_url} name={m.profile?.username ?? "?"} size={28} />
                    @{m.profile?.username}
                    {m.role === "admin" && <span className="text-xs text-accent">admin</span>}
                    {m.user_id === user.id && <span className="ml-1.5 text-xs text-faint">(you)</span>}
                  </span>
                  {m.role !== "admin" && m.user_id !== user.id && (
                    <span className="flex shrink-0 items-center gap-1">
                      <MakeAdminButton groupId={id} userId={m.user_id} username={m.profile?.username ?? "member"} />
                      <RemoveMemberButton
                        groupId={id}
                        userId={m.user_id}
                        username={m.profile?.username ?? "member"}
                        tipCount={tipCounts.get(m.user_id) ?? 0}
                      />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <ul className="flex flex-wrap gap-2 text-sm">
              {members.map((m) => (
                <li key={m.user_id} className="flex items-center gap-1.5 rounded-full bg-subtle py-1 pl-1 pr-3">
                  <Avatar url={m.profile?.avatar_url} name={m.profile?.username ?? "?"} size={22} />
                  @{m.profile?.username}
                  {m.role === "admin" && <span className="ml-1 text-xs text-accent">admin</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
