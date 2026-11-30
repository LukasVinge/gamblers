"use client";

import { useRef } from "react";
import { setMemberRole } from "@/app/actions";

/** Admin-only: make a member admin, after a confirmation (it can't be taken back by you – only they can step down). */
export function MakeAdminButton({ groupId, userId, username }: { groupId: string; userId: string; username: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="rounded-md px-2 py-1 text-xs text-muted hover:bg-accent-soft hover:text-accent-ink"
      >
        Gør til admin
      </button>
      <dialog
        ref={ref}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-ink/40"
      >
        <form action={setMemberRole} className="space-y-4 p-5">
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="username" value={username} />
          <input type="hidden" name="role" value="admin" />
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">Gør @{username} til admin?</h2>
            <p className="text-sm text-muted">@{username} kan så:</p>
            <ul className="list-disc space-y-0.5 pl-5 text-sm text-ink-2">
              <li>se og dele invitationslinket</li>
              <li>afgøre alles spilforslag</li>
              <li>fjerne medlemmer (dog aldrig en admin)</li>
              <li>slette kommentarer og gøre andre til admin</li>
            </ul>
            <p className="text-sm text-muted">Du kan ikke tage det tilbage igen – kun @{username} selv kan træde tilbage som admin.</p>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()} className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-ink">
              Annullér
            </button>
            <button className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-hover">Ja, gør til admin</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
