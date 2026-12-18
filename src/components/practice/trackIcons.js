import { Binary, Cpu, Database, FileCode2, Zap } from "lucide-react";

// Track data stays import-free (the verifier loads it in plain Node), so icons are mapped here.
const TRACK_ICONS = { go: Cpu, dsa: Binary, sql: Database, redis: Zap, javascript: FileCode2 };

export const trackIcon = (track) => TRACK_ICONS[track.icon] ?? Cpu;
