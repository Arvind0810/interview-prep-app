import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";
import level5 from "./level5.js";
import level6 from "./level6.js";

const track = {
  id: "javascript",
  label: "JavaScript",
  tagline: "Fundamentals → Expert",
  description:
    "Learn JavaScript and Node.js by writing it. Six levels take you from values and scope to closures, prototypes, the event loop, streams and building Promise from scratch. Everything runs with plain Node, with no installs and no config.",
  icon: "javascript",
  runtime: {
    lang: "javascript",
    file: "main.js",
    testFile: "main.test.js",
    exampleHint: "Copy it into `main.js` and run `node main.js`. Change it and watch what happens.",
    run: { output: "node main.js", test: "node --test" },
    setup: "mkdir js-practice && cd js-practice\nnode --version   # 22 or newer\necho '{ \"type\": \"module\" }' > package.json\n# paste a starter into main.js, then:\nnode main.js\n# challenges with tests also have main.test.js:\nnode --test",
  },
  levels: [level1, level2, level3, level4, level5, level6],
};

export default track;
