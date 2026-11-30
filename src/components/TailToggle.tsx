"use client";

import { useState, useTransition } from "react";
import { toggleTail } from "@/app/actions";

/**
 * One-tap "🤝 Jeg spiller med" for a list row. Updates at once, saves in the background, and rolls back
 * with a short message if the database says no (e.g. the match just started).
 * Read-only (just the count) on your own tip and after kickoff.
 */
export function TailToggle({ tipId, count, mine, canTail }: { tipId: string; count: number; mine: boolean; canTail: boolean }) {
  const [state, setState] = useState({ count, mine });
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (!canTail) {
    return state.count > 0 ? (
      <span className="relative z-10 inline-flex items-center gap-1 text-xs text-muted" title={`${state.count} spiller med`}>
        <span aria-hidden>🤝</span>
        {state.count}
      </span>
    ) : null;
  }

  function toggle(e: React.MouseEvent) {
    e.preventDefault(); // the row is a link – this tap is only for the button
    e.stopPropagation();
    if (pending) return;
    const before = state;
    const join = !state.mine;
    setError("");
    setState({ count: state.count + (join ? 1 : -1), mine: join });
    startTransition(async () => {
      const res = await toggleTail(tipId, join);
      if (res.error) {
        setState(before);
        setError(res.error.includes("started") ? "Kampen er startet" : "Kunne ikke gemme");
      }
    });
  }

  return (
    <span className="relative z-10 inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={state.mine}
        aria-label={state.mine ? "Du spiller med – tryk for at fortryde" : "Jeg spiller med"}
        className={`inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ring-1 transition active:scale-95 ${
          state.mine ? "bg-accent text-white ring-accent" : "bg-surface text-ink-2 ring-line hover:bg-accent-soft hover:ring-accent/40"
        }`}
      >
        <span aria-hidden className="text-sm">
          🤝
        </span>
        <span>{state.mine ? "Du spiller med" : "Spil med"}</span>
        {state.count > 0 && <span className="font-mono">{state.count}</span>}
      </button>
      {error && <span className="text-[11px] text-loss">{error}</span>}
    </span>
  );
}
