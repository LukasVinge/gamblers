import Link from "next/link";
import { fmtOdds, fmtStake, fmtUnits, profitClass, STATUS_LABEL, tipProfit } from "@/lib/format";
import { countsOnLeaderboard, promoBadge } from "@/lib/promos";
import { isCombo, type TipView } from "@/lib/types";
import { Avatar } from "./Avatar";
import { BookmakerLogo } from "./BookmakerLogo";
import { TailToggle } from "./TailToggle";
import { TeamLogo } from "./TeamLogo";

const TZ = "Europe/Copenhagen";
const weekday = (iso: string) => {
  const d = new Intl.DateTimeFormat("da-DK", { weekday: "short", timeZone: TZ }).format(new Date(iso)).replace(".", "");
  return d.charAt(0).toUpperCase() + d.slice(1) + ".";
};
const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat("da-DK", { day: "2-digit", month: "2-digit", timeZone: TZ }).format(new Date(iso)).replace(/\D+$/, "").replace(/\D/, ".");
const clock = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ }).format(new Date(iso));

export type RowCounts = { comments: number; reactions: number };
/** 🤝 for this row: how many play along, whether I do, and whether I may still join/leave. */
export type TailState = { count: number; mine: boolean; canTail: boolean };

/** Phone: the odds box itself carries the result colour. */
const ODDS_BOX_PHONE: Record<TipView["status"], string> = {
  pending: "bg-ink",
  won: "bg-win",
  half_won: "bg-win",
  lost: "bg-loss",
  half_lost: "bg-loss",
  void: "bg-muted",
};

function ResultIcon({ status, small = false }: { status: TipView["status"]; small?: boolean }) {
  const common = small ? "h-3 w-3" : "h-4 w-4";
  switch (status) {
    case "won":
    case "half_won":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={common} aria-hidden>
          <path d="M20 6 9 17l-5-5" />
        </svg>
      );
    case "lost":
    case "half_lost":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" className={common} aria-hidden>
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      );
    case "void":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={common} aria-hidden>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={common} aria-hidden>
          <path d="M6 2h12M6 22h12M7 2v4a5 5 0 0 0 10 0V2M7 22v-4a5 5 0 0 1 10 0v4" />
        </svg>
      );
  }
}

const RESULT_BOX: Record<TipView["status"], string> = {
  pending: "bg-subtle text-ink-2",
  won: "bg-win text-white",
  half_won: "bg-win-soft text-win",
  lost: "bg-loss text-white",
  half_lost: "bg-loss-soft text-loss",
  void: "bg-subtle text-muted",
};

/** "Arsenal – Chelsea" with crests (or "Kombi · 3 kampe") on one line. */
function MatchLine({ tip }: { tip: TipView }) {
  if (isCombo(tip)) {
    return <span className="truncate text-sm font-semibold text-ink sm:text-[15px]">Kombi · {tip.legs!.length} kampe</span>;
  }
  const logos = Boolean(tip.home_logo || tip.away_logo);
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink sm:text-[15px]">
      {logos && (
        <span className="flex shrink-0 -space-x-1">
          <TeamLogo src={tip.home_logo} name={tip.home_team} size={18} />
          <TeamLogo src={tip.away_logo} name={tip.away_team} size={18} />
        </span>
      )}
      {/* one line, shortened as a whole – better than cutting both names */}
      <span className="min-w-0 truncate">
        {tip.home_team} <span className="font-normal text-muted">–</span> {tip.away_team}
      </span>
    </span>
  );
}

/** One spilforslag as a compact list row; the whole row opens the tip's own page. */
export function TipRow({ tip, counts, tail }: { tip: TipView; counts: RowCounts; tail: TailState }) {
  const combo = isCombo(tip);
  const pick = combo ? tip.legs!.map((l) => l.selection).join(" + ") : tip.selection;
  const badge = promoBadge(tip);
  const profit = tipProfit(tip);
  const league = combo ? null : tip.league;

  // The whole row opens the tip (a link stretched over it); the 🤝 button sits on top and only toggles.
  return (
    <div className="group relative flex items-center gap-3 px-3 py-3 transition hover:bg-subtle/60 sm:gap-4 sm:px-4">
      <Link
        href={`/t/${tip.share_slug}`}
        className="absolute inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        aria-label={`${pick} – ${combo ? `kombi med ${tip.legs!.length} kampe` : `${tip.home_team} mod ${tip.away_team}`}, odds ${fmtOdds(tip.boosted_odds ?? tip.odds)}, ${STATUS_LABEL[tip.status]}`}
      />
      {/* When */}
      <span className="pointer-events-none flex w-11 shrink-0 flex-col items-center text-center sm:w-14">
        <span className="text-[11px] leading-tight text-muted sm:text-xs">{weekday(tip.kickoff_at)}</span>
        <span className="text-[11px] leading-tight text-muted sm:text-xs">{dayMonth(tip.kickoff_at)}</span>
        <span className="mt-0.5 font-mono text-sm font-semibold text-ink">{clock(tip.kickoff_at)}</span>
      </span>

      {/* Teams, pick, meta – one column, so the pick gets the width */}
      <span className="pointer-events-none flex min-w-0 flex-1 flex-col gap-1.5">
        <MatchLine tip={tip} />
        <span className="flex min-w-0">
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-win-soft px-2 py-1 text-[13px] font-semibold leading-snug text-win sm:px-2.5 sm:text-sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden>
              <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2zM13 5v2M13 17v2M13 11v2" />
            </svg>
            <span className="line-clamp-2">{pick}</span>
          </span>
        </span>
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span className="flex min-w-0 items-center gap-1.5">
            <Avatar url={tip.author_avatar} name={tip.author_username} size={18} />
            <span className="max-w-[8rem] truncate">{tip.author_username}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <BookmakerLogo name={tip.bookmaker_name} url={tip.bookmaker_url} size={16} />
            <span className="hidden sm:inline">{tip.bookmaker_name}</span>
          </span>
          {league && <span className="hidden max-w-[10rem] truncate sm:inline">· {league}</span>}
          <span className="sm:hidden">· {fmtStake(tip.stake_units)}</span>
          {badge && <span className="rounded bg-boost-soft px-1 text-[10px] font-bold text-boost">{badge}</span>}
          {!countsOnLeaderboard(tip) && <span className="rounded px-1 text-[10px] ring-1 ring-line">uden for leaderboard</span>}
          {(counts.comments > 0 || counts.reactions > 0) && (
            <span className="flex items-center gap-2 text-muted">
              {counts.comments > 0 && <span title="Kommentarer">💬 {counts.comments}</span>}
              {counts.reactions > 0 && <span title="Reaktioner">🔥 {counts.reactions}</span>}
            </span>
          )}
        </span>
        <span className="pointer-events-auto flex empty:hidden">
          <TailToggle tipId={tip.id} count={tail.count} mine={tail.mine} canTail={tail.canTail} />
        </span>
      </span>

      {/* Numbers */}
      <span className="pointer-events-none flex shrink-0 items-stretch gap-1.5 sm:gap-2">
        <span className="hidden w-[4.5rem] flex-col items-center justify-center rounded-xl bg-subtle py-1.5 sm:flex">
          <span className="text-[11px] text-muted">Indsats</span>
          <span className="font-mono text-base font-semibold text-ink">{fmtStake(tip.stake_units)}</span>
        </span>
        {/* Odds – on a phone it also shows the result by its colour (no room for a separate box) */}
        <span className={`flex w-14 flex-col items-center justify-center rounded-xl py-1.5 text-white sm:w-[4.5rem] sm:bg-ink ${ODDS_BOX_PHONE[tip.status]}`}>
          <span className="flex items-center gap-0.5 text-[10px] text-white/80 sm:text-[11px] sm:text-white/70">
            {tip.status !== "pending" && (
              <span className="sm:hidden">
                <ResultIcon status={tip.status} small />
              </span>
            )}
            Odds
          </span>
          <span className="font-mono text-base font-bold leading-tight">{fmtOdds(tip.boosted_odds ?? tip.odds)}</span>
          {tip.boosted_odds && <span className="font-mono text-[10px] text-white/60 line-through">{fmtOdds(tip.odds)}</span>}
          {profit !== null && profit !== 0 && <span className="font-mono text-[10px] font-semibold sm:hidden">{fmtUnits(profit)}</span>}
        </span>
        <span className={`hidden w-[4.5rem] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 sm:flex ${RESULT_BOX[tip.status]}`}>
          <span className="hidden text-[11px] opacity-80 sm:inline">Resultat</span>
          <ResultIcon status={tip.status} />
          {profit !== null && profit !== 0 && (
            <span className={`font-mono text-[10px] font-semibold ${tip.status === "won" || tip.status === "lost" ? "" : profitClass(profit)}`}>
              {fmtUnits(profit)}
            </span>
          )}
          <span className="sr-only">{STATUS_LABEL[tip.status]}</span>
        </span>
      </span>

      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="pointer-events-none hidden h-4 w-4 shrink-0 text-faint transition group-hover:text-ink-2 sm:block" aria-hidden>
        <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
