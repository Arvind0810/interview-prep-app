import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";
import level5 from "./level5.js";
import level6 from "./level6.js";

const track = {
  id: "go",
  label: "Go",
  tagline: "Basics → Expert",
  description:
    "Learn Go by writing it. Six levels take you from your first program to concurrency, profiling and production-grade HTTP services. Run every challenge locally with the Go toolchain.",
  icon: "go",
  levels: [level1, level2, level3, level4, level5, level6],
};

export default track;
