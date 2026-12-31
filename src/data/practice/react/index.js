import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";
import level5 from "./level5.js";

const track = {
  id: "react",
  label: "React",
  tagline: "JSX → React 19 & SSR",
  description:
    "Master React by building components, state reducers, context providers, custom hooks, and React 19 server-rendered patterns. Every snippet compiles real JSX via TypeScript and runs with React 19 and react-dom/server in Node.",
  icon: "react",
  runtime: {
    lang: "react",
    file: "main.jsx",
    testFile: "main.test.js",
    exampleHint: "Copy it into `main.jsx`, compile with `npx tsc -p tsconfig.json`, then run `node dist/main.js`.",
    run: {
      output: "npx tsc -p tsconfig.json && node dist/main.js",
      test: "npx tsc -p tsconfig.json && node --test dist/main.test.js",
    },
    setup: "mkdir react-practice && cd react-practice\nnpm init -y && npm pkg set type=module\nnpm i react react-dom\nnpm i -D typescript\ncat > tsconfig.json <<'JSON'\n{\n  \"compilerOptions\": {\n    \"target\": \"ES2023\", \"module\": \"NodeNext\", \"moduleResolution\": \"NodeNext\",\n    \"allowJs\": true, \"jsx\": \"react-jsx\", \"outDir\": \"dist\", \"skipLibCheck\": true\n  },\n  \"include\": [\"*.jsx\", \"*.js\"]\n}\nJSON\n# paste a starter into main.jsx, then:\nnpx tsc -p tsconfig.json && node dist/main.js",
  },
  levels: [level1, level2, level3, level4, level5],
};

export default track;
