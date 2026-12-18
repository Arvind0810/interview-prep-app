import level1 from "./level1.js";
import level2 from "./level2.js";
import level3 from "./level3.js";
import level4 from "./level4.js";
import level5 from "./level5.js";
import level6 from "./level6.js";

const track = {
  id: "typescript",
  label: "TypeScript",
  tagline: "Types → Type-level expert",
  description:
    "Learn TypeScript by making the compiler say yes. Six levels take you from annotations and unions to generics, mapped and conditional types, typed backend patterns and type-level programming. Challenges are checked by the real TypeScript compiler, and by running the code.",
  icon: "typescript",
  runtime: {
    lang: "typescript",
    file: "main.ts",
    testFile: "main.test.ts",
    exampleHint: "Copy it into `main.ts`, check it with `npx tsc --noEmit`, then run it with `node main.ts`. Change it and watch what the compiler says.",
    run: {
      output: "npx tsc --noEmit && node main.ts",
      test: "npx tsc --noEmit && node --test",
      types: "npx tsc --noEmit",
    },
    setup: "mkdir ts-practice && cd ts-practice\nnode --version   # 22.18 or newer runs .ts files directly\nnpm init -y && npm pkg set type=module\nnpm i -D typescript @types/node\ncat > tsconfig.json <<'JSON'\n{\n  \"compilerOptions\": {\n    \"target\": \"ES2023\", \"module\": \"NodeNext\", \"moduleResolution\": \"NodeNext\",\n    \"strict\": true, \"noEmit\": true, \"skipLibCheck\": true,\n    \"allowImportingTsExtensions\": true, \"types\": [\"node\"]\n  },\n  \"include\": [\"*.ts\"]\n}\nJSON\n# paste a starter into main.ts, then:\nnpx tsc --noEmit && node main.ts",
  },
  levels: [level1, level2, level3, level4, level5, level6],
};

export default track;
