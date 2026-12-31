import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";
import level5 from "./level5.js";

const track = {
  id: "nextjs",
  label: "Next.js",
  tagline: "App Router → Proxy & Caching",
  description:
    "Practise Next.js 16 App Router architecture, async params, Route Handlers with NextRequest and NextResponse, Proxy (formerly Middleware) rewrites, A/B bucketing, rate limiting, caching, and SEO metadata. Every snippet compiles with TypeScript and runs against real Next.js and React 19 modules.",
  icon: "nextjs",
  runtime: {
    lang: "nextjs",
    file: "main.jsx",
    testFile: "main.test.js",
    exampleHint: "Copy it into `main.jsx`, compile with `npx tsc -p tsconfig.json`, then run `node dist/main.js`.",
    run: {
      output: "npx tsc -p tsconfig.json && node dist/main.js",
      test: "npx tsc -p tsconfig.json && node --test dist/main.test.js",
    },
    setup: "mkdir nextjs-practice && cd nextjs-practice\nnpm init -y && npm pkg set type=module\nnpm i next react react-dom\nnpm i -D typescript\ncat > tsconfig.json <<'JSON'\n{\n  \"compilerOptions\": {\n    \"target\": \"ES2023\", \"module\": \"NodeNext\", \"moduleResolution\": \"NodeNext\",\n    \"allowJs\": true, \"jsx\": \"react-jsx\", \"outDir\": \"dist\", \"skipLibCheck\": true\n  },\n  \"include\": [\"*.jsx\", \"*.js\"]\n}\nJSON\n# paste a starter into main.jsx, then:\nnpx tsc -p tsconfig.json && node dist/main.js",
  },
  levels: [level1, level2, level3, level4, level5],
};

export default track;
