"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Records that a thing (a quick list) is on screen, once per thing. It
 * can't be recorded when its page loads: tabs load their pages ahead of a tap.
 */
export function RememberOpened({ id, action }: { id: string; action: (id: string) => Promise<void> }) {
  // An effect event, so a fresh copy of the action after a save doesn't record it again.
  const record = useEffectEvent((openedId: string) => void action(openedId));
  useEffect(() => record(id), [id]);
  return null;
}
