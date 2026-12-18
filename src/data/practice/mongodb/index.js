import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";
import level5 from "./level5.js";
import level6 from "./level6.js";

const track = {
  id: "mongodb",
  label: "MongoDB",
  tagline: "Documents → Production patterns",
  description:
    "Learn MongoDB by running real mongosh code. Six levels take you from inserting and querying documents to modeling, the aggregation framework, indexes and explain plans, atomic updates and transactions, and production patterns like keyset pagination and bulk writes. Every snippet is checked against a real MongoDB 7 replica set.",
  icon: "mongodb",
  runtime: {
    lang: "mongodb",
    file: "answer.js",
    setupFile: "setup.js",
    checkFile: "check.js",
    loadCommand: "mongosh --quiet practice --file setup.js",
    exampleHint: "Load the lesson data first (above), then save these lines as `answer.js` and run `mongosh --quiet practice --file answer.js`, or paste them into an interactive `mongosh practice` session.",
    run: { output: "mongosh --quiet practice --file answer.js", verify: "mongosh --quiet practice --file answer.js" },
    setup: "# MongoDB 7 in Docker (skip if you already have mongosh + a server).\n# --replSet makes it a one-node replica set, which transactions and change streams need.\ndocker run -d --name mongo-practice mongo:7.0 --replSet rs0\ndocker exec mongo-practice mongosh --quiet --eval 'rs.initiate()'\nalias msh='docker exec -i mongo-practice mongosh --quiet practice --file /dev/stdin'\n\n# load a lesson's data, then run your answer\n# (practice uses its own database called practice, so your other data is never touched)\nmsh < setup.js\nmsh < answer.js",
  },
  levels: [level1, level2, level3, level4, level5, level6],
};

export default track;
