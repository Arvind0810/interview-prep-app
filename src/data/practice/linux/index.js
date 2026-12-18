import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";

const track = {
  id: "linux",
  label: "Linux & Bash",
  tagline: "Commands → Scripts that hold up",
  description:
    "Learn the Linux command line by running it. Four levels take you from files, permissions and pipes through grep, sed, awk and find, to Bash scripts that fail safely, and the process, environment and JSON tooling you use on servers every day. Every answer is checked in a real Debian container.",
  icon: "linux",
  runtime: {
    lang: "shell",
    file: "answer.sh",
    setupFile: "setup.sh",
    checkFile: "check.sh",
    loadCommand: "bash setup.sh",
    exampleHint: "Run the lesson's `setup.sh` first, then save these lines as `answer.sh` and run `bash answer.sh` inside the practice container.",
    run: { output: "bash answer.sh", verify: "bash answer.sh" },
    setup: "# A throwaway Debian container with the same tools the checks use (GNU awk, jq, curl, ss).\n# Save this as linux.Dockerfile:\nFROM debian:bookworm-slim\nRUN apt-get update \\\n && apt-get install -y --no-install-recommends gawk curl iproute2 dnsutils jq procps psmisc file less tree bc python3 ca-certificates \\\n && rm -rf /var/lib/apt/lists/*\nRUN useradd -m -s /bin/bash learner && mkdir /home/learner/work && chown learner:learner /home/learner/work\nUSER learner\nWORKDIR /home/learner/work\nENV LANG=C.UTF-8 LC_ALL=C.UTF-8 TZ=UTC\nCMD [\"bash\"]\n\n# then build it once and open a shell in your current folder:\ndocker build -t practice-linux:1 -f linux.Dockerfile .\ndocker run --rm -it -v \"$PWD\":/home/learner/work practice-linux:1\n\n# inside: load a lesson, run your answer\nbash setup.sh\nbash answer.sh",
  },
  levels: [level1, level2, level3, level4],
};

export default track;
