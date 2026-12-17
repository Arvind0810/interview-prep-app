"use client";
import { useMemo } from "react";
import { KEYS, readJSON, useStoredValue, writeAndBroadcast } from "@/lib/storage";

// Solved challenges are stored as a list of "track/lesson/challenge" keys (synced to the cloud
// like every other iprep_ key). Reads the latest stored list on each toggle so two tabs never
// overwrite each other's ticks.
export function usePracticeProgress() {
  const list = useStoredValue(KEYS.practiceSolved, []);
  const last = useStoredValue(KEYS.practiceLast, null);
  const solved = useMemo(() => new Set(Array.isArray(list) ? list : []), [list]);

  const setSolved = (key, isSolved) => {
    const current = readJSON(KEYS.practiceSolved, []);
    const without = current.filter((k) => k !== key);
    writeAndBroadcast(KEYS.practiceSolved, isSolved ? [...without, key] : without);
  };

  return { solved, last, setSolved };
}
