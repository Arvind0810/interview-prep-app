import { Binary, Cpu } from "lucide-react";

// Track data stays import-free (the verifier loads it in plain Node), so icons are mapped here.
const TRACK_ICONS = { go: Cpu, dsa: Binary };

export const trackIcon = (track) => TRACK_ICONS[track.icon] ?? Cpu;
