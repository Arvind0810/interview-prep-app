import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";
import level5 from "./level5.js";
import level6 from "./level6.js";

const track = {
  id: "redis",
  label: "Redis",
  tagline: "Commands → Production patterns",
  description:
    "Learn Redis by running real commands. Six levels take you from strings and hashes to sorted sets, caching strategies, atomic Lua scripts, rate limiters, queues, streams, locks and production operations. Every command is checked against a real Redis 7 server.",
  icon: "redis",
  runtime: {
    lang: "redis",
    file: "answer.redis",
    setupFile: "setup.redis",
    checkFile: "check.redis",
    loadCommand: "redis-cli --no-raw -n 15 < setup.redis",
    exampleHint: "Load the lesson data first (above), then save these commands as `answer.redis` and run `redis-cli --no-raw -n 15 < answer.redis`, or paste them into an interactive `redis-cli -n 15` session.",
    run: { output: "redis-cli --no-raw -n 15 < answer.redis", verify: "redis-cli --no-raw -n 15 < answer.redis" },
    setup: "# Redis 7 in Docker (skip if you already have redis-cli + a server):\ndocker run -d --name redis-practice -p 6379:6379 redis:7-alpine\nalias rcli='docker exec -i redis-practice redis-cli --no-raw -n 15'\n\n# load a lesson's data, then run your answer\n# (practice uses database 15, so your other data is never touched)\nrcli < setup.redis\nrcli < answer.redis",
  },
  levels: [level1, level2, level3, level4, level5, level6],
};

export default track;
