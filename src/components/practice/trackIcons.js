import { Binary, Braces, Cpu, Database, FileCode2, Leaf, Zap } from "lucide-react";

// Track data stays import-free (the verifier loads it in plain Node), so icons are mapped here.
const TRACK_ICONS = { go: Cpu, dsa: Binary, sql: Database, redis: Zap, javascript: FileCode2, typescript: Braces, mongodb: Leaf };

export const trackIcon = (track) => TRACK_ICONS[track.icon] ?? Cpu;
