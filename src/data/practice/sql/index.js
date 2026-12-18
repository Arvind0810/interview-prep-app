import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";
import level5 from "./level5.js";
import level6 from "./level6.js";

const track = {
  id: "sql",
  label: "PostgreSQL & SQL",
  tagline: "Queries → Production Postgres",
  description:
    "Learn SQL by querying real data in PostgreSQL. Six levels take you from SELECT to window functions, indexes and query plans, transactions and locking, and production schema design. Every query runs against a local Postgres.",
  icon: "sql",
  runtime: {
    lang: "sql",
    file: "query.sql",
    setupFile: "setup.sql",
    checkFile: "check.sql",
    loadCommand: "psql -X -q practice -f setup.sql",
    exampleHint: "Load the lesson data first (above), then save this as `query.sql` and run `psql -X -q practice -f query.sql`, or paste it into a psql session.",
    run: { output: "psql -X -q practice -f query.sql", verify: "psql -X -q practice -f query.sql" },
    setup: "createdb practice\n# each lesson: load (or reset) its data\npsql -X -q practice -f setup.sql\n# then run your answer\npsql -X -q practice -f query.sql",
  },
  levels: [level1, level2, level3, level4, level5, level6],
};

export default track;
