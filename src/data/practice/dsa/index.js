import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";
import level5 from "./level5.js";
import level6 from "./level6.js";

const track = {
  id: "dsa",
  label: "DSA in Go",
  tagline: "Patterns → Interview-ready",
  description:
    "Data structures and algorithms as a sequence of patterns, solved in Go. Each lesson teaches one pattern, walks through a worked example, then builds up from a warm-up to a real interview problem.",
  icon: "dsa",
  levels: [level1, level2, level3, level4, level5, level6],
};

export default track;
