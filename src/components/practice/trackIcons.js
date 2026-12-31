import { Atom, Binary, Braces, Container, Cpu, Database, FileCode2, Layers, Leaf, SquareTerminal, Waypoints, Zap } from "lucide-react";

// Track data stays import-free (the verifier loads it in plain Node), so icons are mapped here.
const TRACK_ICONS = { go: Cpu, dsa: Binary, sql: Database, redis: Zap, javascript: FileCode2, typescript: Braces, react: Atom, nextjs: Layers, mongodb: Leaf, linux: SquareTerminal, docker: Container, kafka: Waypoints };

export const trackIcon = (track) => TRACK_ICONS[track.icon] ?? Cpu;
