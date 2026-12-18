import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";

const track = {
  id: "docker",
  label: "Docker",
  tagline: "Dockerfile → Production images",
  description:
    "Learn Docker by writing Dockerfiles that really build. Three levels take you from FROM, RUN and CMD through layer caching, multi-stage builds and small images, to non-root, healthy, well-configured images ready for production. Every answer is built and run, or inspected, by a real Docker engine.",
  icon: "docker",
  runtime: {
    lang: "docker",
    file: "Dockerfile",
    loadCommand: "docker build -t practice .",
    exampleHint: "Save this as `Dockerfile` next to the lesson's files, then run `docker build -t practice .` and `docker run --rm practice`.",
    run: { output: "docker build -t practice . && docker run --rm practice", verify: "docker build -t practice . && docker image inspect practice" },
    setup: "# Docker Desktop (macOS, Windows) or Docker Engine (Linux).\n# Work in an empty folder per lesson: the lesson's files plus your Dockerfile.\ndocker build -t practice .\ndocker run --rm practice\n\n# checks read the image metadata; jq makes it readable\ndocker image inspect practice | jq '.[0].Config'\n\n# clean up when you are done\ndocker rmi practice",
  },
  levels: [level1, level2, level3],
};

export default track;
