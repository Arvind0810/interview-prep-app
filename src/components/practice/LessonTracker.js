"use client";
import { useEffect } from "react";
import { KEYS, writeJSON } from "@/lib/storage";

// Remembers the last lesson opened, for the "Continue" card on /practice.
export default function LessonTracker({ trackId, lessonId }) {
  useEffect(() => {
    writeJSON(KEYS.practiceLast, { track: trackId, lesson: lessonId, at: Date.now() });
  }, [trackId, lessonId]);
  return null;
}
