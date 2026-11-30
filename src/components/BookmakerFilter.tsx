import Link from "next/link";
import type { ReactNode } from "react";
import type { BookmakerOption } from "./BetFields";
import { Avatar } from "./Avatar";
import { BookmakerLogo } from "./BookmakerLogo";

const CHIP = "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition";
const ON = "bg-accent-soft text-accent-ink ring-2 ring-accent";
const OFF = "bg-surface text-ink-2 ring-line hover:ring-line-strong";

/**
 * A row of filter chips. Phones: one row you swipe sideways. Wider screens: the chips wrap onto more
 * lines, so none are hidden (a mouse can't easily scroll a row sideways).
 */
function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0">
      <div className="flex w-max gap-2 p-0.5 sm:w-auto sm:flex-wrap">{children}</div>
    </nav>
  );
}

/** Show spilforslag from one or more betting sites. Each chip toggles that site; "Alle sites" clears it. */
export function BookmakerFilter({
  bookmakers,
  selected,
  hrefFor,
}: {
  bookmakers: BookmakerOption[];
  selected: number[];
  /** link for a given selection – keeps the page's other filters */
  hrefFor: (ids: number[]) => string;
}) {
  return (
    <ChipRow label="Filter by betting site">
      <Link href={hrefFor([])} aria-current={selected.length === 0 ? "true" : undefined} className={`${CHIP} ${selected.length === 0 ? ON : OFF}`}>
        Alle sites
      </Link>
      {bookmakers.map((b) => {
        const active = selected.includes(b.id);
        const next = active ? selected.filter((x) => x !== b.id) : [...selected, b.id];
        return (
          <Link key={b.id} href={hrefFor(next)} aria-pressed={active} className={`${CHIP} ${active ? ON : OFF}`}>
            <BookmakerLogo name={b.name} url={b.url} size={18} />
            {b.name}
            {active && <span aria-hidden className="text-xs">✕</span>}
          </Link>
        );
      })}
    </ChipRow>
  );
}

/** Show one tipster's spilforslag (tap again to show everyone's). */
export function TipsterFilter({
  tipsters,
  selected,
  hrefFor,
}: {
  tipsters: { id: string; username: string; avatar_url: string | null }[];
  selected: string | null;
  hrefFor: (id: string | null) => string;
}) {
  return (
    <ChipRow label="Filter by tipster">
      <Link href={hrefFor(null)} aria-current={selected === null ? "true" : undefined} className={`${CHIP} ${selected === null ? ON : OFF}`}>
        Alle tippere
      </Link>
      {tipsters.map((t) => {
        const active = t.id === selected;
        return (
          <Link key={t.id} href={hrefFor(active ? null : t.id)} aria-pressed={active} className={`${CHIP} ${active ? ON : OFF}`}>
            <Avatar url={t.avatar_url} name={t.username} size={20} />@{t.username}
            {active && <span aria-hidden className="text-xs">✕</span>}
          </Link>
        );
      })}
    </ChipRow>
  );
}
