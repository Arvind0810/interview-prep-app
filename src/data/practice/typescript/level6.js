// TypeScript · Level 6 — Expert. Schema: see src/data/practice/index.js.
// Type-level programming checked by `tsc --noEmit` (strict); the capstones also run with `node --test` / `node main.ts`.
const level = {
  id: "ts-expert",
  title: "Expert",
  summary: "Type-level programming: recursive types, tuple manipulation, type arithmetic, union and intersection tricks, and two capstones, a typed query builder and a typed state machine.",
  lessons: [
    {
      id: "recursive-types",
      title: "Recursive types",
      summary: "Types that refer to themselves: Json, DeepPartial, DeepReadonly, dotted Paths and Get, and the depth limits of the compiler.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "A type alias can refer to itself. That one ability is what lets TypeScript describe trees, JSON, nested configuration and, combined with conditional and mapped types, whole families of transformations such as \"make every nested property optional\". Recursion at the type level works like recursion in code: a **base case** that stops, and a **recursive case** that peels off one layer.",
        },
        {
          type: "code",
          label: "self-referencing aliases",
          code: `type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

type TreeNode<T> = { value: T; children: TreeNode<T>[] };

const tree: TreeNode<number> = {
  value: 1,
  children: [{ value: 2, children: [] }, { value: 3, children: [{ value: 4, children: [] }] }],
};`,
        },
        {
          type: "h",
          text: "Recursive mapped types",
        },
        {
          type: "p",
          text: "A mapped type transforms the properties of one object type. Make the property type refer to the alias itself and the transformation reaches every depth. `DeepReadonly` and `DeepPartial` are the classic pair, and they are the type-level version of a recursive function over a tree.",
        },
        {
          type: "code",
          label: "DeepReadonly and DeepPartial",
          code: `type DeepReadonly<T> =
  T extends (...args: never[]) => unknown ? T                       // keep functions as they are
  : T extends readonly unknown[] ? { readonly [K in keyof T]: DeepReadonly<T[K]> }  // arrays and tuples
  : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T;                                                              // primitives stop the recursion

type DeepPartial<T> =
  T extends (...args: never[]) => unknown ? T
  : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> }
  : T;`,
        },
        {
          type: "warn",
          text: "`T extends object` is also true for functions and arrays. Without the function branch, `DeepReadonly` would try to map over a function's (empty) keys and turn it into `{}`. Always decide on purpose what happens to functions, arrays, tuples, `Date` and `Map`, because a naive recursive type rewrites all of them.",
        },
        {
          type: "h",
          text: "Dotted paths: Paths and Get",
        },
        {
          type: "p",
          text: "Template literal types let a recursive type build strings. `Paths<T>` produces every dotted key path of an object, `Get<T, P>` follows one path and returns the type found there. Together they type helpers such as lodash's `get(obj, \"a.b.c\")` so that a typo is a compile error and the result is not `any`.",
        },
        {
          type: "code",
          label: "Paths and Get",
          code: `type Paths<T> = T extends object
  ? { [K in keyof T & string]: T[K] extends object ? K | \`\${K}.\${Paths<T[K]>}\` : K }[keyof T & string]
  : never;

type Get<T, P extends string> =
  P extends \`\${infer Head}.\${infer Rest}\`
    ? Head extends keyof T ? Get<T[Head], Rest> : never
    : P extends keyof T ? T[P] : never;

type User = { id: number; address: { city: string; geo: { lat: number } } };
type A = Paths<User>;               // "id" | "address" | "address.city" | "address.geo" | "address.geo.lat"
type B = Get<User, "address.geo">;  // { lat: number }`,
        },
        {
          type: "tip",
          text: "Both types use the same trick: **peel one segment, recurse on the rest**. In `Get`, the pattern `${infer Head}.${infer Rest}` splits at the first dot, and when no dot is left the last branch looks the key up. Think of it as pattern matching on a linked list of path segments.",
        },
        {
          type: "h",
          text: "How deep can it go?",
        },
        {
          type: "p",
          text: "The compiler protects itself. Instantiating a type more than about **50 levels deep** gives `TS2589: Type instantiation is excessively deep and possibly infinite`. Since TypeScript 4.5 a conditional type whose recursive call is in **tail position** is evaluated as a loop, which raises the limit to about **1000** iterations. The practical rule: recurse over the structure of your data (shallow, bounded) freely, and use an accumulator parameter when you recurse over a number or a long string.",
        },
        {
          type: "code",
          label: "non-tail vs tail recursion",
          code: `// Not tail-recursive: the recursive call is wrapped in a template literal, so every level
// must wait for the one below it. Depth is limited to roughly 50 levels.
type Reverse<S extends string> =
  S extends \`\${infer First}\${infer Rest}\` ? \`\${Reverse<Rest>}\${First}\` : "";

// Tail-recursive: the recursive call is the whole result of the branch and the partial
// answer travels in an accumulator. The compiler loops instead of nesting (limit ~1000).
type ReverseTail<S extends string, Acc extends string = ""> =
  S extends \`\${infer First}\${infer Rest}\` ? ReverseTail<Rest, \`\${First}\${Acc}\`> : Acc;

type Backwards = ReverseTail<"stressed">; // "desserts"`,
        },
        {
          type: "warn",
          text: "A recursive type is tail-recursive only if the recursive call is the entire result of a branch: `Loop<...>`, not `[X, ...Loop<...>]` or a template literal wrapped around it. Wrapping the call in anything makes the compiler nest instead of loop. The usual fix is an accumulator argument that carries the partial result, as `Repeat` does with `Out`.",
        },
        {
          type: "h",
          text: "Using the types at runtime",
        },
        {
          type: "p",
          text: "Types are erased, so they only matter where a function signature carries them. A typed `get(obj, path)` has an honest runtime body that walks the keys with `as` casts, and a signature `get<T, P extends Paths<T>>(obj: T, path: P): Get<T, P>` that makes every call site checked. The cast inside is the single place you trust yourself; everything outside is proven.",
        },
        {
          type: "code",
          label: "a typed get",
          code: `function get<T, P extends Paths<T>>(obj: T, path: P): Get<T, P> {
  let current: unknown = obj;
  for (const key of path.split(".")) {
    current = (current as Record<string, unknown> | undefined)?.[key];
  }
  return current as Get<T, P>;   // the one cast: the signature carries the guarantee
}`,
        },
        {
          type: "list",
          items: [
            "`Json` is a recursive alias with no mapped or conditional type: recursion through arrays and index signatures is always allowed.",
            "Keep type-level recursion over **data shapes** (a config is 3 to 5 levels deep), not over huge unions: `Paths` of a big type is the usual cause of slow editors.",
            "`Paths` on a type with `Date`, `Map` or class instances explores their methods. Stop at them explicitly, like the array check in the last challenge.",
          ],
        },
      ],
      example: {
        title: "DeepReadonly and a recursive Json value",
        code: `type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

type Config = { db: { host: string; ports: number[] }; debug: boolean };

const config: DeepReadonly<Config> = {
  db: { host: "localhost", ports: [5432, 5433] },
  debug: false,
};

// @ts-expect-error nested properties are readonly too
config.db.host = "example.com";
// @ts-expect-error arrays become readonly arrays, so push is gone
config.db.ports.push(5434);

function depth(value: Json): number {
  if (Array.isArray(value)) return 1 + Math.max(0, ...value.map(depth));
  if (value !== null && typeof value === "object") return 1 + Math.max(0, ...Object.values(value).map(depth));
  return 0;
}

const doc: Json = { a: [1, { b: null }], c: "x" };
console.log(depth(doc), config.db.host, config.db.ports.length);`,
        output: `3 example.com 3`,
        notes: [
          "`DeepReadonly<Config>` turns the nested array into a `readonly number[]`, so `push` disappears from its type. The two `@ts-expect-error` lines prove it. The mistakes still execute (the object is not frozen at runtime), which is why `ports.length` prints `3`: types guard the code, they do not protect the data.",
          "`depth` is an ordinary recursive function over `Json`. The recursive alias is what lets `Array.isArray` and `typeof value === \"object\"` narrow the value to something the function can recurse into.",
        ],
      },
      challenges: [
        {
          id: "json-type",
          title: "Define a recursive Json type",
          task: "`Json` only allows primitives, so nested documents are rejected. Make it recursive so it accepts arrays and objects of Json values, but still rejects `undefined`, functions and `Date`. Edit only the type; the checks below the marker verify it.",
          check: "types",
          starterErrors: ["TS2322"],
          starter: `// A Json value is a string, number, boolean or null, an array of Json values,
// or an object whose values are all Json values.
type Json = string | number | boolean | null; // TODO: make it recursive

// ---- checks: do not edit ----
const text: Json = "hi";
const nested: Json = { user: { name: "Asha", tags: ["a", "b"], score: 9.5, active: true, spouse: null } };
const list: Json = [1, "two", [3, [4]], { five: 5 }];

// @ts-expect-error undefined is not JSON
const missing: Json = { a: undefined };
// @ts-expect-error functions are not JSON
const callback: Json = { run: () => 1 };
// @ts-expect-error a Date is an object with methods, not a Json value
const when: Json = { at: new Date() };`,
          hints: [
            "Add two members to the union: an array of Json and an object whose values are Json.",
            "`Json[]` for arrays, `{ [key: string]: Json }` for objects. The alias may mention itself.",
          ],
          solution: `// A Json value is a string, number, boolean or null, an array of Json values,
// or an object whose values are all Json values.
type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

// ---- checks: do not edit ----
const text: Json = "hi";
const nested: Json = { user: { name: "Asha", tags: ["a", "b"], score: 9.5, active: true, spouse: null } };
const list: Json = [1, "two", [3, [4]], { five: 5 }];

// @ts-expect-error undefined is not JSON
const missing: Json = { a: undefined };
// @ts-expect-error functions are not JSON
const callback: Json = { run: () => 1 };
// @ts-expect-error a Date is an object with methods, not a Json value
const when: Json = { at: new Date() };`,
          explain: "A type alias can reference itself as long as the reference sits inside an object type, an array or a tuple, which defers the resolution. `undefined`, functions and `Date` are not in the union and a `Date` has no string index signature, so they stay rejected: exactly the set of values that survive `JSON.stringify` intact.",
        },
        {
          id: "deep-partial-readonly",
          title: "DeepPartial and DeepReadonly",
          task: "Implement both utility types. Objects are transformed at every depth, arrays keep their element type transformed (a deep-readonly array is a `readonly` array), and **functions are left alone**. The `Equal` checks below the marker pin the exact result.",
          check: "types",
          starterErrors: ["TS2344", "TS2578"],
          starter: `type Settings = {
  theme: string;
  editor: { fontSize: number; keys: string[] };
  onSave: () => void;
};

type DeepPartial<T> = T;  // TODO
type DeepReadonly<T> = T; // TODO

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type P1 = Expect<Equal<DeepPartial<{ a: { b: number } }>, { a?: { b?: number } }>>;
type P2 = Expect<Equal<DeepPartial<{ tags: { id: number }[] }>, { tags?: { id?: number }[] }>>;
type P3 = Expect<Equal<DeepPartial<Settings>["onSave"], (() => void) | undefined>>;

type R1 = Expect<Equal<DeepReadonly<{ a: { b: number[] } }>, { readonly a: { readonly b: readonly number[] } }>>;
type R2 = Expect<Equal<DeepReadonly<Settings>["onSave"], () => void>>;

const settings: DeepReadonly<Settings> = { theme: "dark", editor: { fontSize: 14, keys: ["a"] }, onSave() {} };
// @ts-expect-error nested properties are readonly
settings.editor.fontSize = 16;
// @ts-expect-error arrays are readonly too
settings.editor.keys.push("b");`,
          hints: [
            "Three branches before the object case: functions (return `T`), arrays (`T extends (infer Item)[]`), then `T extends object`. Anything else is a primitive: return `T`.",
            "For the object case use a homomorphic mapped type: `{ [K in keyof T]?: DeepPartial<T[K]> }` and `{ readonly [K in keyof T]: DeepReadonly<T[K]> }`.",
            "For arrays, map the element: `DeepPartial<Item>[]` and `readonly DeepReadonly<Item>[]`.",
          ],
          solution: `type Settings = {
  theme: string;
  editor: { fontSize: number; keys: string[] };
  onSave: () => void;
};

type DeepPartial<T> =
  T extends (...args: never[]) => unknown ? T
  : T extends (infer Item)[] ? DeepPartial<Item>[]
  : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> }
  : T;

type DeepReadonly<T> =
  T extends (...args: never[]) => unknown ? T
  : T extends (infer Item)[] ? readonly DeepReadonly<Item>[]
  : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type P1 = Expect<Equal<DeepPartial<{ a: { b: number } }>, { a?: { b?: number } }>>;
type P2 = Expect<Equal<DeepPartial<{ tags: { id: number }[] }>, { tags?: { id?: number }[] }>>;
type P3 = Expect<Equal<DeepPartial<Settings>["onSave"], (() => void) | undefined>>;

type R1 = Expect<Equal<DeepReadonly<{ a: { b: number[] } }>, { readonly a: { readonly b: readonly number[] } }>>;
type R2 = Expect<Equal<DeepReadonly<Settings>["onSave"], () => void>>;

const settings: DeepReadonly<Settings> = { theme: "dark", editor: { fontSize: 14, keys: ["a"] }, onSave() {} };
// @ts-expect-error nested properties are readonly
settings.editor.fontSize = 16;
// @ts-expect-error arrays are readonly too
settings.editor.keys.push("b");`,
          explain: "The function branch comes first because functions are `object`s too. The array branch matters because a homomorphic mapped type over an array with `?` would produce `(X | undefined)[]`, which is almost never what you want, so arrays are rebuilt from their element type. Everything the conditional does not match is a primitive and ends the recursion: that is the base case.",
        },
        {
          id: "paths-and-get",
          title: "Paths and Get",
          task: "Implement `Paths<T>` (a union of every dotted key path of an object type) and `Get<T, P>` (the type at a path, or `never` when the path does not exist).",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type User = {
  id: number;
  name: string;
  address: { city: string; geo: { lat: number; lng: number } };
};

// Every dotted path to a property: "id" | "address" | "address.city" | ...
type Paths<T> = never; // TODO

// The type of the value found at a dotted path, or never if the path does not exist.
type Get<T, P extends string> = never; // TODO

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type T1 = Expect<Equal<Paths<{ a: 1 }>, "a">>;
type T2 = Expect<Equal<Paths<User>, "id" | "name" | "address" | "address.city" | "address.geo" | "address.geo.lat" | "address.geo.lng">>;
type T3 = Expect<Equal<Get<User, "name">, string>>;
type T4 = Expect<Equal<Get<User, "address.geo.lat">, number>>;
type T5 = Expect<Equal<Get<User, "address.geo">, { lat: number; lng: number }>>;
type T6 = Expect<Equal<Get<User, "address.zip">, never>>;
type T7 = Expect<Equal<Get<User, "nope.deeper">, never>>;`,
          hints: [
            "For `Paths`, map each key `K` to either `K` alone (a leaf) or `K` plus the template literal of `K`, a dot and `Paths<T[K]>`, then index the mapped type with `[keyof T & string]` to get one union.",
            "A property is a branch when `T[K] extends object`.",
            "For `Get`, split on the first dot with the pattern `${infer Head}.${infer Rest}`. Check `Head extends keyof T`, then recurse into `T[Head]` with `Rest`.",
          ],
          solution: `type User = {
  id: number;
  name: string;
  address: { city: string; geo: { lat: number; lng: number } };
};

// Every dotted path to a property: "id" | "address" | "address.city" | ...
type Paths<T> = T extends object
  ? { [K in keyof T & string]: T[K] extends object ? K | \`\${K}.\${Paths<T[K]>}\` : K }[keyof T & string]
  : never;

// The type of the value found at a dotted path, or never if the path does not exist.
type Get<T, P extends string> =
  P extends \`\${infer Head}.\${infer Rest}\`
    ? Head extends keyof T ? Get<T[Head], Rest> : never
    : P extends keyof T ? T[P] : never;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type T1 = Expect<Equal<Paths<{ a: 1 }>, "a">>;
type T2 = Expect<Equal<Paths<User>, "id" | "name" | "address" | "address.city" | "address.geo" | "address.geo.lat" | "address.geo.lng">>;
type T3 = Expect<Equal<Get<User, "name">, string>>;
type T4 = Expect<Equal<Get<User, "address.geo.lat">, number>>;
type T5 = Expect<Equal<Get<User, "address.geo">, { lat: number; lng: number }>>;
type T6 = Expect<Equal<Get<User, "address.zip">, never>>;
type T7 = Expect<Equal<Get<User, "nope.deeper">, never>>;`,
          explain: "`Paths` uses the \"mapped type, then index it\" idiom to turn an object of per-key unions into one flat union. `Get` consumes the path one segment at a time: with no dot left it is a plain key lookup, and any key that is not in `keyof T` falls through to `never`, which is how a wrong path becomes a type-level miss instead of an error deep inside the recursion.",
        },
        {
          id: "typed-get",
          title: "A type-safe get() at runtime",
          task: "`Paths` and `Get` are provided. Give `get` and `getOr` generic signatures so that only existing paths are accepted, the return type is exactly the type at that path, and the fallback of `getOr` must match that type. The runtime body of `get` already works; keep it, adding one cast to satisfy the return type.",
          check: "test",
          starterErrors: ["TS2344", "TS2578"],
          starter: `export type Paths<T> = T extends object
  ? { [K in keyof T & string]: T[K] extends readonly unknown[] ? K : T[K] extends object ? K | \`\${K}.\${Paths<T[K]>}\` : K }[keyof T & string]
  : never;

export type Get<T, P extends string> =
  P extends \`\${infer Head}.\${infer Rest}\`
    ? Head extends keyof T ? Get<T[Head], Rest> : never
    : P extends keyof T ? T[P] : never;

// TODO: only accept paths that exist, and return the exact type found there.
export function get(obj: unknown, path: string): unknown {
  let current: unknown = obj;
  for (const key of path.split(".")) {
    current = (current as Record<string, unknown> | undefined)?.[key];
  }
  return current;
}

// TODO: the fallback must have the type of the value at that path.
export function getOr(obj: unknown, path: string, fallback: unknown): unknown {
  return get(obj, path) ?? fallback;
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { get, getOr } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type Account = {
  id: number;
  owner: { name: string; address: { city: string } };
  nickname?: string;
  tags: string[];
  active: boolean;
};

const account: Account = { id: 7, owner: { name: "Asha", address: { city: "Pune" } }, tags: ["vip"], active: true };

test("reads nested values", () => {
  assert.equal(get(account, "id"), 7);
  assert.equal(get(account, "owner.name"), "Asha");
  assert.deepEqual(get(account, "tags"), ["vip"]);
});

test("an absent optional property gives undefined instead of throwing", () => {
  assert.equal(get(account, "nickname"), undefined);
  assert.equal(get(account, "owner.address.city"), "Pune");
});

test("the return type is the exact type at the path", () => {
  const id = get(account, "id");
  const name = get(account, "owner.name");
  const tags = get(account, "tags");
  const nickname = get(account, "nickname");
  type Checks = [
    Expect<Equal<typeof id, number>>,
    Expect<Equal<typeof name, string>>,
    Expect<Equal<typeof tags, string[]>>,
    Expect<Equal<typeof nickname, string | undefined>>,
  ];
  const checked: Checks | undefined = undefined;
  assert.equal(checked, undefined);
});

test("unknown paths are compile errors", () => {
  // @ts-expect-error there is no owner.email
  get(account, "owner.email");
  // @ts-expect-error typo in the first segment
  get(account, "ownr.name");
});

test("getOr falls back, and the fallback is type-checked", () => {
  assert.equal(getOr(account, "nickname", "anonymous"), "anonymous");
  assert.equal(getOr(account, "owner.name", "anonymous"), "Asha");
  // @ts-expect-error the value at "id" is a number, not a string
  getOr(account, "id", "none");
});`,
          hints: [
            "Signature: `get<T, P extends Paths<T>>(obj: T, path: P): Get<T, P>`.",
            "The body walks `unknown` and returns `current as Get<T, P>`: a cast is fine, because the signature is the contract.",
            "`getOr` needs the same two type parameters, and the `fallback` parameter is typed `Get<T, P>`.",
          ],
          solution: `export type Paths<T> = T extends object
  ? { [K in keyof T & string]: T[K] extends readonly unknown[] ? K : T[K] extends object ? K | \`\${K}.\${Paths<T[K]>}\` : K }[keyof T & string]
  : never;

export type Get<T, P extends string> =
  P extends \`\${infer Head}.\${infer Rest}\`
    ? Head extends keyof T ? Get<T[Head], Rest> : never
    : P extends keyof T ? T[P] : never;

export function get<T, P extends Paths<T>>(obj: T, path: P): Get<T, P> {
  let current: unknown = obj;
  for (const key of path.split(".")) {
    current = (current as Record<string, unknown> | undefined)?.[key];
  }
  return current as Get<T, P>;
}

export function getOr<T, P extends Paths<T>>(obj: T, path: P, fallback: Get<T, P>): Get<T, P> {
  return get(obj, path) ?? fallback;
}`,
          explain: "`P extends Paths<T>` makes the second argument a literal-typed parameter checked against the union of valid paths, and `Get<T, P>` is computed from the exact literal the caller wrote. The implementation cannot prove its own return type (it walks `unknown`), so one `as` is unavoidable; keeping it inside a tiny function with a precise public signature is the standard way to build a type-safe helper.",
        },
      ],
      interview: [
        {
          q: "How would you type a function like lodash `get(obj, \"a.b.c\")`?",
          a: "With two recursive types: `Paths<T>`, a union of every dotted path built from template literal types and a mapped type, constrains the path argument, and `Get<T, P>` follows the path segment by segment with `infer` to produce the return type. The signature is `get<T, P extends Paths<T>>(obj: T, path: P): Get<T, P>`. The body needs one cast, because the compiler cannot prove it. The risks are compile time on large types and objects with arrays or class instances, which need explicit stop conditions.",
        },
        {
          q: "What is the instantiation depth limit and how do you work around it?",
          a: "A type instantiated more than about 50 levels deep fails with `TS2589`. Conditional types whose recursive call is in tail position are optimised into a loop (TypeScript 4.5+), raising the limit to about 1000 iterations. Rewrite the type with an accumulator so that the recursive call is the entire branch result, keep inputs small, or stop the recursion earlier, for example at a depth counter.",
        },
        {
          q: "Why does a naive DeepReadonly break functions and arrays?",
          a: "`T extends object` is true for functions, arrays, tuples, `Date`, `Map` and class instances, and a homomorphic mapped type over them rewrites their members. A function would turn into an object type with no call signature. A robust version checks functions first and returns them unchanged, and handles arrays and tuples explicitly. It decides case by case what to do with built-in object types.",
        },
      ],
    },
    {
      id: "tuple-manipulation",
      title: "Tuple manipulation",
      summary: "Head, Tail, Reverse, Zip and Flatten on tuple types, variadic spreads, mapped tuples, and typing tuple, zip and partial at runtime.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "A **tuple** is an array type with a fixed length and a type per position. At the type level a tuple is also the compiler's list data structure: you can take it apart with `infer`, rebuild it with spreads and transform every element with a mapped type. Almost every advanced type (function parameters, type-level numbers, router paths) is tuple manipulation underneath.",
        },
        {
          type: "code",
          label: "tuple basics",
          code: `type Point = [number, number];                          // fixed length, positional types
type Range = [start: number, end: number];              // labelled: names show up in editor hints
type Entry = [key: string, value?: number];             // optional element
type Row = [id: number, ...tags: string[]];             // rest element: one number then any strings

type Len = Point["length"];      // 2 (a literal type, not number)
type Item = Row[number];         // string | number  (union of every element type)
const origin: Point = [0, 0];`,
        },
        {
          type: "h",
          text: "Taking tuples apart with infer",
        },
        {
          type: "p",
          text: "A conditional type can match a tuple against a **pattern** and capture pieces with `infer`. `[infer H, ...infer R]` splits off the first element, `[...infer R, infer L]` the last. This is destructuring, done by the type checker.",
        },
        {
          type: "code",
          label: "Head, Tail, Last",
          code: `type Head<T extends unknown[]> = T extends [infer H, ...unknown[]] ? H : never;
type Tail<T extends unknown[]> = T extends [unknown, ...infer R] ? R : [];
type Last<T extends unknown[]> = T extends [...unknown[], infer L] ? L : never;

type A = Head<[1, 2, 3]>;  // 1
type B = Tail<[1, 2, 3]>;  // [2, 3]
type C = Last<[1, 2, 3]>;  // 3`,
        },
        {
          type: "h",
          text: "Building tuples with variadic spreads",
        },
        {
          type: "p",
          text: "Since TypeScript 4.0 a tuple type can spread another tuple type with `...T`, as long as `T` is itself a tuple (or a generic constrained to an array). That gives `Push`, `Unshift` and `Concat` for free, and it types functions that combine argument lists without overloads.",
        },
        {
          type: "code",
          label: "variadic tuple types",
          code: `type Push<T extends unknown[], V> = [...T, V];
type Unshift<T extends unknown[], V> = [V, ...T];
type Concat<A extends unknown[], B extends unknown[]> = [...A, ...B];

type D = Push<[1, 2], 3>;           // [1, 2, 3]
type E = Concat<[1], [2, 3]>;       // [1, 2, 3]

function concat<A extends unknown[], B extends unknown[]>(a: [...A], b: [...B]): [...A, ...B] {
  return [...a, ...b];
}`,
        },
        {
          type: "h",
          text: "Recursion over a tuple",
        },
        {
          type: "p",
          text: "Peel the head, recurse on the tail, rebuild. This is the same shape as a recursive function over a linked list, and it works for any element-by-element transform. Recursion here is bounded by the tuple length, so keep tuples short (tens of elements, not thousands).",
        },
        {
          type: "code",
          label: "Reverse and Zip",
          code: `type Reverse<T extends unknown[]> = T extends [infer H, ...infer R] ? [...Reverse<R>, H] : [];

type Zip<A extends unknown[], B extends unknown[]> =
  A extends [infer AH, ...infer AR]
    ? B extends [infer BH, ...infer BR] ? [[AH, BH], ...Zip<AR, BR>] : []
    : [];

type F = Reverse<[1, 2, 3]>;                 // [3, 2, 1]
type G = Zip<[1, 2], ["a", "b", "c"]>;       // [[1, "a"], [2, "b"]]`,
        },
        {
          type: "tip",
          text: "When you only need to transform every element independently, skip recursion: a **homomorphic mapped type** over a tuple (`{ [K in keyof T]: ... }`) maps each position and returns a tuple of the same length, in one step and without a depth limit worry.",
        },
        {
          type: "code",
          label: "mapped tuple types",
          code: `// A homomorphic mapped type over a tuple produces a tuple of the same length
type Boxed<T extends unknown[]> = { [K in keyof T]: { value: T[K] } };
type AwaitedAll<T extends unknown[]> = { [K in keyof T]: Awaited<T[K]> };

type H = Boxed<[1, "a"]>;                                  // [{ value: 1 }, { value: "a" }]
type I = AwaitedAll<[Promise<number>, string]>;            // [number, string]`,
        },
        {
          type: "h",
          text: "Function parameters are tuples",
        },
        {
          type: "p",
          text: "`Parameters<F>` returns a function's parameter list as a (labelled) tuple, and a rest parameter `...args: T` with `T extends unknown[]` accepts exactly such a tuple. That is how wrappers keep the signature of whatever they wrap: `bind`, `partial`, `debounce`, `retry` and middleware helpers.",
        },
        {
          type: "code",
          label: "Parameters and partial application",
          code: `// Parameters and ReturnType turn a function type into tuple types you can transform
function add(a: number, b: number): number { return a + b; }
type AddArgs = Parameters<typeof add>;            // [a: number, b: number]

// bind-like: fix the first arguments, return a function that takes the rest
function partial<Bound extends unknown[], Rest extends unknown[], R>(
  fn: (...args: [...Bound, ...Rest]) => R,
  ...bound: Bound
): (...rest: Rest) => R {
  return (...rest) => fn(...bound, ...rest);
}
const addTen = partial(add, 10);   // (b: number) => number`,
        },
        {
          type: "warn",
          text: "A `readonly [1, 2]` tuple does **not** match `[infer H, ...infer R]`, and `as const` produces readonly tuples. Constrain generic parameters with `readonly unknown[]` if they must accept `as const` values, or use `const T extends unknown[]` on a function (TypeScript 5.0+) to get literal types without the readonly modifier.",
        },
        {
          type: "list",
          items: [
            "`T[\"length\"]` is a **literal number** for tuples (`3`, not `number`): the basis of type-level arithmetic in the next lesson.",
            "`T[number]` is the union of all element types, handy for turning a tuple into a union (`typeof roles[number]`).",
            "Labelled elements (`[start: number, end: number]`) change nothing for the checker but make hints and error messages readable. Keep the labels when you transform `Parameters<F>`.",
          ],
        },
      ],
      example: {
        title: "A literal-preserving tuple() with typed head and tail",
        code: `type Head<T extends unknown[]> = T extends [infer H, ...unknown[]] ? H : never;
type Tail<T extends unknown[]> = T extends [unknown, ...infer R] ? R : [];

// const type parameter: keep the literal types of the arguments
function tuple<const T extends unknown[]>(...items: T): T {
  return items;
}

function head<T extends unknown[]>(items: [...T]): Head<T> {
  return items[0] as Head<T>;
}

function tail<T extends unknown[]>(items: [...T]): Tail<T> {
  return items.slice(1) as Tail<T>;
}

const user = tuple("Asha", 31, true);       // ["Asha", 31, true]
const name: "Asha" = head(user);
const rest: [31, true] = tail(user);

// @ts-expect-error the first element is a string, not a number
const wrong: number = head(user);

type Span = [start: number, end: number];
function length(...[start, end]: Span): number {
  return end - start;
}

console.log(name, rest, length(3, 10));`,
        output: `Asha [ 31, true ] 7`,
        notes: [
          "`const T` on `tuple` keeps `\"Asha\"`, `31` and `true` as literal types. Without `const` the call would give `[string, number, boolean]` and `head(user)` could not be typed as `\"Asha\"`.",
          "`head` and `tail` take `[...T]` so that an array literal is inferred as a tuple. Their bodies need an `as` cast: the compiler cannot connect `items[0]` to the conditional type `Head<T>`, so the signature carries the guarantee.",
        ],
      },
      challenges: [
        {
          id: "head-tail-last",
          title: "Head, Tail, Last, Push, Unshift, Concat",
          task: "Implement the six basic tuple utilities. They must behave on empty tuples too: `Head<[]>` and `Last<[]>` are `never`, `Tail<[]>` is `[]`.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type Head<T extends unknown[]> = never;                          // TODO
type Tail<T extends unknown[]> = never;                          // TODO
type Last<T extends unknown[]> = never;                          // TODO
type Push<T extends unknown[], V> = never;                       // TODO
type Unshift<T extends unknown[], V> = never;                    // TODO
type Concat<A extends unknown[], B extends unknown[]> = never;   // TODO

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type H1 = Expect<Equal<Head<[1, 2, 3]>, 1>>;
type H2 = Expect<Equal<Head<[]>, never>>;
type T1 = Expect<Equal<Tail<[1, 2, 3]>, [2, 3]>>;
type T2 = Expect<Equal<Tail<[1]>, []>>;
type T3 = Expect<Equal<Tail<[]>, []>>;
type L1 = Expect<Equal<Last<[1, 2, 3]>, 3>>;
type L2 = Expect<Equal<Last<[]>, never>>;
type P1 = Expect<Equal<Push<[1, 2], 3>, [1, 2, 3]>>;
type U1 = Expect<Equal<Unshift<[2, 3], 1>, [1, 2, 3]>>;
type C1 = Expect<Equal<Concat<[1], [2, 3]>, [1, 2, 3]>>;
type C2 = Expect<Equal<Concat<[], []>, []>>;
type C3 = Expect<Equal<Concat<[1, 2], [a: 3]>["length"], 3>>;`,
          hints: [
            "`Head`: `T extends [infer First, ...unknown[]] ? First : never`. `Tail` is the mirror image with `[unknown, ...infer Rest]`.",
            "`Last` puts the rest pattern first: `[...unknown[], infer Final]`.",
            "`Push`, `Unshift` and `Concat` need no conditional type at all: spread the tuples into a new one.",
          ],
          solution: `type Head<T extends unknown[]> = T extends [infer First, ...unknown[]] ? First : never;
type Tail<T extends unknown[]> = T extends [unknown, ...infer Rest] ? Rest : [];
type Last<T extends unknown[]> = T extends [...unknown[], infer Final] ? Final : never;
type Push<T extends unknown[], V> = [...T, V];
type Unshift<T extends unknown[], V> = [V, ...T];
type Concat<A extends unknown[], B extends unknown[]> = [...A, ...B];

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type H1 = Expect<Equal<Head<[1, 2, 3]>, 1>>;
type H2 = Expect<Equal<Head<[]>, never>>;
type T1 = Expect<Equal<Tail<[1, 2, 3]>, [2, 3]>>;
type T2 = Expect<Equal<Tail<[1]>, []>>;
type T3 = Expect<Equal<Tail<[]>, []>>;
type L1 = Expect<Equal<Last<[1, 2, 3]>, 3>>;
type L2 = Expect<Equal<Last<[]>, never>>;
type P1 = Expect<Equal<Push<[1, 2], 3>, [1, 2, 3]>>;
type U1 = Expect<Equal<Unshift<[2, 3], 1>, [1, 2, 3]>>;
type C1 = Expect<Equal<Concat<[1], [2, 3]>, [1, 2, 3]>>;
type C2 = Expect<Equal<Concat<[], []>, []>>;
type C3 = Expect<Equal<Concat<[1, 2], [a: 3]>["length"], 3>>;`,
          explain: "Conditional types with `infer` are pattern matching on the shape of the tuple, and the false branch handles the empty tuple. The three builders are one line each because a spread inside a tuple type (`[...T, V]`) concatenates at the type level, exactly as the spread operator does for arrays at runtime.",
        },
        {
          id: "reverse-zip",
          title: "Reverse and Zip",
          task: "Implement `Reverse<T>` and `Zip<A, B>`. `Zip` pairs elements by position and stops at the shorter tuple.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type Reverse<T extends unknown[]> = T;                          // TODO
type Zip<A extends unknown[], B extends unknown[]> = [];        // TODO: pair up elements, stop at the shorter tuple

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type R1 = Expect<Equal<Reverse<[1, 2, 3]>, [3, 2, 1]>>;
type R2 = Expect<Equal<Reverse<[]>, []>>;
type R3 = Expect<Equal<Reverse<[string, number]>, [number, string]>>;
type Z1 = Expect<Equal<Zip<[1, 2], ["a", "b"]>, [[1, "a"], [2, "b"]]>>;
type Z2 = Expect<Equal<Zip<[1, 2, 3], ["a"]>, [[1, "a"]]>>;
type Z3 = Expect<Equal<Zip<[], [1]>, []>>;
type Z4 = Expect<Equal<Zip<[string], [number]>, [[string, number]]>>;`,
          hints: [
            "Both recurse on the tail. Reverse: put the recursive result of the tail first and the head last, `[...Reverse<Rest>, First]`.",
            "For `Zip`, destructure **both** tuples: first match `A`, then (inside the true branch) match `B`.",
            "The base case, when either tuple is empty, is `[]`.",
          ],
          solution: `type Reverse<T extends unknown[]> = T extends [infer First, ...infer Rest] ? [...Reverse<Rest>, First] : [];

type Zip<A extends unknown[], B extends unknown[]> =
  A extends [infer AFirst, ...infer ARest]
    ? B extends [infer BFirst, ...infer BRest]
      ? [[AFirst, BFirst], ...Zip<ARest, BRest>]
      : []
    : [];

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type R1 = Expect<Equal<Reverse<[1, 2, 3]>, [3, 2, 1]>>;
type R2 = Expect<Equal<Reverse<[]>, []>>;
type R3 = Expect<Equal<Reverse<[string, number]>, [number, string]>>;
type Z1 = Expect<Equal<Zip<[1, 2], ["a", "b"]>, [[1, "a"], [2, "b"]]>>;
type Z2 = Expect<Equal<Zip<[1, 2, 3], ["a"]>, [[1, "a"]]>>;
type Z3 = Expect<Equal<Zip<[], [1]>, []>>;
type Z4 = Expect<Equal<Zip<[string], [number]>, [[string, number]]>>;`,
          explain: "`Reverse` rebuilds the tuple back to front: the recursive call comes first in the spread, so the head ends up last. `Zip` nests two conditional types so that it only continues while both sides still have an element, which is why it stops at the shorter input. Each level adds one pair, so recursion depth equals the shorter length.",
        },
        {
          id: "flatten-mapped",
          title: "Flatten and mapped tuples",
          task: "Implement `Flatten<T>` (deeply flattens nested tuples), `AwaitedAll<T>` (applies `Awaited` to each element) and `Handlers<T>` (a callback type per element). Two of them need recursion; the others need only a mapped tuple type.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type Flatten<T extends unknown[]> = T;                          // TODO: flatten nested tuples completely
type AwaitedAll<T extends unknown[]> = T;                       // TODO: Awaited of every element
type Handlers<T extends unknown[]> = T;                         // TODO: (arg: element) => void for every element

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type F1 = Expect<Equal<Flatten<[1, [2, 3], 4]>, [1, 2, 3, 4]>>;
type F2 = Expect<Equal<Flatten<[1, [2, [3, [4]]]]>, [1, 2, 3, 4]>>;
type F3 = Expect<Equal<Flatten<[]>, []>>;
type A1 = Expect<Equal<AwaitedAll<[Promise<number>, string, Promise<boolean>]>, [number, string, boolean]>>;
type A2 = Expect<Equal<AwaitedAll<[]>, []>>;
type A3 = Expect<Equal<AwaitedAll<[Promise<Promise<1>>]>, [1]>>;
type H1 = Expect<Equal<Handlers<[string, number]>, [(arg: string) => void, (arg: number) => void]>>;
type H2 = Expect<Equal<Handlers<[]>, []>>;`,
          hints: [
            "For `Flatten`, after taking the head, branch: is `First` itself a tuple (`First extends unknown[]`)? If so spread `Flatten<First>`, otherwise keep `First`.",
            "`AwaitedAll` and `Handlers` do not need recursion: `{ [K in keyof T]: Awaited<T[K]> }` maps every position of a tuple and returns a tuple.",
            "Handlers: `{ [K in keyof T]: (arg: T[K]) => void }`.",
          ],
          solution: `type Flatten<T extends unknown[]> =
  T extends [infer First, ...infer Rest]
    ? First extends unknown[]
      ? [...Flatten<First>, ...Flatten<Rest>]
      : [First, ...Flatten<Rest>]
    : [];

type AwaitedAll<T extends unknown[]> = { [K in keyof T]: Awaited<T[K]> };
type Handlers<T extends unknown[]> = { [K in keyof T]: (arg: T[K]) => void };

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type F1 = Expect<Equal<Flatten<[1, [2, 3], 4]>, [1, 2, 3, 4]>>;
type F2 = Expect<Equal<Flatten<[1, [2, [3, [4]]]]>, [1, 2, 3, 4]>>;
type F3 = Expect<Equal<Flatten<[]>, []>>;
type A1 = Expect<Equal<AwaitedAll<[Promise<number>, string, Promise<boolean>]>, [number, string, boolean]>>;
type A2 = Expect<Equal<AwaitedAll<[]>, []>>;
type A3 = Expect<Equal<AwaitedAll<[Promise<Promise<1>>]>, [1]>>;
type H1 = Expect<Equal<Handlers<[string, number]>, [(arg: string) => void, (arg: number) => void]>>;
type H2 = Expect<Equal<Handlers<[]>, []>>;`,
          explain: "`Flatten` recurses twice per level: into the nested tuple and into the rest. The mapped types need no recursion because TypeScript treats a homomorphic mapped type over a tuple specially: it maps the elements and keeps the result a tuple of the same length. Reach for a mapped tuple whenever each element is handled independently.",
        },
        {
          id: "typed-tuple-helpers",
          title: "Typed tuple, zip and partial",
          task: "`Zip` is provided. Type the three runtime helpers: `tuple(...)` must keep literal types (`tuple(\"id\", 7)` is `[\"id\", 7]`), `zip` must return `Zip<A, B>`, and `partial(fn, ...bound)` returns a function taking only the remaining parameters, with everything checked against `fn`. The runtime bodies already work; change the signatures.",
          check: "test",
          starterErrors: ["TS2344", "TS2578"],
          starter: `export type Zip<A extends unknown[], B extends unknown[]> =
  A extends [infer AFirst, ...infer ARest]
    ? B extends [infer BFirst, ...infer BRest]
      ? [[AFirst, BFirst], ...Zip<ARest, BRest>]
      : []
    : [];

// TODO: keep the literal types of the arguments: tuple(1, "a") is [1, "a"]
export function tuple(...items: unknown[]): unknown[] {
  return items;
}

// TODO: return Zip<A, B>; the result stops at the shorter input
export function zip(a: unknown[], b: unknown[]): unknown[][] {
  const length = Math.min(a.length, b.length);
  return Array.from({ length }, (_, index) => [a[index], b[index]]);
}

// TODO: fix the first arguments, return a function taking the rest, checked against fn
export function partial(fn: (...args: any[]) => unknown, ...bound: unknown[]): (...rest: any[]) => unknown {
  return (...rest) => fn(...bound, ...rest);
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { partial, tuple, zip } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

test("tuple keeps the literal types", () => {
  const entry = tuple("id", 7, true);
  type Check = Expect<Equal<typeof entry, ["id", 7, true]>>;
  const checked: Check | undefined = undefined;
  assert.equal(checked, undefined);
  assert.deepEqual(entry, ["id", 7, true]);
});

test("zip pairs the elements and stops at the shorter input", () => {
  const pairs = zip(tuple(1, 2, 3), tuple("a", "b"));
  type Check = Expect<Equal<typeof pairs, [[1, "a"], [2, "b"]]>>;
  const checked: Check | undefined = undefined;
  assert.equal(checked, undefined);
  assert.deepEqual(pairs, [[1, "a"], [2, "b"]]);
});

const volume = (width: number, height: number, depth: number) => width * height * depth;

test("partial fixes leading arguments", () => {
  const withWidth = partial(volume, 2);
  const withWidthAndHeight = partial(volume, 2, 3);
  assert.equal(withWidth(3, 4), 24);
  assert.equal(withWidthAndHeight(4), 24);
  assert.equal(partial(volume, 1, 2, 3)(), 6);
});

test("partial is checked against the function", () => {
  const withWidth = partial(volume, 2);
  // @ts-expect-error height must be a number
  withWidth("3", 4);
  // @ts-expect-error one argument is missing
  withWidth(3);
  // @ts-expect-error the bound argument has the wrong type
  partial(volume, "2");
  // @ts-expect-error too many bound arguments
  partial(volume, 1, 2, 3, 4);
});`,
          hints: [
            "`tuple<const T extends unknown[]>(...items: T): T`. The `const` modifier is what keeps the literals.",
            "`zip<A extends unknown[], B extends unknown[]>(a: [...A], b: [...B]): Zip<A, B>`. The `[...A]` form makes an array argument infer as a tuple. The body needs an `as Zip<A, B>` cast.",
            "`partial` has three type parameters: the bound leading arguments `Bound`, the remaining ones `Rest`, and the result. Type `fn` as `(...args: [...Bound, ...Rest]) => Result`, and the bound values as `...bound: Bound`.",
          ],
          solution: `export type Zip<A extends unknown[], B extends unknown[]> =
  A extends [infer AFirst, ...infer ARest]
    ? B extends [infer BFirst, ...infer BRest]
      ? [[AFirst, BFirst], ...Zip<ARest, BRest>]
      : []
    : [];

export function tuple<const T extends unknown[]>(...items: T): T {
  return items;
}

export function zip<A extends unknown[], B extends unknown[]>(a: [...A], b: [...B]): Zip<A, B> {
  const length = Math.min(a.length, b.length);
  return Array.from({ length }, (_, index) => [a[index], b[index]]) as Zip<A, B>;
}

export function partial<Bound extends unknown[], Rest extends unknown[], Result>(
  fn: (...args: [...Bound, ...Rest]) => Result,
  ...bound: Bound
): (...rest: Rest) => Result {
  return (...rest) => fn(...bound, ...rest);
}`,
          explain: "`partial` works because TypeScript can infer `Bound` from the arguments you pass and then solve `[...Bound, ...Rest]` against the parameter list of `fn`, leaving the remainder in `Rest`. That removes the need for a pile of overloads (`bind1`, `bind2`...) and keeps parameter names and types in sync with the wrapped function. Rest parameters typed as tuples are the general tool for wrappers that must not change a signature.",
        },
      ],
      interview: [
        {
          q: "How would you type a `partial` or `bind` function without overloads?",
          a: "Use variadic tuple types: `partial<Bound extends unknown[], Rest extends unknown[], R>(fn: (...args: [...Bound, ...Rest]) => R, ...bound: Bound): (...rest: Rest) => R`. TypeScript infers `Bound` from the arguments passed, then splits the parameter list of `fn` into `Bound` and `Rest`. Checking is done against the original function, so renaming or retyping a parameter flows through automatically.",
        },
        {
          q: "What does `const T extends unknown[]` do on a function, and why not just `as const` at the call site?",
          a: "A `const` type parameter (TypeScript 5.0) makes inference treat the argument as if it had `as const`, so `tuple(\"a\", 1)` is `[\"a\", 1]` and not `[string, number]`. It puts the decision in the library author's hands: callers do not have to remember `as const`. The inferred tuple is not readonly if the constraint is a mutable array type, which avoids the usual `readonly` mismatch with `infer` patterns.",
        },
        {
          q: "Why can recursive tuple types be slow or fail, and what do you do about it?",
          a: "Each element costs one instantiation, so long tuples hit the instantiation depth limit (`TS2589`, about 50 non-tail levels or about 1000 for tail-recursive conditional types) and slow the checker. Prefer a homomorphic mapped type when elements are independent, restructure the recursion as tail recursion with an accumulator, and keep tuple-level programming to short lists like function parameters and path segments.",
        },
      ],
    },
    {
      id: "type-arithmetic",
      title: "Type-level arithmetic",
      summary: "Numbers as tuple lengths: Add, Subtract, Multiply, GreaterThan, Fibonacci, StrLen and Range, and where the compiler says stop.",
      minutes: 35,
      theory: [
        {
          type: "p",
          text: "TypeScript's type system has no `+` operator for number types, yet it can add. The trick: a tuple's `length` is a **number literal**, and tuples can be built and joined. So represent a number `N` as a tuple of `N` elements, do list operations on the tuples, then read `length` to get a number back. Addition becomes concatenation, subtraction becomes pattern matching, comparison becomes counting.",
        },
        {
          type: "code",
          label: "numbers as tuples",
          code: `// A tuple's length is a number literal, so a tuple is a counter we can grow and shrink
type L = [unknown, unknown, unknown]["length"];   // 3

type BuildTuple<N extends number, Item = unknown, Acc extends Item[] = []> =
  Acc["length"] extends N
    ? Acc                                           // reached the length: done
    : BuildTuple<N, Item, [...Acc, Item]>;          // tail call: add one element and loop

type Three = BuildTuple<3>;                         // [unknown, unknown, unknown]`,
        },
        {
          type: "p",
          text: "`BuildTuple` is the engine of everything in this lesson. It is **tail-recursive** with an accumulator (`Acc`), so the compiler evaluates it as a loop: that is why it can count to several hundred without the \"excessively deep\" error from the previous lesson.",
        },
        {
          type: "h",
          text: "Add and Subtract",
        },
        {
          type: "p",
          text: "Adding is spreading two tuples into one and reading its length. Subtracting asks \"does the tuple of `A` elements start with `B` elements?\" and captures what is left with `infer`. If `B` is larger than `A` the pattern cannot match and the result is `never`.",
        },
        {
          type: "code",
          label: "Add and Subtract",
          code: `type Add<A extends number, B extends number> =
  [...BuildTuple<A>, ...BuildTuple<B>]["length"];

type Subtract<A extends number, B extends number> =
  BuildTuple<A> extends [...BuildTuple<B>, ...infer Rest] ? Rest["length"] : never;

type Five = Add<2, 3>;        // 5
type Two = Subtract<5, 3>;    // 2
type Nope = Subtract<3, 5>;   // never: 3 elements cannot contain 5`,
        },
        {
          type: "h",
          text: "Comparison and sequences",
        },
        {
          type: "p",
          text: "There is no `<` either, so compare by **counting up from zero** and asking which target is reached first. Multiplication is repeated addition, and the Fibonacci number `F(N)` keeps two neighbouring values as tuples and rolls them forward `N` times. These are ordinary algorithms; only the data structure (a tuple) and the control flow (a conditional type that calls itself) are unusual.",
        },
        {
          type: "code",
          label: "GreaterThan",
          code: `// Count up from zero: whichever number we hit first is the smaller one
type GreaterThan<A extends number, B extends number, Counter extends unknown[] = []> =
  Counter["length"] extends A ? false
  : Counter["length"] extends B ? true
  : GreaterThan<A, B, [...Counter, unknown]>;

type X = GreaterThan<5, 3>;   // true
type Y = GreaterThan<3, 3>;   // false`,
        },
        {
          type: "h",
          text: "Strings and ranges",
        },
        {
          type: "p",
          text: "Template literal types can peel one character at a time off a string, so the same counter trick gives `StrLen`. And because a conditional type can collect values in a union accumulator while it loops, `Range<1, 5>` yields the union `1 | 2 | 3 | 4 | 5`, which is genuinely useful as a type for \"a rating\" or \"a day of the month\".",
        },
        {
          type: "code",
          label: "StrLen and Range",
          code: `// Strings: peel one character at a time and count it
type StrLen<S extends string, Count extends unknown[] = []> =
  S extends \`\${infer _First}\${infer Rest}\` ? StrLen<Rest, [...Count, unknown]> : Count["length"];

type Six = StrLen<"hello!">;  // 6

// A union of numbers: collect every value on the way up
type Range<From extends number, To extends number, Counter extends unknown[] = BuildTuple<From>, Out extends number = never> =
  Counter["length"] extends To ? Out | To : Range<From, To, [...Counter, unknown], Out | Counter["length"]>;

type Digit = Range<0, 9>;     // 0 | 1 | 2 | ... | 9`,
        },
        {
          type: "h",
          text: "Why it works, and where it stops",
        },
        {
          type: "p",
          text: "The compiler evaluates types lazily and caches the results, and conditional types can be recursive, which makes the type system **Turing complete**. The price is that the compiler guards against runaway recursion: tail-recursive conditional types stop at about **1000 iterations** (`TS2589`), other recursion at about 50 levels, and tuples are capped at 10,000 elements. Every unit of arithmetic costs one iteration, so these types only work for **small numbers**.",
        },
        {
          type: "code",
          label: "limits and a practical use",
          code: `type Ok = BuildTuple<900>["length"];      // fine: about 900 iterations of tail recursion
type Boom = BuildTuple<1100>["length"];   // error TS2589: Type instantiation is excessively deep

// Fixed-length tuples are the practical use of all this
type Vec3 = BuildTuple<3, number>;
const position: Vec3 = [1, 2, 3];
// @ts-expect-error a Vec3 needs exactly three numbers
const broken: Vec3 = [1, 2];`,
        },
        {
          type: "warn",
          text: "Do not use type-level arithmetic for anything that grows with your data (array sizes, timestamps, ids). It is slow, it fails at 1000, and error messages are unreadable. Its real uses are small and structural: fixed-length vectors, ranges of valid values, string length limits and parsing small formats.",
        },
        {
          type: "tip",
          text: "In an interview, \"types are a programming language\" is a framing, not a recommendation. Show that you know the mechanics (tuple length as a counter, `infer` as pattern matching, accumulators for tail recursion) **and** that you would reach for a runtime check, a branded type or a plain union before shipping a 40-line arithmetic type to production.",
        },
      ],
      example: {
        title: "Add, Subtract and a fixed-length vector",
        code: `type BuildTuple<N extends number, Item = unknown, Acc extends Item[] = []> =
  Acc["length"] extends N ? Acc : BuildTuple<N, Item, [...Acc, Item]>;

type Add<A extends number, B extends number> =
  [...BuildTuple<A>, ...BuildTuple<B>]["length"];

type Subtract<A extends number, B extends number> =
  BuildTuple<A> extends [...BuildTuple<B>, ...infer Rest] ? Rest["length"] : never;

// The compiler computes these numbers. Assigning the wrong one is a type error.
const sum: Add<2, 3> = 5;
const difference: Subtract<10, 4> = 6;

// @ts-expect-error 2 + 3 is 5, not 6
const wrong: Add<2, 3> = 6;

// A fixed-length vector built from a number
type Vector<N extends number> = BuildTuple<N, number>;
const point: Vector<3> = [3, 4, 12];

// @ts-expect-error a Vector<3> needs exactly three numbers
const short: Vector<3> = [3, 4];

const norm = Math.sqrt(point.reduce((total, part) => total + part * part, 0));
console.log(sum, difference, point.length, norm);`,
        output: `5 6 3 13`,
        notes: [
          "`Add<2, 3>` evaluates to the literal type `5`, so `const sum: Add<2, 3> = 5` compiles and `= 6` does not. At runtime these are plain numbers: all of the arithmetic happened inside the compiler.",
          "`Vector<3>` is `[number, number, number]`, produced from the number `3`. A tuple type is how TypeScript expresses \"exactly N items\" without a runtime check.",
        ],
      },
      challenges: [
        {
          id: "build-tuple-add",
          title: "BuildTuple, Length and Add",
          task: "Implement `BuildTuple<N, Item>` (a tuple of exactly `N` items), `Length<T>` (the literal length of a tuple) and `Add<A, B>`. The checks also use `BuildTuple` as a fixed-length array type.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type BuildTuple<N extends number, Item = unknown> = Item[];          // TODO: a tuple of exactly N items
type Length<T extends readonly unknown[]> = number;                  // TODO: the literal length of a tuple
type Add<A extends number, B extends number> = number;               // TODO: A + B, using tuples

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type B1 = Expect<Equal<BuildTuple<0>, []>>;
type B2 = Expect<Equal<BuildTuple<3>, [unknown, unknown, unknown]>>;
type B3 = Expect<Equal<BuildTuple<2, string>, [string, string]>>;
type L1 = Expect<Equal<Length<[1, 2, 3]>, 3>>;
type L2 = Expect<Equal<Length<[]>, 0>>;
type A1 = Expect<Equal<Add<2, 3>, 5>>;
type A2 = Expect<Equal<Add<0, 7>, 7>>;
type A3 = Expect<Equal<Add<40, 2>, 42>>;

const triple: BuildTuple<3, number> = [1, 2, 3];
// @ts-expect-error too short
const short: BuildTuple<3, number> = [1, 2];
// @ts-expect-error too long
const long: BuildTuple<3, number> = [1, 2, 3, 4];`,
          hints: [
            "`Length` is just `T[\"length\"]`.",
            "`BuildTuple` needs an accumulator parameter `Acc extends Item[] = []`. If `Acc[\"length\"] extends N` return `Acc`, otherwise recurse with `[...Acc, Item]`.",
            "`Add<A, B>` is the length of `[...BuildTuple<A>, ...BuildTuple<B>]`.",
          ],
          solution: `type BuildTuple<N extends number, Item = unknown, Acc extends Item[] = []> =
  Acc["length"] extends N ? Acc : BuildTuple<N, Item, [...Acc, Item]>;

type Length<T extends readonly unknown[]> = T["length"];

type Add<A extends number, B extends number> = Length<[...BuildTuple<A>, ...BuildTuple<B>]>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type B1 = Expect<Equal<BuildTuple<0>, []>>;
type B2 = Expect<Equal<BuildTuple<3>, [unknown, unknown, unknown]>>;
type B3 = Expect<Equal<BuildTuple<2, string>, [string, string]>>;
type L1 = Expect<Equal<Length<[1, 2, 3]>, 3>>;
type L2 = Expect<Equal<Length<[]>, 0>>;
type A1 = Expect<Equal<Add<2, 3>, 5>>;
type A2 = Expect<Equal<Add<0, 7>, 7>>;
type A3 = Expect<Equal<Add<40, 2>, 42>>;

const triple: BuildTuple<3, number> = [1, 2, 3];
// @ts-expect-error too short
const short: BuildTuple<3, number> = [1, 2];
// @ts-expect-error too long
const long: BuildTuple<3, number> = [1, 2, 3, 4];`,
          explain: "The accumulator keeps `BuildTuple` tail-recursive, so the compiler loops instead of nesting. `Add` never does arithmetic: it concatenates two tuples and lets `length` report the new size. Because `BuildTuple<3, number>` is a real tuple type, it doubles as a fixed-length array type, which is the most practical use of these tricks.",
        },
        {
          id: "subtract-multiply",
          title: "Subtract and Multiply",
          task: "Implement `Subtract<A, B>` (`never` when `B > A`), `Multiply<A, B>` by repeated addition, and `Double<N>` in terms of the others.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type BuildTuple<N extends number, Item = unknown, Acc extends Item[] = []> =
  Acc["length"] extends N ? Acc : BuildTuple<N, Item, [...Acc, Item]>;

type Subtract<A extends number, B extends number> = number;     // TODO: A - B, or never when B > A
type Multiply<A extends number, B extends number> = number;     // TODO: A * B by repeated addition
type Double<N extends number> = number;                         // TODO: N * 2 (any way you like)

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type S1 = Expect<Equal<Subtract<5, 3>, 2>>;
type S2 = Expect<Equal<Subtract<4, 4>, 0>>;
type S3 = Expect<Equal<Subtract<3, 5>, never>>;
type M1 = Expect<Equal<Multiply<3, 4>, 12>>;
type M2 = Expect<Equal<Multiply<5, 0>, 0>>;
type M3 = Expect<Equal<Multiply<0, 9>, 0>>;
type M4 = Expect<Equal<Multiply<7, 1>, 7>>;
type D1 = Expect<Equal<Double<21>, 42>>;`,
          hints: [
            "Subtract: ask whether `BuildTuple<A>` extends `[...BuildTuple<B>, ...infer Rest]`. If it does, the answer is `Rest[\"length\"]`; if not, `never`.",
            "Multiply needs two counters as accumulator parameters: how many times you have added `A`, and the running total tuple.",
            "Each step adds another `BuildTuple<A>` to the total: `[...Total, ...BuildTuple<A>]`. Stop when the step counter reaches `B`.",
          ],
          solution: `type BuildTuple<N extends number, Item = unknown, Acc extends Item[] = []> =
  Acc["length"] extends N ? Acc : BuildTuple<N, Item, [...Acc, Item]>;

type Subtract<A extends number, B extends number> =
  BuildTuple<A> extends [...BuildTuple<B>, ...infer Rest] ? Rest["length"] : never;

// Add A to an accumulator B times
type Multiply<A extends number, B extends number, Done extends unknown[] = [], Total extends unknown[] = []> =
  Done["length"] extends B
    ? Total["length"]
    : Multiply<A, B, [...Done, unknown], [...Total, ...BuildTuple<A>]>;

type Double<N extends number> = Multiply<N, 2>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type S1 = Expect<Equal<Subtract<5, 3>, 2>>;
type S2 = Expect<Equal<Subtract<4, 4>, 0>>;
type S3 = Expect<Equal<Subtract<3, 5>, never>>;
type M1 = Expect<Equal<Multiply<3, 4>, 12>>;
type M2 = Expect<Equal<Multiply<5, 0>, 0>>;
type M3 = Expect<Equal<Multiply<0, 9>, 0>>;
type M4 = Expect<Equal<Multiply<7, 1>, 7>>;
type D1 = Expect<Equal<Double<21>, 42>>;`,
          explain: "`Subtract` is pattern matching: a tuple of 5 \"contains\" a tuple of 3 as a prefix, and `infer Rest` captures the 2 left over. When `B` is bigger there is no match, so the false branch gives `never`. `Multiply` is a loop in a type: the counter decides when to stop and the total grows by `A` elements per iteration, so cost is proportional to the result.",
        },
        {
          id: "compare-fibonacci",
          title: "GreaterThan, Max and Fibonacci",
          task: "Implement `GreaterThan<A, B>`, `Max<A, B>` and `Fibonacci<N>` (0, 1, 1, 2, 3, 5, ...). The checks go up to `Fibonacci<15>` (610), which is within the compiler's limits if your recursion is tail-recursive.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type GreaterThan<A extends number, B extends number> = boolean;   // TODO: true when A > B
type Max<A extends number, B extends number> = A;                 // TODO: the larger of the two
type Fibonacci<N extends number> = number;                        // TODO: the N-th Fibonacci number (0, 1, 1, 2, 3, 5...)

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type G1 = Expect<Equal<GreaterThan<5, 3>, true>>;
type G2 = Expect<Equal<GreaterThan<3, 5>, false>>;
type G3 = Expect<Equal<GreaterThan<4, 4>, false>>;
type G4 = Expect<Equal<GreaterThan<1, 0>, true>>;
type X1 = Expect<Equal<Max<2, 9>, 9>>;
type X2 = Expect<Equal<Max<9, 2>, 9>>;
type F1 = Expect<Equal<Fibonacci<0>, 0>>;
type F2 = Expect<Equal<Fibonacci<1>, 1>>;
type F3 = Expect<Equal<Fibonacci<2>, 1>>;
type F4 = Expect<Equal<Fibonacci<10>, 55>>;
type F5 = Expect<Equal<Fibonacci<15>, 610>>;`,
          hints: [
            "`GreaterThan`: keep a counter tuple; if its length equals `A` first the answer is `false` (A is not greater), if it equals `B` first it is `true`. Otherwise add one element and continue.",
            "`Max` is a conditional on `GreaterThan<A, B>`.",
            "Fibonacci: carry two tuples, `Current` (length F(i)) and `Next` (length F(i+1)), plus a counter. One step moves to `Next` and `[...Current, ...Next]`. Return `Current[\"length\"]` when the counter hits `N`.",
          ],
          solution: `// Count up from zero: the first of A or B that the counter reaches is the smaller one
type GreaterThan<A extends number, B extends number, Counter extends unknown[] = []> =
  Counter["length"] extends A ? false
  : Counter["length"] extends B ? true
  : GreaterThan<A, B, [...Counter, unknown]>;

type Max<A extends number, B extends number> = GreaterThan<A, B> extends true ? A : B;

// Keep two neighbours of the sequence as tuples: Current is F(i), Next is F(i + 1)
type Fibonacci<
  N extends number,
  Counter extends unknown[] = [],
  Current extends unknown[] = [],
  Next extends unknown[] = [unknown],
> = Counter["length"] extends N
  ? Current["length"]
  : Fibonacci<N, [...Counter, unknown], Next, [...Current, ...Next]>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type G1 = Expect<Equal<GreaterThan<5, 3>, true>>;
type G2 = Expect<Equal<GreaterThan<3, 5>, false>>;
type G3 = Expect<Equal<GreaterThan<4, 4>, false>>;
type G4 = Expect<Equal<GreaterThan<1, 0>, true>>;
type X1 = Expect<Equal<Max<2, 9>, 9>>;
type X2 = Expect<Equal<Max<9, 2>, 9>>;
type F1 = Expect<Equal<Fibonacci<0>, 0>>;
type F2 = Expect<Equal<Fibonacci<1>, 1>>;
type F3 = Expect<Equal<Fibonacci<2>, 1>>;
type F4 = Expect<Equal<Fibonacci<10>, 55>>;
type F5 = Expect<Equal<Fibonacci<15>, 610>>;`,
          explain: "Comparison by counting works because the counter reaches the smaller number first, and checking `A` before `B` makes equal numbers return `false`. The Fibonacci type is the iterative algorithm written with tuples as variables: two accumulators advance in lockstep with a step counter, and since the recursive call is the entire branch result the compiler treats it as a loop.",
        },
        {
          id: "strlen-range",
          title: "StrLen, Range and Repeat",
          task: "Implement `StrLen<S>` (length of a string literal), `Range<From, To>` (the union `From | ... | To`) and `Repeat<S, N>` (a string repeated `N` times). The checks use `Range<1, 5>` as a type for a rating.",
          check: "types",
          starterErrors: ["TS2344", "TS2578"],
          starter: `type BuildTuple<N extends number, Item = unknown, Acc extends Item[] = []> =
  Acc["length"] extends N ? Acc : BuildTuple<N, Item, [...Acc, Item]>;

type StrLen<S extends string> = number;                       // TODO: the length of a string literal
type Range<From extends number, To extends number> = number;  // TODO: the union From | From+1 | ... | To
type Repeat<S extends string, N extends number> = string;     // TODO: S repeated N times

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type S1 = Expect<Equal<StrLen<"">, 0>>;
type S2 = Expect<Equal<StrLen<"hello">, 5>>;
type S3 = Expect<Equal<StrLen<"type-level">, 10>>;
type R1 = Expect<Equal<Range<1, 5>, 1 | 2 | 3 | 4 | 5>>;
type R2 = Expect<Equal<Range<3, 3>, 3>>;
type R3 = Expect<Equal<Range<0, 2>, 0 | 1 | 2>>;
type P1 = Expect<Equal<Repeat<"ab", 3>, "ababab">>;
type P2 = Expect<Equal<Repeat<"x", 0>, "">>;

// Range as a lookup of valid values: a rating from 1 to 5
type Rating = Range<1, 5>;
const good: Rating = 4;
// @ts-expect-error 6 is out of range
const tooHigh: Rating = 6;
// @ts-expect-error 0 is out of range
const tooLow: Rating = 0;`,
          hints: [
            "`StrLen`: test `S` against the pattern `${infer _First}${infer Rest}`, add one element to a counter tuple and recurse on `Rest`; when the string is empty return the counter's length.",
            "`Range`: start the counter at `BuildTuple<From>` (a default type argument) and accumulate the union `Out | Counter[\"length\"]` on every step. Return `Out | To` when the counter reaches `To`.",
            "`Repeat`: accumulate the string, `${Out}${S}`, and stop when the counter length equals `N`.",
          ],
          solution: `type BuildTuple<N extends number, Item = unknown, Acc extends Item[] = []> =
  Acc["length"] extends N ? Acc : BuildTuple<N, Item, [...Acc, Item]>;

type StrLen<S extends string, Count extends unknown[] = []> =
  S extends \`\${infer _First}\${infer Rest}\` ? StrLen<Rest, [...Count, unknown]> : Count["length"];

type Range<From extends number, To extends number, Counter extends unknown[] = BuildTuple<From>, Out extends number = never> =
  Counter["length"] extends To ? Out | To : Range<From, To, [...Counter, unknown], Out | Counter["length"]>;

type Repeat<S extends string, N extends number, Out extends string = "", Counter extends unknown[] = []> =
  Counter["length"] extends N ? Out : Repeat<S, N, \`\${Out}\${S}\`, [...Counter, unknown]>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type S1 = Expect<Equal<StrLen<"">, 0>>;
type S2 = Expect<Equal<StrLen<"hello">, 5>>;
type S3 = Expect<Equal<StrLen<"type-level">, 10>>;
type R1 = Expect<Equal<Range<1, 5>, 1 | 2 | 3 | 4 | 5>>;
type R2 = Expect<Equal<Range<3, 3>, 3>>;
type R3 = Expect<Equal<Range<0, 2>, 0 | 1 | 2>>;
type P1 = Expect<Equal<Repeat<"ab", 3>, "ababab">>;
type P2 = Expect<Equal<Repeat<"x", 0>, "">>;

// Range as a lookup of valid values: a rating from 1 to 5
type Rating = Range<1, 5>;
const good: Rating = 4;
// @ts-expect-error 6 is out of range
const tooHigh: Rating = 6;
// @ts-expect-error 0 is out of range
const tooLow: Rating = 0;`,
          explain: "All three are the same loop with a different accumulator: a counter tuple for the string length, a growing union for the range, a growing template literal for the repeat. Keeping the recursive call in tail position matters in each: a `Repeat` that wraps its recursive call in another template literal would nest and fail much sooner. A union accumulator is also why `Range` costs one iteration per member.",
        },
      ],
      interview: [
        {
          q: "How can TypeScript's type system add two numbers?",
          a: "It cannot do arithmetic on number types directly, so numbers are encoded as tuples: `BuildTuple<N>` makes a tuple of `N` elements with a tail-recursive conditional type, adding concatenates two such tuples with spreads and reads `[\"length\"]`, and subtraction pattern matches `[...BuildTuple<B>, ...infer Rest]` and reads `Rest[\"length\"]`. The result is a number literal type, computed by the compiler.",
        },
        {
          q: "What are the limits of recursive conditional types, and how do they shape real code?",
          a: "Tail-recursive conditional types are evaluated as loops up to about 1000 iterations before `TS2589`, other recursion stops at about 50 levels, and tuple types are capped at 10,000 elements. So type-level arithmetic only works for small numbers. In production code it is used for fixed-length tuples, bounded ranges and string-length constraints, never for values that scale with data.",
        },
        {
          q: "\"The TypeScript type system is Turing complete.\" Is that useful?",
          a: "It shows that conditional types, recursion and `infer` are enough to express any computation, and it explains why complex libraries (routers, ORMs, schema validators) can derive types from data. It is not a goal: compile time, readability and error messages degrade quickly. The senior judgment is to use type-level logic where it removes a class of runtime bugs at an API boundary, and to cover anything more elaborate with tests and simpler types.",
        },
      ],
    },
    {
      id: "union-intersection-tricks",
      title: "Union and intersection tricks",
      summary: "Distributive conditionals, UnionToIntersection, IsNever, IsUnion, how Equal works, any/never/unknown edge cases, Merge, Simplify, OneOf and RequireAtLeastOne.",
      minutes: 45,
      theory: [
        {
          type: "p",
          text: "Unions (`A | B`) and intersections (`A & B`) are the two ways TypeScript combines types, and a handful of rules about how conditional types treat them explain most \"magic\" utility types. Learn the rules once and `Exclude`, `Extract`, `NonNullable`, `Awaited` and the helpers in this lesson stop being memorised incantations.",
        },
        {
          type: "h",
          text: "Distributive conditional types",
        },
        {
          type: "p",
          text: "When the checked type of a conditional is a **naked type parameter** (`T extends ...`), and `T` is instantiated with a union, the conditional is applied to each member separately and the results are unioned. That is how `Exclude<T, U>` works. Wrapping both sides in a one-element tuple (`[T] extends [U]`) switches distribution off and checks the union as a whole.",
        },
        {
          type: "code",
          label: "distribution, and turning it off",
          code: `type ToArray<T> = T extends unknown ? T[] : never;
type A = ToArray<string | number>;     // string[] | number[]   (distributed over the union)

type ToArrayWhole<T> = [T] extends [unknown] ? T[] : never;
type B = ToArrayWhole<string | number>; // (string | number)[]   (wrapped in a tuple: not distributed)

// never is the empty union: distribution over it produces nothing at all
type NaiveIsNever<T> = T extends never ? true : false;
type C = NaiveIsNever<never>;           // never, not true!
type IsNever<T> = [T] extends [never] ? true : false;
type D = IsNever<never>;                // true`,
        },
        {
          type: "warn",
          text: "`never` is the **empty union**, so a distributive conditional over `never` has zero members to process and returns `never`, not either branch. This is why `IsNever` must be written `[T] extends [never]`, and why a helper that \"works for every type\" often silently returns `never` for `never`.",
        },
        {
          type: "h",
          text: "From union to intersection",
        },
        {
          type: "p",
          text: "Parameters are **contravariant**: a function accepting `A` and a function accepting `B` can both be used where a function accepting `A & B` is expected. If TypeScript has to infer a single parameter type from several candidate functions, it picks the intersection. Distribute the union into functions, then infer the parameter, and you have `UnionToIntersection`. `IsUnion` compares a distributed member with the whole union using the non-distributive `[T]` form.",
        },
        {
          type: "code",
          label: "UnionToIntersection and IsUnion",
          code: `// Function parameters are contravariant: inferring one parameter from several candidates
// produces an INTERSECTION of them.
type UnionToIntersection<U> =
  (U extends unknown ? (arg: U) => void : never) extends (arg: infer I) => void ? I : never;

type E = UnionToIntersection<{ a: 1 } | { b: 2 }>;   // { a: 1 } & { b: 2 }

type IsUnion<T, All = T> =
  [T] extends [never] ? false
  : T extends unknown ? ([All] extends [T] ? false : true) : never;`,
        },
        {
          type: "h",
          text: "How Equal works",
        },
        {
          type: "p",
          text: "`A extends B` only tests **assignability**, which is too loose for tests (`any` is assignable to everything, optional and required properties blur). The `Equal` helper that every type-test library uses compares two *generic functions*; TypeScript only treats them as related when the types they were instantiated with are **identical**. It is not an official API, but it is the de-facto way to assert an exact type.",
        },
        {
          type: "code",
          label: "Equal",
          code: `type Equal<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;

// Why it works: two generic function types are assignable only if their conditional return
// types are IDENTICAL, which makes the compiler use its strict identity check on X and Y.
type F = Equal<{ a: 1 } & { b: 2 }, { a: 1; b: 2 }>;   // false: structurally same, not identical
type G = Equal<any, unknown>;                          // false
type H = Equal<readonly string[], string[]>;           // false: mutual assignability is not enough`,
        },
        {
          type: "h",
          text: "any, unknown and never",
        },
        {
          type: "list",
          items: [
            "**any** switches the checker off: in a conditional it evaluates **both** branches, and it is assignable both to and from nearly everything. Detect it with `0 extends 1 & T`.",
            "**unknown** is the safe top type: everything is assignable to it, and it is assignable only to `unknown` and `any`.",
            "**never** is the bottom type and the empty union: assignable to everything, nothing assignable to it, and it vanishes from unions (`string | never` is `string`).",
          ],
        },
        {
          type: "code",
          label: "edge cases",
          code: `// any, unknown and never in conditional types
type FromAny = any extends string ? "yes" : "no";          // "yes" | "no": any takes both branches
type FromUnknown = unknown extends string ? "yes" : "no";  // "no"
type FromNever<T> = T extends string ? "yes" : "no";
type N = FromNever<never>;                                 // never (distributes over nothing)

type IsAny<T> = 0 extends 1 & T ? true : false;            // 1 & any is any; 1 & other is not 0`,
        },
        {
          type: "h",
          text: "Shaping object types: Simplify, Merge, StrictOmit",
        },
        {
          type: "p",
          text: "An intersection of objects is correct but unreadable in hovers and error messages, and it can behave differently from a flat object (`Equal` tells them apart). **Simplify** forces the compiler to compute one flat object type. **Merge** is spread semantics at the type level: the second type wins. And `Omit<T, K>` accepts any string for `K`, so a typo or a renamed field is silently ignored; constraining `K extends keyof T` fixes that.",
        },
        {
          type: "code",
          label: "Simplify, Merge, StrictOmit",
          code: `type Simplify<T> = { [K in keyof T]: T[K] } & {};          // flatten an intersection into one object
type Merge<A, B> = Simplify<Omit<A, keyof B> & B>;         // B wins on conflicts

type M = Merge<{ id: number; tag: string }, { tag: number; extra: true }>;
// { id: number; tag: number; extra: true }

// Omit accepts keys that do not exist: Omit<User, "nmae"> silently does nothing
type StrictOmit<T, K extends keyof T> = Omit<T, K>;`,
        },
        {
          type: "h",
          text: "Exclusive unions: OneOf and RequireAtLeastOne",
        },
        {
          type: "p",
          text: "TypeScript unions are **inclusive**: `{ a: string } | { b: string }` happily accepts an object with both. To model \"exactly one of these\" (XOR), forbid the other shape's keys with an optional `never` property. \"At least one of these keys\" is built by mapping each key to a version where it is required and the rest are optional, then indexing to get the union.",
        },
        {
          type: "code",
          label: "OneOf and RequireAtLeastOne",
          code: `// OneOf: exactly one of the shapes. Forbid the other shape's keys with optional never.
type OneOf<A, B> =
  | (A & { [K in Exclude<keyof B, keyof A>]?: never })
  | (B & { [K in Exclude<keyof A, keyof B>]?: never });

// RequireAtLeastOne: for each key, require that key and leave the others optional
type RequireAtLeastOne<T> = {
  [K in keyof T]-?: Required<Pick<T, K>> & Partial<Omit<T, K>>;
}[keyof T];`,
        },
        {
          type: "h",
          text: "UnionToTuple: possible, but fragile",
        },
        {
          type: "code",
          label: "UnionToTuple",
          code: `// UnionToTuple: possible with the LastOf trick, but the ORDER is an implementation detail
type LastOf<U> = UnionToIntersection<U extends unknown ? () => U : never> extends () => infer R ? R : never;
type UnionToTuple<U, Last = LastOf<U>> = [U] extends [never] ? [] : [...UnionToTuple<Exclude<U, Last>>, Last];
// UnionToTuple<"a" | "b"> may be ["a", "b"] today and ["b", "a"] after a compiler change`,
        },
        {
          type: "warn",
          text: "A union has **no order** in the language. The tuple you get from `UnionToTuple` follows the compiler's internal type ids, which depend on the order types were first created in the program, and can change between versions or when unrelated code changes. Never rely on the order, never use it for runtime behaviour, and be very sure you need it at all (usually a tuple declared with `as const`, from which you derive the union, is the right design).",
        },
        {
          type: "tip",
          text: "Interview shortcut: **distribution** is why `Exclude` works, **contravariance** is why `UnionToIntersection` works, and **identity vs assignability** is why `Equal` is needed. If you can say those three sentences you can derive the rest.",
        },
      ],
      example: {
        title: "OneOf for exclusive options",
        code: `type Simplify<T> = { [K in keyof T]: T[K] } & {};

type Card = { cardNumber: string; cvv: string };
type Upi = { upiId: string };

// Exactly one payment method: giving both, or neither, is a compile error
type OneOf<A, B> =
  | (A & { [K in Exclude<keyof B, keyof A>]?: never })
  | (B & { [K in Exclude<keyof A, keyof B>]?: never });

type Payment = OneOf<Card, Upi>;

function describe(payment: Payment): string {
  return "upiId" in payment && payment.upiId !== undefined
    ? \`UPI \${payment.upiId}\`
    : \`card ending \${payment.cardNumber?.slice(-4)}\`;
}

console.log(describe({ cardNumber: "4111111111111234", cvv: "123" }));
console.log(describe({ upiId: "asha@bank" }));

// @ts-expect-error both methods at once
describe({ cardNumber: "4111111111111234", cvv: "123", upiId: "asha@bank" });
// @ts-expect-error neither method
describe({});

// Simplify makes the editor show one flat object instead of A & B
type Order = Simplify<{ id: number } & { total: number }>;
const order: Order = { id: 1, total: 499 };
console.log(order);`,
        output: `card ending 1234
UPI asha@bank
{ id: 1, total: 499 }`,
        notes: [
          "`OneOf<Card, Upi>` adds `upiId?: never` to the card shape and `cardNumber?: never, cvv?: never` to the UPI shape, so an object that mixes them matches neither member of the union. That is why both `@ts-expect-error` lines are real errors.",
          "`Simplify` does nothing at runtime. It only changes what the compiler shows for `Order`: one flat object instead of `{ id: number } & { total: number }`.",
        ],
      },
      challenges: [
        {
          id: "predicates",
          title: "MyExclude, IsNever, IsAny, IsUnion",
          task: "Implement the four helpers. The checks include the tricky inputs: `never`, `any`, `unknown` and a union.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type MyExclude<T, U> = T;                  // TODO: remove from T the members assignable to U (distributive)
type IsNever<T> = false;                   // TODO: true only for never
type IsAny<T> = false;                     // TODO: true only for any
type IsUnion<T, All = T> = false;          // TODO: true when T has more than one member

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type E1 = Expect<Equal<MyExclude<"a" | "b" | "c", "a" | "c">, "b">>;
type E2 = Expect<Equal<MyExclude<string | number, number>, string>>;
type N1 = Expect<Equal<IsNever<never>, true>>;
type N2 = Expect<Equal<IsNever<undefined>, false>>;
type N3 = Expect<Equal<IsNever<"a" | "b">, false>>;
type A1 = Expect<Equal<IsAny<any>, true>>;
type A2 = Expect<Equal<IsAny<unknown>, false>>;
type A3 = Expect<Equal<IsAny<never>, false>>;
type A4 = Expect<Equal<IsAny<string>, false>>;
type U1 = Expect<Equal<IsUnion<"a" | "b">, true>>;
type U2 = Expect<Equal<IsUnion<"a">, false>>;
type U3 = Expect<Equal<IsUnion<never>, false>>;
type U4 = Expect<Equal<IsUnion<string | undefined>, true>>;`,
          hints: [
            "`MyExclude<T, U>` is distributive: `T extends U ? never : T`.",
            "To test for `never` you must stop distribution: `[T] extends [never] ? true : false`.",
            "`any` is the only type for which `0 extends 1 & T` holds. For `IsUnion`, keep a copy of the original in the second parameter `All = T`; inside the distribution compare `[All] extends [T]`: that is false only when `T` is one member of a bigger union.",
          ],
          solution: `type MyExclude<T, U> = T extends U ? never : T;
type IsNever<T> = [T] extends [never] ? true : false;
type IsAny<T> = 0 extends 1 & T ? true : false;
type IsUnion<T, All = T> =
  [T] extends [never] ? false
  : T extends unknown ? ([All] extends [T] ? false : true) : never;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type E1 = Expect<Equal<MyExclude<"a" | "b" | "c", "a" | "c">, "b">>;
type E2 = Expect<Equal<MyExclude<string | number, number>, string>>;
type N1 = Expect<Equal<IsNever<never>, true>>;
type N2 = Expect<Equal<IsNever<undefined>, false>>;
type N3 = Expect<Equal<IsNever<"a" | "b">, false>>;
type A1 = Expect<Equal<IsAny<any>, true>>;
type A2 = Expect<Equal<IsAny<unknown>, false>>;
type A3 = Expect<Equal<IsAny<never>, false>>;
type A4 = Expect<Equal<IsAny<string>, false>>;
type U1 = Expect<Equal<IsUnion<"a" | "b">, true>>;
type U2 = Expect<Equal<IsUnion<"a">, false>>;
type U3 = Expect<Equal<IsUnion<never>, false>>;
type U4 = Expect<Equal<IsUnion<string | undefined>, true>>;`,
          explain: "Each helper is one of the rules from the theory: distribution (`MyExclude`), blocking distribution with a tuple wrapper (`IsNever`), the `1 & T` trick that only `any` survives (`IsAny`), and comparing each distributed member against the preserved whole (`IsUnion`). The `never` check in `IsUnion` is needed because a distributive conditional over `never` would return `never` instead of `false`.",
        },
        {
          id: "union-to-intersection",
          title: "UnionToIntersection, Simplify, UnionToTuple",
          task: "Implement `UnionToIntersection`, `Simplify` and `UnionToTuple`. The tuple's order is not specified, so the checks only look at its length and members, as you should in real code.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type UnionToIntersection<U> = U;       // TODO: { a: 1 } | { b: 2 } becomes { a: 1 } & { b: 2 }
type Simplify<T> = T;                  // TODO: flatten an intersection into a single object type
type UnionToTuple<U> = U[];            // TODO: a tuple with one element per union member (order not guaranteed)

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type I1 = Expect<Equal<UnionToIntersection<{ a: 1 } | { b: 2 }>, { a: 1 } & { b: 2 }>>;
type I2 = Expect<Equal<UnionToIntersection<string | number>, never>>;
type I3 = Expect<Equal<UnionToIntersection<(() => void) | ((x: number) => void)>, (() => void) & ((x: number) => void)>>;
type S1 = Expect<Equal<Simplify<{ a: 1 } & { b: 2 }>, { a: 1; b: 2 }>>;
type S2 = Expect<Equal<Simplify<UnionToIntersection<{ a: 1 } | { b: 2 } | { c: 3 }>>, { a: 1; b: 2; c: 3 }>>;
// Only the length and the members are checked: the order of a union is not part of its meaning
type T1 = Expect<Equal<UnionToTuple<"a" | "b" | "c">["length"], 3>>;
type T2 = Expect<Equal<UnionToTuple<"a" | "b" | "c">[number], "a" | "b" | "c">>;
type T3 = Expect<Equal<UnionToTuple<never>, []>>;`,
          hints: [
            "Distribute the union into function types `(arg: U) => void`, then infer the parameter: `(...) extends (arg: infer I) => void ? I : never`.",
            "`Simplify<T>` is a homomorphic mapped type, `{ [K in keyof T]: T[K] }`; adding `& {}` stops the compiler from displaying the original alias.",
            "For `UnionToTuple`, take the \"last\" member by turning each member into `() => U`, intersecting them (an overload set) and inferring the return type. Then recurse on `Exclude<U, Last>` and append `Last`.",
          ],
          solution: `type UnionToIntersection<U> =
  (U extends unknown ? (arg: U) => void : never) extends (arg: infer I) => void ? I : never;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

// Overloads: intersecting () => A and () => B and inferring a return type picks the last one
type LastOf<U> =
  UnionToIntersection<U extends unknown ? () => U : never> extends () => infer Last ? Last : never;

type UnionToTuple<U, Last = LastOf<U>> =
  [U] extends [never] ? [] : [...UnionToTuple<Exclude<U, Last>>, Last];

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type I1 = Expect<Equal<UnionToIntersection<{ a: 1 } | { b: 2 }>, { a: 1 } & { b: 2 }>>;
type I2 = Expect<Equal<UnionToIntersection<string | number>, never>>;
type I3 = Expect<Equal<UnionToIntersection<(() => void) | ((x: number) => void)>, (() => void) & ((x: number) => void)>>;
type S1 = Expect<Equal<Simplify<{ a: 1 } & { b: 2 }>, { a: 1; b: 2 }>>;
type S2 = Expect<Equal<Simplify<UnionToIntersection<{ a: 1 } | { b: 2 } | { c: 3 }>>, { a: 1; b: 2; c: 3 }>>;
// Only the length and the members are checked: the order of a union is not part of its meaning
type T1 = Expect<Equal<UnionToTuple<"a" | "b" | "c">["length"], 3>>;
type T2 = Expect<Equal<UnionToTuple<"a" | "b" | "c">[number], "a" | "b" | "c">>;
type T3 = Expect<Equal<UnionToTuple<never>, []>>;`,
          explain: "Inferring `I` from several function types intersects the candidates because parameters are contravariant. `UnionToTuple` abuses the same fact for return types: inferring from an overloaded function picks the last overload, which gives one member at a time. Which member counts as last is an implementation detail of the checker, so treat the result as an unordered collection that happens to be shaped like a tuple.",
        },
        {
          id: "merge-omit-partial",
          title: "Merge, StrictOmit and PartialBy",
          task: "Implement `Merge<A, B>` (properties of `B` win), `StrictOmit<T, K>` (a compile error when `K` is not a key of `T`) and `PartialBy<T, K>` (only the keys in `K` become optional). The results are compared with `Equal`, so they must be flat objects, not intersections.",
          check: "types",
          starterErrors: ["TS2344", "TS2578"],
          starter: `type Simplify<T> = { [K in keyof T]: T[K] } & {};

type Merge<A, B> = A & B;                                         // TODO: B overrides A on conflicting keys
type StrictOmit<T, K extends PropertyKey> = Omit<T, K>;           // TODO: K must be an actual key of T
type PartialBy<T, K extends keyof T> = T;                         // TODO: make only the keys K optional

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type User = { id: number; name: string; email: string };

type M1 = Expect<Equal<Merge<{ id: number; tag: string }, { tag: number; extra: true }>, { id: number; tag: number; extra: true }>>;
type M2 = Expect<Equal<Merge<{ a: 1 }, {}>, { a: 1 }>>;
type O1 = Expect<Equal<StrictOmit<User, "email">, { id: number; name: string }>>;
// @ts-expect-error "mail" is not a key of User
type O2 = StrictOmit<User, "mail">;
type P1 = Expect<Equal<PartialBy<User, "email">, { id: number; name: string; email?: string }>>;
type P2 = Expect<Equal<PartialBy<User, "id" | "name">, { id?: number; name?: string; email: string }>>;`,
          hints: [
            "`Merge`: remove from `A` the keys that `B` has, intersect with `B`, then flatten with `Simplify`: `Simplify<Omit<A, keyof B> & B>`.",
            "`StrictOmit` only needs a tighter constraint: `K extends keyof T`.",
            "`PartialBy`: `Omit<T, K>` (the keys that stay) intersected with `Partial<Pick<T, K>>` (the keys that become optional), again passed through `Simplify`.",
          ],
          solution: `type Simplify<T> = { [K in keyof T]: T[K] } & {};

type Merge<A, B> = Simplify<Omit<A, keyof B> & B>;
type StrictOmit<T, K extends keyof T> = Omit<T, K>;
type PartialBy<T, K extends keyof T> = Simplify<Omit<T, K> & Partial<Pick<T, K>>>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type User = { id: number; name: string; email: string };

type M1 = Expect<Equal<Merge<{ id: number; tag: string }, { tag: number; extra: true }>, { id: number; tag: number; extra: true }>>;
type M2 = Expect<Equal<Merge<{ a: 1 }, {}>, { a: 1 }>>;
type O1 = Expect<Equal<StrictOmit<User, "email">, { id: number; name: string }>>;
// @ts-expect-error "mail" is not a key of User
type O2 = StrictOmit<User, "mail">;
type P1 = Expect<Equal<PartialBy<User, "email">, { id: number; name: string; email?: string }>>;
type P2 = Expect<Equal<PartialBy<User, "id" | "name">, { id?: number; name?: string; email: string }>>;`,
          explain: "All three are \"split the keys, transform one side, put them back\" with `Omit`, `Pick` and an intersection, and `Simplify` at the end so the result is one object with the right shape instead of `A & B`. The `K extends keyof T` constraint is the whole point of `StrictOmit`: the built-in `Omit` constrains `K` to `keyof any`, so it cannot catch a misspelled key.",
        },
        {
          id: "one-of-at-least-one",
          title: "OneOf and RequireAtLeastOne",
          task: "Implement `OneOf<A, B>` (exactly one of two object shapes, never both) and `RequireAtLeastOne<T>` (at least one property of `T`, with the right types). The checks model a payment method and a lookup query.",
          check: "types",
          starterErrors: ["TS2578", "TS2345"],
          starter: `type OneOf<A, B> = A | B;                         // TODO: exactly one of the two shapes, never both
type RequireAtLeastOne<T> = T;                    // TODO: at least one property must be present

// ---- checks: do not edit ----
type Card = { cardNumber: string; cvv: string };
type Upi = { upiId: string };
type Payment = OneOf<Card, Upi>;

const byCard: Payment = { cardNumber: "4111", cvv: "123" };
const byUpi: Payment = { upiId: "asha@bank" };
// @ts-expect-error both methods at once
const both: Payment = { cardNumber: "4111", cvv: "123", upiId: "asha@bank" };
// @ts-expect-error neither method
const neither: Payment = {};
// @ts-expect-error a card needs the cvv as well
const partial: Payment = { cardNumber: "4111" };

type Lookup = RequireAtLeastOne<{ id: number; email: string; phone: string }>;

function find(query: Lookup): string {
  return Object.keys(query).join(",");
}

find({ id: 1 });
find({ email: "a@b.c", phone: "123" });
// @ts-expect-error at least one key is required
find({});
// @ts-expect-error unknown keys are still rejected
find({ name: "x" });
// @ts-expect-error a present key must keep its type
find({ id: "one" });`,
          hints: [
            "`OneOf`: each side of the union is its own shape intersected with the **other** shape's keys typed as optional `never`: `Exclude<keyof B, keyof A>` gives the keys to forbid.",
            "`RequireAtLeastOne`: map over the keys, and for each key `K` build `Required<Pick<T, K>> & Partial<Omit<T, K>>`. Use `-?` on the mapped type so the result members are not optional, then index with `[keyof T]` to union them.",
            "The result for `RequireAtLeastOne<{ a: 1; b: 2 }>` is `({ a: 1 } & { b?: 2 }) | ({ b: 2 } & { a?: 1 })`.",
          ],
          solution: `type OneOf<A, B> =
  | (A & { [K in Exclude<keyof B, keyof A>]?: never })
  | (B & { [K in Exclude<keyof A, keyof B>]?: never });

type RequireAtLeastOne<T> = {
  [K in keyof T]-?: Required<Pick<T, K>> & Partial<Omit<T, K>>;
}[keyof T];

// ---- checks: do not edit ----
type Card = { cardNumber: string; cvv: string };
type Upi = { upiId: string };
type Payment = OneOf<Card, Upi>;

const byCard: Payment = { cardNumber: "4111", cvv: "123" };
const byUpi: Payment = { upiId: "asha@bank" };
// @ts-expect-error both methods at once
const both: Payment = { cardNumber: "4111", cvv: "123", upiId: "asha@bank" };
// @ts-expect-error neither method
const neither: Payment = {};
// @ts-expect-error a card needs the cvv as well
const partial: Payment = { cardNumber: "4111" };

type Lookup = RequireAtLeastOne<{ id: number; email: string; phone: string }>;

function find(query: Lookup): string {
  return Object.keys(query).join(",");
}

find({ id: 1 });
find({ email: "a@b.c", phone: "123" });
// @ts-expect-error at least one key is required
find({});
// @ts-expect-error unknown keys are still rejected
find({ name: "x" });
// @ts-expect-error a present key must keep its type
find({ id: "one" });`,
          explain: "`?: never` makes a key **present only as `undefined`**, so supplying any real value is an error: that is how an inclusive union becomes exclusive. `RequireAtLeastOne` builds one union member per key, each demanding its own key, and an object satisfies the union if it matches any member, so the more keys it carries the more members it matches. `-?` is needed so that indexing the mapped type does not add `undefined`.",
        },
      ],
      interview: [
        {
          q: "What is a distributive conditional type and how do you opt out?",
          a: "A conditional type whose checked type is a naked type parameter is applied to each member of a union separately, and the results are unioned. `Exclude<T, U>` relies on it. To opt out, wrap both sides in a tuple: `[T] extends [U]` checks the union as one type. It also matters for `never`: a distributive conditional over `never` returns `never`, which is why `IsNever` must be non-distributive.",
        },
        {
          q: "How does UnionToIntersection work?",
          a: "It distributes the union into function types `(arg: U) => void`, then infers a single parameter type from that union of functions. Parameter positions are contravariant, so TypeScript infers the **intersection** of the candidates. The same trick on return types (overloads) is the basis of the fragile `UnionToTuple`, whose order is an implementation detail and must not be relied on.",
        },
        {
          q: "Why does a type-testing library need `Equal` instead of `extends`?",
          a: "`A extends B` is assignability, which is satisfied by `any`, by subtypes, and by structurally compatible but different shapes. The `Equal` trick compares two generic function types, forcing the compiler to demand identical types. It tells `{a: 1} & {b: 2}` from `{a: 1; b: 2}`, `any` from `unknown`, and readonly from mutable. It is a well-known idiom rather than a documented API, so wrap it in one helper and let tests use that.",
        },
      ],
    },
    {
      id: "typed-query-builder",
      title: "Capstone: a typed query builder",
      summary: "Build from(table).select().where().orderBy() so that columns, value types and result rows are all checked by the compiler, in four steps with a growing test suite.",
      minutes: 60,
      theory: [
        {
          type: "p",
          text: "A query builder is the textbook case for advanced types: strings like `\"name\"` and `\"age\"` are everywhere, and every typo or wrong value type is a runtime SQL error. If the builder is **generic over the schema**, the compiler can know which tables and columns exist, what type each column has, and what a query returns. Libraries such as Kysely and Drizzle are built on exactly these ideas.",
        },
        {
          type: "h",
          text: "Carry the shape in a type parameter",
        },
        {
          type: "p",
          text: "The builder is an **immutable chain**: each method returns a new `Query`, and the return type says how the query changed. `select(\"id\", \"name\")` returns `Query<Row, Pick<Row, \"id\" | \"name\">>`: the same table row, but a narrower **result** type. The result parameter is a *phantom* type: no field holds it, it only travels through the method signatures until `run()` hands it out.",
        },
        {
          type: "code",
          label: "a phantom Result type",
          code: `// The Result type parameter never appears in a value. It only exists in method signatures,
// where select() replaces it, so the row type flows from the builder to run().
class Query<Row, Result = Row> {
  select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>> { /* ... */ }
  run(rows: Row[]): Result[] { /* ... */ }
}`,
        },
        {
          type: "h",
          text: "Generic methods that look at their arguments",
        },
        {
          type: "p",
          text: "A type parameter constrained to `keyof Row & string` is inferred as the **literal** the caller wrote, because the constraint is a union of string literals. Later parameters can then depend on it: the value of `where(column, op, value)` has type `Row[C]`, so `where(\"age\", \">\", \"18\")` fails on the third argument, not the first.",
        },
        {
          type: "code",
          label: "dependent parameters",
          code: `// Generic method: C is inferred from the string literals the caller passes
function select<Row, C extends keyof Row & string>(...columns: C[]): Pick<Row, C>[];

// where(): the second parameter's type depends on the first argument
function where<Row, C extends keyof Row & string>(column: C, op: Operator, value: Row[C]): void;
//   where("age", ">", 18)   // C = "age",   value: number
//   where("name", "=", 18)  // C = "name",  value: string, error`,
        },
        {
          type: "h",
          text: "Renaming columns with a mapped type",
        },
        {
          type: "p",
          text: "`selectAs({ userName: \"name\" })` takes an object whose **values** are columns. Infer that object as a generic `Aliases extends Record<string, keyof Row>` (the constraint keeps the values as literals), and build the result type with a mapped type that looks each alias up in the row.",
        },
        {
          type: "code",
          label: "aliases",
          code: `// Mapped type over the alias map: { userName: "name" } becomes { userName: Row["name"] }
type Aliased<Row, Aliases extends Record<string, keyof Row>> = {
  [Alias in keyof Aliases]: Row[Aliases[Alias]];
};`,
        },
        {
          type: "h",
          text: "Design rules for builders",
        },
        {
          type: "list",
          items: [
            "**Constrain with `keyof Row & string`** so that a typo is an error and the inferred argument is a literal, not `string`.",
            "**Keep runtime state simple** (plain arrays of strings and values) and put the cleverness in the signatures. Public signatures are typed precisely; the few `as` casts live in the private implementation.",
            "**Immutable steps**: each call returns a new object, so a half-built query can be reused (`base.limit(10)` and `base.limit(20)`) and the types never lie about a shared mutable state.",
            "Prefer **one generic signature** to a pile of overloads: error messages stay readable.",
          ],
        },
        {
          type: "warn",
          text: "A test that only calls the happy path does not prove your types. A loosely typed builder (`string`, `unknown`) passes every runtime test. The proof is the **negative test**: a line that must *not* compile, marked with `// @ts-expect-error`. If the types are loosened later, the directive becomes unused (`TS2578`) and the test suite fails.",
        },
        {
          type: "tip",
          text: "Use `Equal<typeof rows, { id: number; name: string }[]>` for results too. A wrong shape that is merely assignable (for example a result with an extra property) still passes an `extends` check, and only an exact comparison catches it.",
        },
      ],
      example: {
        title: "A small typed builder: select and where",
        code: `type Schema = {
  users: { id: number; name: string; age: number };
  orders: { id: number; userId: number; total: number };
};
type Operator = "=" | "!=";

class Query<Row extends Record<string, unknown>, Result = Row> {
  private readonly table: string;
  private readonly columns: string[];
  private readonly filters: { sql: string; test: (row: Row) => boolean }[];

  constructor(table: string, columns: string[] = [], filters: { sql: string; test: (row: Row) => boolean }[] = []) {
    this.table = table;
    this.columns = columns;
    this.filters = filters;
  }

  select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>> {
    return new Query<Row, Pick<Row, C>>(this.table, columns, this.filters);
  }

  where<C extends keyof Row & string>(column: C, op: Operator, value: Row[C]): Query<Row, Result> {
    const text = typeof value === "string" ? \`'\${value}'\` : String(value);
    const test = (row: Row) => (op === "=" ? row[column] === value : row[column] !== value);
    return new Query<Row, Result>(this.table, this.columns, [...this.filters, { sql: \`\${column} \${op} \${text}\`, test }]);
  }

  toSql(): string {
    const list = this.columns.length === 0 ? "*" : this.columns.join(", ");
    const where = this.filters.length === 0 ? "" : \` WHERE \${this.filters.map((f) => f.sql).join(" AND ")}\`;
    return \`SELECT \${list} FROM \${this.table}\${where}\`;
  }

  run(rows: Row[]): Result[] {
    const kept = rows.filter((row) => this.filters.every((f) => f.test(row)));
    if (this.columns.length === 0) return kept as unknown as Result[];
    return kept.map((row) => Object.fromEntries(this.columns.map((c) => [c, row[c]]))) as Result[];
  }
}

function from<T extends keyof Schema>(table: T): Query<Schema[T]> {
  return new Query<Schema[T]>(table);
}

const users: Schema["users"][] = [
  { id: 1, name: "Asha", age: 31 },
  { id: 2, name: "Ravi", age: 17 },
];

const query = from("users").select("id", "name").where("age", "!=", 17);
console.log(query.toSql());
console.log(query.run(users));

const names: string[] = query.run(users).map((row) => row.name); // row is { id: number; name: string }
console.log(names);

// @ts-expect-error age was not selected, so it is not on the result row
query.run(users).map((row) => row.age);
// @ts-expect-error age is a number
from("users").where("age", "=", "31");
// @ts-expect-error there is no payments table
from("payments");`,
        output: `SELECT id, name FROM users WHERE age != 17
[ { id: 1, name: 'Asha' } ]
[ 'Asha' ]`,
        notes: [
          "The class has no parameter properties (they are not erasable syntax and do not run under `node main.ts`): fields are declared and assigned in the constructor.",
          "`Result` is only used in method signatures. `select` changes it, `where` keeps it, and `run` returns `Result[]`, which is why `row.name` is a `string` but `row.age` is a compile error even though the object has an `age` at runtime.",
          "`run` needs two casts. The implementation cannot prove that `Object.fromEntries` produced a `Pick<Row, C>`; the guarantee lives in the public signatures, which is where you want it.",
        ],
      },
      challenges: [
        {
          id: "step-1-select",
          title: "Step 1: from and select narrow the result",
          task: "The runtime already works, but every type is loose (`string`, `Record<string, unknown>`). Make `from` accept only tables of `Schema`, make `Query` generic over the row and result types, and make `select` accept only real columns and narrow the result rows to them. Write the types, not new runtime code.",
          check: "test",
          starterErrors: ["TS2344", "TS2578"],
          starter: `export type Schema = {
  users: { id: number; name: string; email: string; age: number; active: boolean };
  orders: { id: number; userId: number; total: number; status: string };
};

export type TableName = keyof Schema;
type Operator = "=" | "!=" | ">" | "<" | ">=" | "<=";
type Direction = "asc" | "desc";
type Literal = string | number | boolean;

type Condition = { column: string; op: Operator; value: Literal };
type Ordering = { column: string; direction: Direction };
type State = {
  table: string;
  columns: [source: string, alias: string][];
  conditions: Condition[];
  ordering: Ordering[];
  limit?: number;
};

function literal(value: Literal): string {
  return typeof value === "string" ? \`'\${value.replaceAll("'", "''")}'\` : String(value);
}

function matches(actual: unknown, { op, value }: Condition): boolean {
  const left = actual as Literal;
  switch (op) {
    case "=": return left === value;
    case "!=": return left !== value;
    case ">": return left > value;
    case "<": return left < value;
    case ">=": return left >= value;
    case "<=": return left <= value;
  }
}

export class Query {
  private readonly state: State;

  constructor(state: State) {
    this.state = state;
  }

  // TODO: only accept real columns, and narrow the result rows to the selected ones
  select(...columns: string[]): Query {
    return new Query({ ...this.state, columns: columns.map((column) => [column, column]) });
  }

  toSql(): string {
    const { table, columns, conditions, ordering, limit } = this.state;
    const list = columns.length === 0
      ? "*"
      : columns.map(([source, alias]) => (source === alias ? source : \`\${source} AS \${alias}\`)).join(", ");
    let sql = \`SELECT \${list} FROM \${table}\`;
    if (conditions.length > 0) {
      sql += \` WHERE \${conditions.map((c) => \`\${c.column} \${c.op} \${literal(c.value)}\`).join(" AND ")}\`;
    }
    if (ordering.length > 0) {
      sql += \` ORDER BY \${ordering.map((o) => \`\${o.column} \${o.direction.toUpperCase()}\`).join(", ")}\`;
    }
    if (limit !== undefined) sql += \` LIMIT \${limit}\`;
    return sql;
  }

  // TODO: the rows are the table's rows, and the result rows only have the selected columns
  run(rows: Record<string, unknown>[]): Record<string, unknown>[] {
    const { columns, conditions, ordering, limit } = this.state;
    const kept = rows.filter((row) => conditions.every((condition) => matches(row[condition.column], condition)));
    const projected: Record<string, unknown>[] = columns.length === 0
      ? kept
      : kept.map((row) => Object.fromEntries(columns.map(([source, alias]) => [alias, row[source]])));
    const sorted = [...projected].sort((a, b) => {
      for (const { column, direction } of ordering) {
        const left = a[column] as Literal;
        const right = b[column] as Literal;
        if (left === right) continue;
        return (left < right ? -1 : 1) * (direction === "asc" ? 1 : -1);
      }
      return 0;
    });
    return (limit === undefined ? sorted : sorted.slice(0, limit)) ;
  }
}

// TODO: only known tables
export function from(table: string): Query {
  return new Query({ table, columns: [], conditions: [], ordering: [] });
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { from, type Schema } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
const proven = <T extends true>(): T | undefined => undefined;

const users: Schema["users"][] = [
  { id: 1, name: "Asha", email: "asha@example.com", age: 31, active: true },
  { id: 2, name: "Ravi", email: "ravi@example.com", age: 17, active: true },
  { id: 3, name: "Meera", email: "meera@example.com", age: 45, active: false },
  { id: 4, name: "Kabir", email: "kabir@example.com", age: 28, active: true },
];

test("step 1: select builds SQL", () => {
  assert.equal(from("users").toSql(), "SELECT * FROM users");
  assert.equal(from("orders").select("id", "total").toSql(), "SELECT id, total FROM orders");
});

test("step 1: run keeps only the selected columns", () => {
  assert.deepEqual(from("users").select("id", "name").run(users).slice(0, 2), [
    { id: 1, name: "Asha" },
    { id: 2, name: "Ravi" },
  ]);
});

test("step 1: the result rows are narrowed to the selected columns", () => {
  const rows = from("users").select("id", "name").run(users);
  assert.equal(proven<Expect<Equal<typeof rows, { id: number; name: string }[]>>>(), undefined);
  assert.equal(rows[0].name, "Asha");
  // @ts-expect-error email was not selected
  rows[0].email;
});

test("step 1: unknown tables and columns are compile errors", () => {
  // @ts-expect-error there is no payments table
  from("payments");
  // @ts-expect-error users has no column called nope
  from("users").select("id", "nope");
  // @ts-expect-error orders has no name column
  from("orders").select("name");
});`,
          hints: [
            "`Query` becomes `class Query<Row extends Record<string, unknown>, Result = Row>`. `run` takes `Row[]` and returns `Result[]`.",
            "`select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>>`.",
            "`from<T extends TableName>(table: T): Query<Schema[T]>`: look the row type up in the schema. Add one `as Result[]` in `run`, since the projection is built dynamically.",
          ],
          solution: `export type Schema = {
  users: { id: number; name: string; email: string; age: number; active: boolean };
  orders: { id: number; userId: number; total: number; status: string };
};

export type TableName = keyof Schema;
type Operator = "=" | "!=" | ">" | "<" | ">=" | "<=";
type Direction = "asc" | "desc";
type Literal = string | number | boolean;

type Condition = { column: string; op: Operator; value: Literal };
type Ordering = { column: string; direction: Direction };
type State = {
  table: string;
  columns: [source: string, alias: string][];
  conditions: Condition[];
  ordering: Ordering[];
  limit?: number;
};

function literal(value: Literal): string {
  return typeof value === "string" ? \`'\${value.replaceAll("'", "''")}'\` : String(value);
}

function matches(actual: unknown, { op, value }: Condition): boolean {
  const left = actual as Literal;
  switch (op) {
    case "=": return left === value;
    case "!=": return left !== value;
    case ">": return left > value;
    case "<": return left < value;
    case ">=": return left >= value;
    case "<=": return left <= value;
  }
}

export class Query<Row extends Record<string, unknown>, Result = Row> {
  private readonly state: State;

  constructor(state: State) {
    this.state = state;
  }

  select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>> {
    return new Query({ ...this.state, columns: columns.map((column) => [column, column]) });
  }

  toSql(): string {
    const { table, columns, conditions, ordering, limit } = this.state;
    const list = columns.length === 0
      ? "*"
      : columns.map(([source, alias]) => (source === alias ? source : \`\${source} AS \${alias}\`)).join(", ");
    let sql = \`SELECT \${list} FROM \${table}\`;
    if (conditions.length > 0) {
      sql += \` WHERE \${conditions.map((c) => \`\${c.column} \${c.op} \${literal(c.value)}\`).join(" AND ")}\`;
    }
    if (ordering.length > 0) {
      sql += \` ORDER BY \${ordering.map((o) => \`\${o.column} \${o.direction.toUpperCase()}\`).join(", ")}\`;
    }
    if (limit !== undefined) sql += \` LIMIT \${limit}\`;
    return sql;
  }

  run(rows: Row[]): Result[] {
    const { columns, conditions, ordering, limit } = this.state;
    const kept = rows.filter((row) => conditions.every((condition) => matches(row[condition.column], condition)));
    const projected: Record<string, unknown>[] = columns.length === 0
      ? kept
      : kept.map((row) => Object.fromEntries(columns.map(([source, alias]) => [alias, row[source]])));
    const sorted = [...projected].sort((a, b) => {
      for (const { column, direction } of ordering) {
        const left = a[column] as Literal;
        const right = b[column] as Literal;
        if (left === right) continue;
        return (left < right ? -1 : 1) * (direction === "asc" ? 1 : -1);
      }
      return 0;
    });
    return (limit === undefined ? sorted : sorted.slice(0, limit)) as Result[];
  }
}

export function from<T extends TableName>(table: T): Query<Schema[T]> {
  return new Query<Schema[T]>({ table, columns: [], conditions: [], ordering: [] });
}`,
          explain: "Three small changes turn a stringly-typed class into a checked one: a table name is constrained to `keyof Schema`, a row type is looked up with `Schema[T]`, and `select` replaces the phantom `Result` with a `Pick` of the chosen columns. Nothing changed at runtime, which is the point: the type layer is independent of the code it describes.",
        },
        {
          id: "step-2-where",
          title: "Step 2: where checks column and value",
          task: "`where(column, op, value)` accepts anything. Make the column a real column of the table, the operator one of `Operator`, and the value the **type of that column**. The step 1 tests still apply, with new ones added.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export type Schema = {
  users: { id: number; name: string; email: string; age: number; active: boolean };
  orders: { id: number; userId: number; total: number; status: string };
};

export type TableName = keyof Schema;
type Operator = "=" | "!=" | ">" | "<" | ">=" | "<=";
type Direction = "asc" | "desc";
type Literal = string | number | boolean;

type Condition = { column: string; op: Operator; value: Literal };
type Ordering = { column: string; direction: Direction };
type State = {
  table: string;
  columns: [source: string, alias: string][];
  conditions: Condition[];
  ordering: Ordering[];
  limit?: number;
};

function literal(value: Literal): string {
  return typeof value === "string" ? \`'\${value.replaceAll("'", "''")}'\` : String(value);
}

function matches(actual: unknown, { op, value }: Condition): boolean {
  const left = actual as Literal;
  switch (op) {
    case "=": return left === value;
    case "!=": return left !== value;
    case ">": return left > value;
    case "<": return left < value;
    case ">=": return left >= value;
    case "<=": return left <= value;
  }
}

export class Query<Row extends Record<string, unknown>, Result = Row> {
  private readonly state: State;

  constructor(state: State) {
    this.state = state;
  }

  select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>> {
    return new Query({ ...this.state, columns: columns.map((column) => [column, column]) });
  }

  // TODO: the column must exist and the value must have that column's type
  where(column: string, op: string, value: unknown): Query<Row, Result> {
    return new Query({ ...this.state, conditions: [...this.state.conditions, { column, op: op as Operator, value: value as Literal }] });
  }

  toSql(): string {
    const { table, columns, conditions, ordering, limit } = this.state;
    const list = columns.length === 0
      ? "*"
      : columns.map(([source, alias]) => (source === alias ? source : \`\${source} AS \${alias}\`)).join(", ");
    let sql = \`SELECT \${list} FROM \${table}\`;
    if (conditions.length > 0) {
      sql += \` WHERE \${conditions.map((c) => \`\${c.column} \${c.op} \${literal(c.value)}\`).join(" AND ")}\`;
    }
    if (ordering.length > 0) {
      sql += \` ORDER BY \${ordering.map((o) => \`\${o.column} \${o.direction.toUpperCase()}\`).join(", ")}\`;
    }
    if (limit !== undefined) sql += \` LIMIT \${limit}\`;
    return sql;
  }

  run(rows: Row[]): Result[] {
    const { columns, conditions, ordering, limit } = this.state;
    const kept = rows.filter((row) => conditions.every((condition) => matches(row[condition.column], condition)));
    const projected: Record<string, unknown>[] = columns.length === 0
      ? kept
      : kept.map((row) => Object.fromEntries(columns.map(([source, alias]) => [alias, row[source]])));
    const sorted = [...projected].sort((a, b) => {
      for (const { column, direction } of ordering) {
        const left = a[column] as Literal;
        const right = b[column] as Literal;
        if (left === right) continue;
        return (left < right ? -1 : 1) * (direction === "asc" ? 1 : -1);
      }
      return 0;
    });
    return (limit === undefined ? sorted : sorted.slice(0, limit)) as Result[];
  }
}

export function from<T extends TableName>(table: T): Query<Schema[T]> {
  return new Query<Schema[T]>({ table, columns: [], conditions: [], ordering: [] });
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { from, type Schema } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
const proven = <T extends true>(): T | undefined => undefined;

const users: Schema["users"][] = [
  { id: 1, name: "Asha", email: "asha@example.com", age: 31, active: true },
  { id: 2, name: "Ravi", email: "ravi@example.com", age: 17, active: true },
  { id: 3, name: "Meera", email: "meera@example.com", age: 45, active: false },
  { id: 4, name: "Kabir", email: "kabir@example.com", age: 28, active: true },
];

test("step 1: select builds SQL", () => {
  assert.equal(from("users").toSql(), "SELECT * FROM users");
  assert.equal(from("orders").select("id", "total").toSql(), "SELECT id, total FROM orders");
});

test("step 1: run keeps only the selected columns", () => {
  assert.deepEqual(from("users").select("id", "name").run(users).slice(0, 2), [
    { id: 1, name: "Asha" },
    { id: 2, name: "Ravi" },
  ]);
});

test("step 1: the result rows are narrowed to the selected columns", () => {
  const rows = from("users").select("id", "name").run(users);
  assert.equal(proven<Expect<Equal<typeof rows, { id: number; name: string }[]>>>(), undefined);
  assert.equal(rows[0].name, "Asha");
  // @ts-expect-error email was not selected
  rows[0].email;
});

test("step 1: unknown tables and columns are compile errors", () => {
  // @ts-expect-error there is no payments table
  from("payments");
  // @ts-expect-error users has no column called nope
  from("users").select("id", "nope");
  // @ts-expect-error orders has no name column
  from("orders").select("name");
});

test("step 2: where builds a WHERE clause with quoting", () => {
  assert.equal(
    from("users").select("id").where("age", ">", 18).where("active", "=", true).toSql(),
    "SELECT id FROM users WHERE age > 18 AND active = true",
  );
  assert.equal(from("users").where("name", "=", "O'Brien").toSql(), "SELECT * FROM users WHERE name = 'O''Brien'");
});

test("step 2: run filters the rows", () => {
  const adults = from("users").select("name").where("age", ">=", 18).where("active", "=", true).run(users);
  assert.deepEqual(adults, [{ name: "Asha" }, { name: "Kabir" }]);
});

test("step 2: where is checked against the schema", () => {
  // @ts-expect-error users has no column called salary
  from("users").where("salary", ">", 1000);
  // @ts-expect-error age is a number, not a string
  from("users").where("age", ">", "18");
  // @ts-expect-error active is a boolean
  from("users").where("active", "=", "yes");
  // @ts-expect-error "~" is not an operator
  from("users").where("age", "~", 1);
  // @ts-expect-error status is a string column of orders, not of users
  from("users").where("status", "=", "paid");
});`,
          hints: [
            "A second type parameter, `C extends keyof Row & string`, names the column.",
            "The value parameter is `Row[C]`. Because `C` is inferred from the first argument, the third argument is checked against that column's type.",
            "Inside, `value as Literal` satisfies the condition type: the signature guarantees it is a string, number or boolean.",
          ],
          solution: `export type Schema = {
  users: { id: number; name: string; email: string; age: number; active: boolean };
  orders: { id: number; userId: number; total: number; status: string };
};

export type TableName = keyof Schema;
type Operator = "=" | "!=" | ">" | "<" | ">=" | "<=";
type Direction = "asc" | "desc";
type Literal = string | number | boolean;

type Condition = { column: string; op: Operator; value: Literal };
type Ordering = { column: string; direction: Direction };
type State = {
  table: string;
  columns: [source: string, alias: string][];
  conditions: Condition[];
  ordering: Ordering[];
  limit?: number;
};

function literal(value: Literal): string {
  return typeof value === "string" ? \`'\${value.replaceAll("'", "''")}'\` : String(value);
}

function matches(actual: unknown, { op, value }: Condition): boolean {
  const left = actual as Literal;
  switch (op) {
    case "=": return left === value;
    case "!=": return left !== value;
    case ">": return left > value;
    case "<": return left < value;
    case ">=": return left >= value;
    case "<=": return left <= value;
  }
}

export class Query<Row extends Record<string, unknown>, Result = Row> {
  private readonly state: State;

  constructor(state: State) {
    this.state = state;
  }

  select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>> {
    return new Query({ ...this.state, columns: columns.map((column) => [column, column]) });
  }

  where<C extends keyof Row & string>(column: C, op: Operator, value: Row[C]): Query<Row, Result> {
    return new Query({ ...this.state, conditions: [...this.state.conditions, { column, op, value: value as Literal }] });
  }

  toSql(): string {
    const { table, columns, conditions, ordering, limit } = this.state;
    const list = columns.length === 0
      ? "*"
      : columns.map(([source, alias]) => (source === alias ? source : \`\${source} AS \${alias}\`)).join(", ");
    let sql = \`SELECT \${list} FROM \${table}\`;
    if (conditions.length > 0) {
      sql += \` WHERE \${conditions.map((c) => \`\${c.column} \${c.op} \${literal(c.value)}\`).join(" AND ")}\`;
    }
    if (ordering.length > 0) {
      sql += \` ORDER BY \${ordering.map((o) => \`\${o.column} \${o.direction.toUpperCase()}\`).join(", ")}\`;
    }
    if (limit !== undefined) sql += \` LIMIT \${limit}\`;
    return sql;
  }

  run(rows: Row[]): Result[] {
    const { columns, conditions, ordering, limit } = this.state;
    const kept = rows.filter((row) => conditions.every((condition) => matches(row[condition.column], condition)));
    const projected: Record<string, unknown>[] = columns.length === 0
      ? kept
      : kept.map((row) => Object.fromEntries(columns.map(([source, alias]) => [alias, row[source]])));
    const sorted = [...projected].sort((a, b) => {
      for (const { column, direction } of ordering) {
        const left = a[column] as Literal;
        const right = b[column] as Literal;
        if (left === right) continue;
        return (left < right ? -1 : 1) * (direction === "asc" ? 1 : -1);
      }
      return 0;
    });
    return (limit === undefined ? sorted : sorted.slice(0, limit)) as Result[];
  }
}

export function from<T extends TableName>(table: T): Query<Schema[T]> {
  return new Query<Schema[T]>({ table, columns: [], conditions: [], ordering: [] });
}`,
          explain: "`Row[C]` is an indexed access type that depends on the *first* argument's inferred literal, so the compiler checks the arguments left to right and reports the wrong value type on the value, not on the column. The operator is a closed union, which gives autocomplete for free.",
        },
        {
          id: "step-3-order-limit",
          title: "Step 3: orderBy and limit",
          task: "`orderBy` accepts any string and any direction. Allow only the **selected columns** (the keys of the current `Result` type) and the directions `\"asc\"` and `\"desc\"`. Selecting fewer columns must narrow what you may order by.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export type Schema = {
  users: { id: number; name: string; email: string; age: number; active: boolean };
  orders: { id: number; userId: number; total: number; status: string };
};

export type TableName = keyof Schema;
type Operator = "=" | "!=" | ">" | "<" | ">=" | "<=";
type Direction = "asc" | "desc";
type Literal = string | number | boolean;

type Condition = { column: string; op: Operator; value: Literal };
type Ordering = { column: string; direction: Direction };
type State = {
  table: string;
  columns: [source: string, alias: string][];
  conditions: Condition[];
  ordering: Ordering[];
  limit?: number;
};

function literal(value: Literal): string {
  return typeof value === "string" ? \`'\${value.replaceAll("'", "''")}'\` : String(value);
}

function matches(actual: unknown, { op, value }: Condition): boolean {
  const left = actual as Literal;
  switch (op) {
    case "=": return left === value;
    case "!=": return left !== value;
    case ">": return left > value;
    case "<": return left < value;
    case ">=": return left >= value;
    case "<=": return left <= value;
  }
}

export class Query<Row extends Record<string, unknown>, Result = Row> {
  private readonly state: State;

  constructor(state: State) {
    this.state = state;
  }

  select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>> {
    return new Query({ ...this.state, columns: columns.map((column) => [column, column]) });
  }

  where<C extends keyof Row & string>(column: C, op: Operator, value: Row[C]): Query<Row, Result> {
    return new Query({ ...this.state, conditions: [...this.state.conditions, { column, op, value: value as Literal }] });
  }

  // TODO: only the selected (output) columns may be used, and the direction is "asc" or "desc"
  orderBy(column: string, direction: string = "asc"): Query<Row, Result> {
    return new Query({ ...this.state, ordering: [...this.state.ordering, { column, direction: direction as Direction }] });
  }

  limit(count: number): Query<Row, Result> {
    return new Query({ ...this.state, limit: count });
  }

  toSql(): string {
    const { table, columns, conditions, ordering, limit } = this.state;
    const list = columns.length === 0
      ? "*"
      : columns.map(([source, alias]) => (source === alias ? source : \`\${source} AS \${alias}\`)).join(", ");
    let sql = \`SELECT \${list} FROM \${table}\`;
    if (conditions.length > 0) {
      sql += \` WHERE \${conditions.map((c) => \`\${c.column} \${c.op} \${literal(c.value)}\`).join(" AND ")}\`;
    }
    if (ordering.length > 0) {
      sql += \` ORDER BY \${ordering.map((o) => \`\${o.column} \${o.direction.toUpperCase()}\`).join(", ")}\`;
    }
    if (limit !== undefined) sql += \` LIMIT \${limit}\`;
    return sql;
  }

  run(rows: Row[]): Result[] {
    const { columns, conditions, ordering, limit } = this.state;
    const kept = rows.filter((row) => conditions.every((condition) => matches(row[condition.column], condition)));
    const projected: Record<string, unknown>[] = columns.length === 0
      ? kept
      : kept.map((row) => Object.fromEntries(columns.map(([source, alias]) => [alias, row[source]])));
    const sorted = [...projected].sort((a, b) => {
      for (const { column, direction } of ordering) {
        const left = a[column] as Literal;
        const right = b[column] as Literal;
        if (left === right) continue;
        return (left < right ? -1 : 1) * (direction === "asc" ? 1 : -1);
      }
      return 0;
    });
    return (limit === undefined ? sorted : sorted.slice(0, limit)) as Result[];
  }
}

export function from<T extends TableName>(table: T): Query<Schema[T]> {
  return new Query<Schema[T]>({ table, columns: [], conditions: [], ordering: [] });
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { from, type Schema } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
const proven = <T extends true>(): T | undefined => undefined;

const users: Schema["users"][] = [
  { id: 1, name: "Asha", email: "asha@example.com", age: 31, active: true },
  { id: 2, name: "Ravi", email: "ravi@example.com", age: 17, active: true },
  { id: 3, name: "Meera", email: "meera@example.com", age: 45, active: false },
  { id: 4, name: "Kabir", email: "kabir@example.com", age: 28, active: true },
];

test("step 1: select builds SQL", () => {
  assert.equal(from("users").toSql(), "SELECT * FROM users");
  assert.equal(from("orders").select("id", "total").toSql(), "SELECT id, total FROM orders");
});

test("step 1: run keeps only the selected columns", () => {
  assert.deepEqual(from("users").select("id", "name").run(users).slice(0, 2), [
    { id: 1, name: "Asha" },
    { id: 2, name: "Ravi" },
  ]);
});

test("step 1: the result rows are narrowed to the selected columns", () => {
  const rows = from("users").select("id", "name").run(users);
  assert.equal(proven<Expect<Equal<typeof rows, { id: number; name: string }[]>>>(), undefined);
  assert.equal(rows[0].name, "Asha");
  // @ts-expect-error email was not selected
  rows[0].email;
});

test("step 1: unknown tables and columns are compile errors", () => {
  // @ts-expect-error there is no payments table
  from("payments");
  // @ts-expect-error users has no column called nope
  from("users").select("id", "nope");
  // @ts-expect-error orders has no name column
  from("orders").select("name");
});

test("step 2: where builds a WHERE clause with quoting", () => {
  assert.equal(
    from("users").select("id").where("age", ">", 18).where("active", "=", true).toSql(),
    "SELECT id FROM users WHERE age > 18 AND active = true",
  );
  assert.equal(from("users").where("name", "=", "O'Brien").toSql(), "SELECT * FROM users WHERE name = 'O''Brien'");
});

test("step 2: run filters the rows", () => {
  const adults = from("users").select("name").where("age", ">=", 18).where("active", "=", true).run(users);
  assert.deepEqual(adults, [{ name: "Asha" }, { name: "Kabir" }]);
});

test("step 2: where is checked against the schema", () => {
  // @ts-expect-error users has no column called salary
  from("users").where("salary", ">", 1000);
  // @ts-expect-error age is a number, not a string
  from("users").where("age", ">", "18");
  // @ts-expect-error active is a boolean
  from("users").where("active", "=", "yes");
  // @ts-expect-error "~" is not an operator
  from("users").where("age", "~", 1);
  // @ts-expect-error status is a string column of orders, not of users
  from("users").where("status", "=", "paid");
});

test("step 3: orderBy and limit", () => {
  assert.equal(
    from("users").select("id", "name").orderBy("name", "desc").limit(2).toSql(),
    "SELECT id, name FROM users ORDER BY name DESC LIMIT 2",
  );
  assert.equal(from("users").orderBy("age").toSql(), "SELECT * FROM users ORDER BY age ASC");
  assert.equal(
    from("orders").orderBy("status").orderBy("total", "desc").toSql(),
    "SELECT * FROM orders ORDER BY status ASC, total DESC",
  );
});

test("step 3: run sorts and limits", () => {
  const oldestTwo = from("users").select("name", "age").orderBy("age", "desc").limit(2).run(users);
  assert.deepEqual(oldestTwo, [{ name: "Meera", age: 45 }, { name: "Asha", age: 31 }]);
  assert.deepEqual(from("users").select("name").orderBy("name").run(users).map((row) => row.name), ["Asha", "Kabir", "Meera", "Ravi"]);
});

test("step 3: queries are immutable", () => {
  const base = from("users").select("id");
  const limited = base.limit(1);
  assert.equal(base.toSql(), "SELECT id FROM users");
  assert.equal(limited.toSql(), "SELECT id FROM users LIMIT 1");
});

test("step 3: orderBy only accepts selected columns", () => {
  from("users").select("id", "age").orderBy("age");
  // @ts-expect-error name is not part of the result
  from("users").select("id", "age").orderBy("name");
  // @ts-expect-error "up" is not a direction
  from("users").orderBy("age", "up");
  // @ts-expect-error nope is not a column
  from("users").orderBy("nope");
});`,
          hints: [
            "The columns you may order by are exactly the keys of `Result`: `keyof Result & string`.",
            "The direction parameter is `Direction`, with the default value `\"asc\"`.",
            "With no `select`, `Result` is the whole row, so every column is allowed; after `select(\"id\", \"age\")` only those two are.",
          ],
          solution: `export type Schema = {
  users: { id: number; name: string; email: string; age: number; active: boolean };
  orders: { id: number; userId: number; total: number; status: string };
};

export type TableName = keyof Schema;
type Operator = "=" | "!=" | ">" | "<" | ">=" | "<=";
type Direction = "asc" | "desc";
type Literal = string | number | boolean;

type Condition = { column: string; op: Operator; value: Literal };
type Ordering = { column: string; direction: Direction };
type State = {
  table: string;
  columns: [source: string, alias: string][];
  conditions: Condition[];
  ordering: Ordering[];
  limit?: number;
};

function literal(value: Literal): string {
  return typeof value === "string" ? \`'\${value.replaceAll("'", "''")}'\` : String(value);
}

function matches(actual: unknown, { op, value }: Condition): boolean {
  const left = actual as Literal;
  switch (op) {
    case "=": return left === value;
    case "!=": return left !== value;
    case ">": return left > value;
    case "<": return left < value;
    case ">=": return left >= value;
    case "<=": return left <= value;
  }
}

export class Query<Row extends Record<string, unknown>, Result = Row> {
  private readonly state: State;

  constructor(state: State) {
    this.state = state;
  }

  select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>> {
    return new Query({ ...this.state, columns: columns.map((column) => [column, column]) });
  }

  where<C extends keyof Row & string>(column: C, op: Operator, value: Row[C]): Query<Row, Result> {
    return new Query({ ...this.state, conditions: [...this.state.conditions, { column, op, value: value as Literal }] });
  }

  orderBy(column: keyof Result & string, direction: Direction = "asc"): Query<Row, Result> {
    return new Query({ ...this.state, ordering: [...this.state.ordering, { column, direction }] });
  }

  limit(count: number): Query<Row, Result> {
    return new Query({ ...this.state, limit: count });
  }

  toSql(): string {
    const { table, columns, conditions, ordering, limit } = this.state;
    const list = columns.length === 0
      ? "*"
      : columns.map(([source, alias]) => (source === alias ? source : \`\${source} AS \${alias}\`)).join(", ");
    let sql = \`SELECT \${list} FROM \${table}\`;
    if (conditions.length > 0) {
      sql += \` WHERE \${conditions.map((c) => \`\${c.column} \${c.op} \${literal(c.value)}\`).join(" AND ")}\`;
    }
    if (ordering.length > 0) {
      sql += \` ORDER BY \${ordering.map((o) => \`\${o.column} \${o.direction.toUpperCase()}\`).join(", ")}\`;
    }
    if (limit !== undefined) sql += \` LIMIT \${limit}\`;
    return sql;
  }

  run(rows: Row[]): Result[] {
    const { columns, conditions, ordering, limit } = this.state;
    const kept = rows.filter((row) => conditions.every((condition) => matches(row[condition.column], condition)));
    const projected: Record<string, unknown>[] = columns.length === 0
      ? kept
      : kept.map((row) => Object.fromEntries(columns.map(([source, alias]) => [alias, row[source]])));
    const sorted = [...projected].sort((a, b) => {
      for (const { column, direction } of ordering) {
        const left = a[column] as Literal;
        const right = b[column] as Literal;
        if (left === right) continue;
        return (left < right ? -1 : 1) * (direction === "asc" ? 1 : -1);
      }
      return 0;
    });
    return (limit === undefined ? sorted : sorted.slice(0, limit)) as Result[];
  }
}

export function from<T extends TableName>(table: T): Query<Schema[T]> {
  return new Query<Schema[T]>({ table, columns: [], conditions: [], ordering: [] });
}`,
          explain: "Typing `orderBy` against `keyof Result` rather than `keyof Row` makes the builder remember what you selected: the phantom type parameter is a running record of the query. It also sets up step 4, where `Result` has alias names instead of column names and `orderBy` follows automatically.",
        },
        {
          id: "step-4-select-as",
          title: "Step 4: selectAs with typed aliases",
          task: "Implement `selectAs({ userName: \"name\", years: \"age\" })`: it selects `name AS userName, age AS years`, the result rows have the alias properties with the types of the original columns, and `orderBy` can use the aliases (and no longer the original names). Unknown source columns are compile errors. This step needs both runtime code and types.",
          check: "test",
          starterErrors: ["TS2344", "TS2578"],
          starter: `export type Schema = {
  users: { id: number; name: string; email: string; age: number; active: boolean };
  orders: { id: number; userId: number; total: number; status: string };
};

export type TableName = keyof Schema;
type Operator = "=" | "!=" | ">" | "<" | ">=" | "<=";
type Direction = "asc" | "desc";
type Literal = string | number | boolean;

type Condition = { column: string; op: Operator; value: Literal };
type Ordering = { column: string; direction: Direction };
type State = {
  table: string;
  columns: [source: string, alias: string][];
  conditions: Condition[];
  ordering: Ordering[];
  limit?: number;
};

function literal(value: Literal): string {
  return typeof value === "string" ? \`'\${value.replaceAll("'", "''")}'\` : String(value);
}

function matches(actual: unknown, { op, value }: Condition): boolean {
  const left = actual as Literal;
  switch (op) {
    case "=": return left === value;
    case "!=": return left !== value;
    case ">": return left > value;
    case "<": return left < value;
    case ">=": return left >= value;
    case "<=": return left <= value;
  }
}

export class Query<Row extends Record<string, unknown>, Result = Row> {
  private readonly state: State;

  constructor(state: State) {
    this.state = state;
  }

  select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>> {
    return new Query({ ...this.state, columns: columns.map((column) => [column, column]) });
  }

  where<C extends keyof Row & string>(column: C, op: Operator, value: Row[C]): Query<Row, Result> {
    return new Query({ ...this.state, conditions: [...this.state.conditions, { column, op, value: value as Literal }] });
  }

  orderBy(column: keyof Result & string, direction: Direction = "asc"): Query<Row, Result> {
    return new Query({ ...this.state, ordering: [...this.state.ordering, { column, direction }] });
  }

  limit(count: number): Query<Row, Result> {
    return new Query({ ...this.state, limit: count });
  }

  // TODO: selectAs({ userName: "name" }) selects name AS userName, and the result rows have a userName property
  selectAs(aliases: Record<string, string>): Query<Row, Record<string, unknown>> {
    throw new Error("TODO: implement selectAs");
  }

  toSql(): string {
    const { table, columns, conditions, ordering, limit } = this.state;
    const list = columns.length === 0
      ? "*"
      : columns.map(([source, alias]) => (source === alias ? source : \`\${source} AS \${alias}\`)).join(", ");
    let sql = \`SELECT \${list} FROM \${table}\`;
    if (conditions.length > 0) {
      sql += \` WHERE \${conditions.map((c) => \`\${c.column} \${c.op} \${literal(c.value)}\`).join(" AND ")}\`;
    }
    if (ordering.length > 0) {
      sql += \` ORDER BY \${ordering.map((o) => \`\${o.column} \${o.direction.toUpperCase()}\`).join(", ")}\`;
    }
    if (limit !== undefined) sql += \` LIMIT \${limit}\`;
    return sql;
  }

  run(rows: Row[]): Result[] {
    const { columns, conditions, ordering, limit } = this.state;
    const kept = rows.filter((row) => conditions.every((condition) => matches(row[condition.column], condition)));
    const projected: Record<string, unknown>[] = columns.length === 0
      ? kept
      : kept.map((row) => Object.fromEntries(columns.map(([source, alias]) => [alias, row[source]])));
    const sorted = [...projected].sort((a, b) => {
      for (const { column, direction } of ordering) {
        const left = a[column] as Literal;
        const right = b[column] as Literal;
        if (left === right) continue;
        return (left < right ? -1 : 1) * (direction === "asc" ? 1 : -1);
      }
      return 0;
    });
    return (limit === undefined ? sorted : sorted.slice(0, limit)) as Result[];
  }
}

export function from<T extends TableName>(table: T): Query<Schema[T]> {
  return new Query<Schema[T]>({ table, columns: [], conditions: [], ordering: [] });
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { from, type Schema } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
const proven = <T extends true>(): T | undefined => undefined;

const users: Schema["users"][] = [
  { id: 1, name: "Asha", email: "asha@example.com", age: 31, active: true },
  { id: 2, name: "Ravi", email: "ravi@example.com", age: 17, active: true },
  { id: 3, name: "Meera", email: "meera@example.com", age: 45, active: false },
  { id: 4, name: "Kabir", email: "kabir@example.com", age: 28, active: true },
];

test("step 1: select builds SQL", () => {
  assert.equal(from("users").toSql(), "SELECT * FROM users");
  assert.equal(from("orders").select("id", "total").toSql(), "SELECT id, total FROM orders");
});

test("step 1: run keeps only the selected columns", () => {
  assert.deepEqual(from("users").select("id", "name").run(users).slice(0, 2), [
    { id: 1, name: "Asha" },
    { id: 2, name: "Ravi" },
  ]);
});

test("step 1: the result rows are narrowed to the selected columns", () => {
  const rows = from("users").select("id", "name").run(users);
  assert.equal(proven<Expect<Equal<typeof rows, { id: number; name: string }[]>>>(), undefined);
  assert.equal(rows[0].name, "Asha");
  // @ts-expect-error email was not selected
  rows[0].email;
});

test("step 1: unknown tables and columns are compile errors", () => {
  // @ts-expect-error there is no payments table
  from("payments");
  // @ts-expect-error users has no column called nope
  from("users").select("id", "nope");
  // @ts-expect-error orders has no name column
  from("orders").select("name");
});

test("step 2: where builds a WHERE clause with quoting", () => {
  assert.equal(
    from("users").select("id").where("age", ">", 18).where("active", "=", true).toSql(),
    "SELECT id FROM users WHERE age > 18 AND active = true",
  );
  assert.equal(from("users").where("name", "=", "O'Brien").toSql(), "SELECT * FROM users WHERE name = 'O''Brien'");
});

test("step 2: run filters the rows", () => {
  const adults = from("users").select("name").where("age", ">=", 18).where("active", "=", true).run(users);
  assert.deepEqual(adults, [{ name: "Asha" }, { name: "Kabir" }]);
});

test("step 2: where is checked against the schema", () => {
  // @ts-expect-error users has no column called salary
  from("users").where("salary", ">", 1000);
  // @ts-expect-error age is a number, not a string
  from("users").where("age", ">", "18");
  // @ts-expect-error active is a boolean
  from("users").where("active", "=", "yes");
  // @ts-expect-error "~" is not an operator
  from("users").where("age", "~", 1);
  // @ts-expect-error status is a string column of orders, not of users
  from("users").where("status", "=", "paid");
});

test("step 3: orderBy and limit", () => {
  assert.equal(
    from("users").select("id", "name").orderBy("name", "desc").limit(2).toSql(),
    "SELECT id, name FROM users ORDER BY name DESC LIMIT 2",
  );
  assert.equal(from("users").orderBy("age").toSql(), "SELECT * FROM users ORDER BY age ASC");
  assert.equal(
    from("orders").orderBy("status").orderBy("total", "desc").toSql(),
    "SELECT * FROM orders ORDER BY status ASC, total DESC",
  );
});

test("step 3: run sorts and limits", () => {
  const oldestTwo = from("users").select("name", "age").orderBy("age", "desc").limit(2).run(users);
  assert.deepEqual(oldestTwo, [{ name: "Meera", age: 45 }, { name: "Asha", age: 31 }]);
  assert.deepEqual(from("users").select("name").orderBy("name").run(users).map((row) => row.name), ["Asha", "Kabir", "Meera", "Ravi"]);
});

test("step 3: queries are immutable", () => {
  const base = from("users").select("id");
  const limited = base.limit(1);
  assert.equal(base.toSql(), "SELECT id FROM users");
  assert.equal(limited.toSql(), "SELECT id FROM users LIMIT 1");
});

test("step 3: orderBy only accepts selected columns", () => {
  from("users").select("id", "age").orderBy("age");
  // @ts-expect-error name is not part of the result
  from("users").select("id", "age").orderBy("name");
  // @ts-expect-error "up" is not a direction
  from("users").orderBy("age", "up");
  // @ts-expect-error nope is not a column
  from("users").orderBy("nope");
});

test("step 4: selectAs renames columns", () => {
  const query = from("users").selectAs({ userName: "name", years: "age" }).where("active", "=", true).orderBy("years", "desc");
  assert.equal(query.toSql(), "SELECT name AS userName, age AS years FROM users WHERE active = true ORDER BY years DESC");
  assert.deepEqual(query.run(users), [
    { userName: "Asha", years: 31 },
    { userName: "Kabir", years: 28 },
    { userName: "Ravi", years: 17 },
  ]);
});

test("step 4: the result type uses the aliases", () => {
  const rows = from("orders").selectAs({ orderId: "id", amount: "total" }).run([]);
  assert.equal(proven<Expect<Equal<typeof rows, { orderId: number; amount: number }[]>>>(), undefined);
  // @ts-expect-error the original column names are gone
  rows[0]?.id;
});

test("step 4: aliases are checked", () => {
  // @ts-expect-error nope is not a column of users
  from("users").selectAs({ x: "nope" });
  // @ts-expect-error after renaming, only the aliases can be ordered by
  from("users").selectAs({ userName: "name" }).orderBy("name");
});`,
          hints: [
            "The columns are stored as `[source, alias]` pairs: `Object.entries(aliases).map(([alias, source]) => [source, alias])`. Annotate the callback result as `[string, string]`.",
            "Generic over the alias map: `selectAs<Aliases extends Record<string, keyof Row & string>>(aliases: Aliases)`. The constraint keeps the values as literals like `\"name\"`.",
            "The result type is a mapped type: `{ [Alias in keyof Aliases]: Row[Aliases[Alias]] }`.",
          ],
          solution: `export type Schema = {
  users: { id: number; name: string; email: string; age: number; active: boolean };
  orders: { id: number; userId: number; total: number; status: string };
};

export type TableName = keyof Schema;
type Operator = "=" | "!=" | ">" | "<" | ">=" | "<=";
type Direction = "asc" | "desc";
type Literal = string | number | boolean;

type Condition = { column: string; op: Operator; value: Literal };
type Ordering = { column: string; direction: Direction };
type State = {
  table: string;
  columns: [source: string, alias: string][];
  conditions: Condition[];
  ordering: Ordering[];
  limit?: number;
};

function literal(value: Literal): string {
  return typeof value === "string" ? \`'\${value.replaceAll("'", "''")}'\` : String(value);
}

function matches(actual: unknown, { op, value }: Condition): boolean {
  const left = actual as Literal;
  switch (op) {
    case "=": return left === value;
    case "!=": return left !== value;
    case ">": return left > value;
    case "<": return left < value;
    case ">=": return left >= value;
    case "<=": return left <= value;
  }
}

export class Query<Row extends Record<string, unknown>, Result = Row> {
  private readonly state: State;

  constructor(state: State) {
    this.state = state;
  }

  select<C extends keyof Row & string>(...columns: C[]): Query<Row, Pick<Row, C>> {
    return new Query({ ...this.state, columns: columns.map((column) => [column, column]) });
  }

  where<C extends keyof Row & string>(column: C, op: Operator, value: Row[C]): Query<Row, Result> {
    return new Query({ ...this.state, conditions: [...this.state.conditions, { column, op, value: value as Literal }] });
  }

  orderBy(column: keyof Result & string, direction: Direction = "asc"): Query<Row, Result> {
    return new Query({ ...this.state, ordering: [...this.state.ordering, { column, direction }] });
  }

  limit(count: number): Query<Row, Result> {
    return new Query({ ...this.state, limit: count });
  }

  selectAs<Aliases extends Record<string, keyof Row & string>>(
    aliases: Aliases,
  ): Query<Row, { [Alias in keyof Aliases]: Row[Aliases[Alias]] }> {
    const columns = Object.entries(aliases).map(([alias, source]): [string, string] => [source, alias]);
    return new Query({ ...this.state, columns });
  }

  toSql(): string {
    const { table, columns, conditions, ordering, limit } = this.state;
    const list = columns.length === 0
      ? "*"
      : columns.map(([source, alias]) => (source === alias ? source : \`\${source} AS \${alias}\`)).join(", ");
    let sql = \`SELECT \${list} FROM \${table}\`;
    if (conditions.length > 0) {
      sql += \` WHERE \${conditions.map((c) => \`\${c.column} \${c.op} \${literal(c.value)}\`).join(" AND ")}\`;
    }
    if (ordering.length > 0) {
      sql += \` ORDER BY \${ordering.map((o) => \`\${o.column} \${o.direction.toUpperCase()}\`).join(", ")}\`;
    }
    if (limit !== undefined) sql += \` LIMIT \${limit}\`;
    return sql;
  }

  run(rows: Row[]): Result[] {
    const { columns, conditions, ordering, limit } = this.state;
    const kept = rows.filter((row) => conditions.every((condition) => matches(row[condition.column], condition)));
    const projected: Record<string, unknown>[] = columns.length === 0
      ? kept
      : kept.map((row) => Object.fromEntries(columns.map(([source, alias]) => [alias, row[source]])));
    const sorted = [...projected].sort((a, b) => {
      for (const { column, direction } of ordering) {
        const left = a[column] as Literal;
        const right = b[column] as Literal;
        if (left === right) continue;
        return (left < right ? -1 : 1) * (direction === "asc" ? 1 : -1);
      }
      return 0;
    });
    return (limit === undefined ? sorted : sorted.slice(0, limit)) as Result[];
  }
}

export function from<T extends TableName>(table: T): Query<Schema[T]> {
  return new Query<Schema[T]>({ table, columns: [], conditions: [], ordering: [] });
}`,
          explain: "Everything from the first three steps pays off here. `orderBy` already reads `keyof Result`, so ordering by an alias works and ordering by the hidden original name is rejected without a single extra line. The mapped type builds the result row from the alias map, with `Row[Aliases[Alias]]` looking up each source column's type: types computed from a value the caller passes, which is the core idea of type-safe libraries.",
        },
      ],
      interview: [
        {
          q: "How do libraries like Kysely or Drizzle make queries type-safe?",
          a: "The query builder is generic over a database schema type. Each method returns a new builder whose type parameters record what has been selected, joined and filtered, so column names are checked against `keyof` of the table type, values against the column type, and `execute()` returns a row type computed from the selection. The runtime part is a plain SQL string builder; the types are an independent layer.",
        },
        {
          q: "What is a phantom type parameter and why is it useful here?",
          a: "A type parameter that appears in method signatures but in no stored value. The builder carries the result row type as `Result` without holding any data of that type: `select` swaps it for a narrower one and `run` returns `Result[]`. It lets the compiler track state that does not exist at runtime.",
        },
        {
          q: "How do you test that your types reject bad input?",
          a: "With negative tests: a call that must not compile, annotated `// @ts-expect-error`. The compiler reports an error (`TS2578`) if the line turns out to be valid, so loosening a type breaks the test run. Exact result types are asserted with an `Equal` helper. Both run under the normal `tsc` step in CI, next to the runtime tests.",
        },
      ],
    },
    {
      id: "state-machine-capstone",
      title: "Capstone: a typed state machine",
      summary: "Design a small type-safe framework: a finite state machine whose send() only accepts the events of the current state, with typed guards, actions and events, and when to stop.",
      minutes: 75,
      theory: [
        {
          type: "p",
          text: "This capstone is about **API design**. You will build `machine({ initial, context, transitions })`, whose `send(event)` accepts only the events that are valid in the **current state** (the *type-state* pattern), returns a new machine typed in the **target state**, and whose configuration is checked against itself. The finished API reads like this.",
        },
        {
          type: "code",
          label: "the API you are building",
          code: `const order = machine({
  initial: "pending",
  context: { total: 499, paid: 0 },
  transitions: {
    pending: { pay: { target: "paid", guard: (c) => c.total > 0, action: (c) => ({ ...c, paid: c.total }) }, cancel: "cancelled" },
    paid: { ship: "shipped" },
    shipped: { deliver: "delivered" },
    delivered: {},
    cancelled: {},
  },
});

order.on("transition", (e) => console.log(e.from, e.event, e.to));
const done = order.send("pay").send("ship").send("deliver");   // typed all the way
// order.send("ship")      -> compile error: "ship" is not an event of "pending"
// done.send("cancel")     -> compile error: delivered is final`,
        },
        {
          type: "h",
          text: "Principles for type-safe library APIs",
        },
        {
          type: "list",
          items: [
            "**Design from the call site.** Write the usage you want first (as above), then find the types that make it compile. If the call site needs type annotations or casts, the API is wrong.",
            "**Make illegal states unrepresentable.** If `ship` before `pay` is a bug, make it a compile error instead of a runtime check, and keep the runtime check as a second line of defence for untyped callers.",
            "**Infer, do not ask.** Literal types for state and event names come from `const` type parameters and constraints such as `keyof T & string`; users should not repeat them as type arguments.",
            "**Keep the implementation boring.** Plain maps and objects at runtime; the type layer is a separate, tested contract, with the few `as` casts kept inside the implementation.",
            "**Immutable steps.** A new machine per transition means each value has a precise type; a mutable `current` could not.",
          ],
        },
        {
          type: "h",
          text: "Type-state: the type changes with the state",
        },
        {
          type: "p",
          text: "A machine is a type with two parameters: the transition table `T` and the current state `State`. `send` is generic over the event: its parameter type is `keyof T[State]`, so only this state's events are accepted, and its return type looks up the target and returns a machine in **that** state. A final state has no events, `keyof {}` is `never`, and `send` becomes uncallable.",
        },
        {
          type: "code",
          label: "type-state",
          code: `type Machine<T, State extends keyof T & string> = {
  readonly current: State;                              // a literal type, so it narrows
  send<Event extends keyof T[State] & string>(          // only the events of THIS state
    event: Event,
  ): Machine<T, Extract<T[State][Event], keyof T & string>>;   // and the result is a machine in the TARGET state
};`,
        },
        {
          type: "h",
          text: "Validating the configuration against itself",
        },
        {
          type: "p",
          text: "A `Record<string, Record<string, string>>` constraint accepts any target string. To require that a target is one of the keys of the table you are passing, you cannot use a self-referential constraint (it breaks inference); instead intersect the parameter with a type computed from `T`, where each bad target becomes `never`. Contextual typing of guards and actions still works, because `T` itself is inferred from the plain constraint.",
        },
        {
          type: "code",
          label: "validating targets",
          code: `// Check the whole configuration against itself: every target must be one of the state names
type ValidTargets<T> = {
  transitions: { [From in keyof T]: { [Event in keyof T[From]]: T[From][Event] extends keyof T ? unknown : never } };
};

function machine<const T extends Record<string, Record<string, string>>, Initial extends keyof T & string>(
  config: { initial: Initial; transitions: T } & ValidTargets<T>,
): Machine<T, Initial>;`,
        },
        {
          type: "h",
          text: "Error-message ergonomics",
        },
        {
          type: "p",
          text: "Type errors are your library's user interface. `Type \"b\" is not assignable to type 'never'` tells the user that something is wrong, not what. You can put the explanation **into the type**: a branded error type whose property name or string literal contains the sentence you want them to read. Place the error on the *argument* the user wrote, not on an internal helper, and keep generic names short (`State`, `Event`) because they appear in messages.",
        },
        {
          type: "code",
          label: "readable errors",
          code: `// A plain \`never\` gives "Type 'string' is not assignable to type 'never'": correct but unhelpful.
// A branded error type makes the message say what is wrong.
type UnknownState<Name extends string> = { error: \`unknown state "\${Name}"\` };

type Checked<T, Name extends string> = Name extends keyof T ? unknown : UnknownState<Name>;`,
        },
        {
          type: "warn",
          text: "Hand-rolled error messages are part of your API surface: they can only be checked with `@ts-expect-error`, which does not pin the message. Keep them for the few mistakes users really make, and test the behaviour (this line must not compile), not the wording.",
        },
        {
          type: "h",
          text: "Performance of types",
        },
        {
          type: "p",
          text: "Every instantiation is work for the compiler, and types in a widely used library run in thousands of call sites. Heavy types show up as a slow editor long before a failing build. Measure rather than guess: `--extendedDiagnostics` prints instantiation counts and check time, and `--generateTrace` writes a trace you can open in a flame-graph viewer to find the single type that dominates.",
        },
        {
          type: "code",
          label: "measuring",
          code: `npx tsc --noEmit --extendedDiagnostics            # instantiations, check time, memory
npx tsc --noEmit --generateTrace ./trace          # trace.json + types.json
# open ./trace/trace.json in chrome://tracing or https://ui.perfetto.dev: wide bars are slow types`,
        },
        {
          type: "list",
          items: [
            "Prefer a few **named intermediate types** to one giant inline conditional: the compiler caches by alias and instantiation.",
            "Keep unions small and recursion shallow. A union of 100 members times a mapped type is 100 instantiations at every use.",
            "Prefer `interface` and plain object types to deep intersections in public APIs: they compare faster and print better.",
          ],
        },
        {
          type: "h",
          text: "When types go too far",
        },
        {
          type: "list",
          items: [
            "If a teammate cannot read the error message, or needs 5 minutes to add a state, the types have cost more than the bugs they prevent.",
            "Types describe your **happy path**: a guard's outcome is a runtime fact, so `send` is still typed as reaching the target. Do not try to encode every runtime branch in the type.",
            "Data from outside the program (API responses, saved machine state) is unchecked until you validate it at runtime. Types start after that boundary.",
            "A runtime check plus a unit test is often the better tool than a clever type. Use the type layer for mistakes that are easy to make and expensive to find.",
          ],
        },
        {
          type: "tip",
          text: "Whenever you add a type-level feature to a library, add the matching `@ts-expect-error` test in the same commit. A type feature without a negative test is a claim, not a guarantee.",
        },
      ],
      example: {
        title: "Type-state by hand: a door that only offers valid methods",
        code: `interface OpenDoor {
  readonly state: "open";
  close(): ClosedDoor;
}
interface ClosedDoor {
  readonly state: "closed";
  open(): OpenDoor;
  lock(code: string): LockedDoor;
}
interface LockedDoor {
  readonly state: "locked";
  unlock(attempt: string): ClosedDoor;
}

// Each state is its own type, so a door only has the methods that make sense right now
function openDoor(): OpenDoor {
  return { state: "open", close: () => closedDoor() };
}
function closedDoor(): ClosedDoor {
  return { state: "closed", open: () => openDoor(), lock: (code) => lockedDoor(code) };
}
function lockedDoor(code: string): LockedDoor {
  return {
    state: "locked",
    unlock(attempt) {
      if (attempt !== code) throw new Error("wrong code");
      return closedDoor();
    },
  };
}

const door = openDoor().close().lock("1234");
console.log(door.state);

try {
  // @ts-expect-error a locked door has no open(): unlock it first
  door.open();
} catch {
  console.log("a locked door has no open() at runtime either");
}

const reopened = door.unlock("1234").open();
console.log(reopened.state);

try {
  door.unlock("0000");
} catch (error) {
  console.log((error as Error).message);
}`,
        output: `locked
a locked door has no open() at runtime either
open
wrong code`,
        notes: [
          "Each state is its own interface and each method returns the interface of the next state. That is the type-state pattern in its simplest form: no generics and no tricks. The capstone generalises it so that one `machine()` function produces these types from a transition table.",
          "The `@ts-expect-error` line is a real mistake: it does run, and fails at runtime with `door.open is not a function`, which is why it sits in a `try`. The compiler rejected it long before.",
        ],
      },
      challenges: [
        {
          id: "step-1-type-state",
          title: "Step 1: send() follows the current state",
          task: "The runtime of `machine({ initial, transitions })` works, but every type is `string`. Make it type-state: `Machine<T, State>` where `current` is the literal state, `send` accepts only events of that state and returns a machine in the target state, and an invalid initial state is an error. Edit the types, keep the runtime behaviour.",
          check: "test",
          starterErrors: ["TS2344", "TS2578"],
          starter: `// TODO: make this type-state: Machine<T, State> where send() only accepts the events of the current state
export type Machine = {
  readonly current: string;
  can(event: string): boolean;
  send(event: string): Machine;
};

export type Transitions = Record<string, Record<string, string>>;

export function machine(config: { initial: string; transitions: Transitions }): Machine {
  return build(config.transitions, config.initial);
}

function build(transitions: Transitions, current: string): Machine {
  const lookup = (event: string) => transitions[current]?.[event];
  return {
    current,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const target = lookup(event);
      if (target === undefined) throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      return build(transitions, target);
    },
  };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { machine } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
const proven = <T extends true>(): T | undefined => undefined;

const makeOrder = () =>
  machine({
    initial: "pending",
    transitions: {
      pending: { pay: "paid", cancel: "cancelled" },
      paid: { ship: "shipped", cancel: "cancelled" },
      shipped: { deliver: "delivered" },
      delivered: {},
      cancelled: {},
    },
  });
const order = makeOrder();

test("step 1: a machine starts in its initial state and follows events", () => {
  assert.equal(order.current, "pending");
  assert.equal(order.send("pay").send("ship").send("deliver").current, "delivered");
});

test("step 1: machines are immutable", () => {
  order.send("pay");
  assert.equal(order.current, "pending");
});

test("step 1: can() tells which events are allowed", () => {
  assert.equal(order.can("pay"), true);
  assert.equal(order.can("ship"), false);
  assert.equal(order.send("pay").can("ship"), true);
});

test("step 1: the current state is a literal type", () => {
  const paid = order.send("pay");
  assert.equal(proven<Expect<Equal<typeof order.current, "pending">>>(), undefined);
  assert.equal(proven<Expect<Equal<typeof paid.current, "paid">>>(), undefined);
});

test("step 1: events that are invalid in the current state do not compile (and throw)", () => {
  assert.throws(
    // @ts-expect-error an unpaid order cannot be shipped
    () => order.send("ship"),
    /not allowed/,
  );
  assert.throws(
    // @ts-expect-error an order cannot be paid twice
    () => order.send("pay").send("pay"),
    /not allowed/,
  );
  assert.throws(
    // @ts-expect-error delivered is a final state
    () => order.send("pay").send("ship").send("deliver").send("pay"),
    /not allowed/,
  );
});`,
          hints: [
            "Make `machine` generic: `<const T extends Transitions, Initial extends keyof T & string>(config: { initial: Initial; transitions: T })`. The `const` keeps `\"paid\"` as a literal instead of `string`.",
            "`type Machine<T, State extends keyof T & string> = { readonly current: State; can(event: string): boolean; send<Event extends keyof T[State] & string>(event: Event): Machine<T, ...> }`.",
            "The next state is `Extract<T[State][Event], keyof T & string>`. The internal `build` function needs one cast on its result (`as never` works): the signature is the guarantee.",
          ],
          solution: `export type Transitions = Record<string, Record<string, string>>;

export type Machine<T, State extends keyof T & string> = {
  readonly current: State;
  can(event: string): boolean;
  send<Event extends keyof T[State] & string>(event: Event): Machine<T, Extract<T[State][Event], keyof T & string>>;
};

export function machine<const T extends Transitions, Initial extends keyof T & string>(config: {
  initial: Initial;
  transitions: T;
}): Machine<T, Initial> {
  return build<T, Initial>(config.transitions, config.initial);
}

function build<T, State extends keyof T & string>(transitions: T, current: State): Machine<T, State> {
  const lookup = (event: string) => (transitions as Transitions)[current]?.[event];
  return {
    current,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const target = lookup(event);
      if (target === undefined) throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      return build(transitions, target as keyof T & string) as never; // the signature is the guarantee
    },
  };
}`,
          explain: "`keyof T[State]` is the set of events of the current state, so `send(\"ship\")` from `pending` is a type error and a final state (an empty object) has `keyof {}` = `never`, so nothing can be sent. The return type is recursive: a `Machine` in the target state, whose `send` offers *its* events. The tests use `assert.throws` around each bad call, which proves both halves at once: the compiler rejects the code, and the runtime check still protects untyped callers.",
        },
        {
          id: "step-2-validated-config",
          title: "Step 2: unknown targets are errors, and current narrows",
          task: "Two additions. (1) A transition whose target is not a state of the machine (`{ a: { go: \"b\" } }` with no state `b`) must not compile. (2) Export `AnyMachine<M>`, the union of the machine in each of its states, so that `switch (machine.current)` narrows the machine and `send` offers exactly that state's events.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export type Transitions = Record<string, Record<string, string>>;

export type Machine<T, State extends keyof T & string> = {
  readonly current: State;
  can(event: string): boolean;
  send<Event extends keyof T[State] & string>(event: Event): Machine<T, Extract<T[State][Event], keyof T & string>>;
};

export function machine<const T extends Transitions, Initial extends keyof T & string>(config: {
  initial: Initial;
  transitions: T;
}): Machine<T, Initial> {
  return build<T, Initial>(config.transitions, config.initial);
}

function build<T, State extends keyof T & string>(transitions: T, current: State): Machine<T, State> {
  const lookup = (event: string) => (transitions as Transitions)[current]?.[event];
  return {
    current,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const target = lookup(event);
      if (target === undefined) throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      return build(transitions, target as keyof T & string) as never; // the signature is the guarantee
    },
  };
}

// TODO: make unknown target states a compile error, and export AnyMachine<M>`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { machine, type AnyMachine } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
const proven = <T extends true>(): T | undefined => undefined;

const makeOrder = () =>
  machine({
    initial: "pending",
    transitions: {
      pending: { pay: "paid", cancel: "cancelled" },
      paid: { ship: "shipped", cancel: "cancelled" },
      shipped: { deliver: "delivered" },
      delivered: {},
      cancelled: {},
    },
  });
const order = makeOrder();

test("step 1: a machine starts in its initial state and follows events", () => {
  assert.equal(order.current, "pending");
  assert.equal(order.send("pay").send("ship").send("deliver").current, "delivered");
});

test("step 1: machines are immutable", () => {
  order.send("pay");
  assert.equal(order.current, "pending");
});

test("step 1: can() tells which events are allowed", () => {
  assert.equal(order.can("pay"), true);
  assert.equal(order.can("ship"), false);
  assert.equal(order.send("pay").can("ship"), true);
});

test("step 1: the current state is a literal type", () => {
  const paid = order.send("pay");
  assert.equal(proven<Expect<Equal<typeof order.current, "pending">>>(), undefined);
  assert.equal(proven<Expect<Equal<typeof paid.current, "paid">>>(), undefined);
});

test("step 1: events that are invalid in the current state do not compile (and throw)", () => {
  assert.throws(
    // @ts-expect-error an unpaid order cannot be shipped
    () => order.send("ship"),
    /not allowed/,
  );
  assert.throws(
    // @ts-expect-error an order cannot be paid twice
    () => order.send("pay").send("pay"),
    /not allowed/,
  );
  assert.throws(
    // @ts-expect-error delivered is a final state
    () => order.send("pay").send("ship").send("deliver").send("pay"),
    /not allowed/,
  );
});

test("step 2: unknown initial states and targets do not compile", () => {
  // @ts-expect-error "limbo" is not a state
  machine({ initial: "limbo", transitions: { a: {} } });
  // @ts-expect-error "b" is not a state, so the transition has no target
  machine({ initial: "a", transitions: { a: { go: "b" } } });
  assert.equal(machine({ initial: "a", transitions: { a: { go: "b" }, b: {} } }).send("go").current, "b");
});

function advance(current: AnyMachine<typeof order>): string {
  switch (current.current) {
    case "pending":
      return current.send("pay").current;
    case "paid":
      return current.send("ship").current;
    case "shipped":
      return current.send("deliver").current;
    case "delivered":
    case "cancelled":
      return current.current;
  }
}

test("step 2: switching on current narrows the machine", () => {
  assert.equal(advance(order), "paid");
  assert.equal(advance(order.send("pay")), "shipped");
  assert.equal(advance(order.send("cancel")), "cancelled");
});

// compile-only: never called
function narrowing(current: AnyMachine<typeof order>) {
  if (current.current === "paid") {
    current.send("ship");
    // @ts-expect-error pay is not valid once paid
    current.send("pay");
  }
}
void narrowing;`,
          hints: [
            "For the targets, intersect the config parameter with a type computed from `T`: for every state and event, `T[From][Event] extends keyof T ? unknown : never`. A bad target becomes `never`, which the argument cannot satisfy.",
            "`AnyMachine<M>` extracts `T` from a machine with `M extends Machine<infer T, any> ? ... : never`.",
            "Then build the union by mapping over the states: `{ [State in keyof T & string]: Machine<T, State> }[keyof T & string]`. Each member has a different literal `current`, which is what makes it a discriminated union.",
          ],
          solution: `export type Transitions = Record<string, Record<string, string>>;

export type Machine<T, State extends keyof T & string> = {
  readonly current: State;
  can(event: string): boolean;
  send<Event extends keyof T[State] & string>(event: Event): Machine<T, Extract<T[State][Event], keyof T & string>>;
};

// Every target must be a state of the machine: an unknown target turns its property type into never
type ValidTargets<T> = {
  transitions: { [From in keyof T]: { [Event in keyof T[From]]: T[From][Event] extends keyof T ? unknown : never } };
};

// The machine in any of its states, as a union: switching on current narrows it
export type AnyMachine<M> =
  M extends Machine<infer T, any> ? { [State in keyof T & string]: Machine<T, State> }[keyof T & string] : never;

export function machine<const T extends Transitions, Initial extends keyof T & string>(
  config: { initial: Initial; transitions: T } & ValidTargets<T>,
): Machine<T, Initial> {
  return build<T, Initial>(config.transitions, config.initial);
}

function build<T, State extends keyof T & string>(transitions: T, current: State): Machine<T, State> {
  const lookup = (event: string) => (transitions as Transitions)[current]?.[event];
  return {
    current,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const target = lookup(event);
      if (target === undefined) throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      return build(transitions, target as keyof T & string) as never; // the signature is the guarantee
    },
  };
}`,
          explain: "`current` is a literal type in each member of the `AnyMachine` union, so it is a discriminant and plain `switch` narrowing works: no type guards needed. The validation type is the *self-check* pattern: instead of a circular constraint on `T`, compute from `T` an object that must also match the argument, and make the bad spots `never`.",
        },
        {
          id: "step-3-guards-actions",
          title: "Step 3: context, guards and actions",
          task: "Add a typed **context**. The config takes an optional `context`; a transition rule is either a target state or `{ target, guard?, action? }`. `guard(context)` returns a boolean (when false, `send` throws `guard rejected ...`), and `action(context)` returns the next context. The machine exposes `context`, and guards and actions get the context type inferred from `config.context`. Both the runtime and the types change.",
          check: "test",
          starterErrors: ["TS2339"],
          starter: `export type Transitions = Record<string, Record<string, string>>;

export type Machine<T, State extends keyof T & string> = {
  readonly current: State;
  can(event: string): boolean;
  send<Event extends keyof T[State] & string>(event: Event): Machine<T, Extract<T[State][Event], keyof T & string>>;
};

// Every target must be a state of the machine: an unknown target turns its property type into never
type ValidTargets<T> = {
  transitions: { [From in keyof T]: { [Event in keyof T[From]]: T[From][Event] extends keyof T ? unknown : never } };
};

// The machine in any of its states, as a union: switching on current narrows it
export type AnyMachine<M> =
  M extends Machine<infer T, any> ? { [State in keyof T & string]: Machine<T, State> }[keyof T & string] : never;

export function machine<const T extends Transitions, Initial extends keyof T & string>(
  config: { initial: Initial; transitions: T } & ValidTargets<T>,
): Machine<T, Initial> {
  return build<T, Initial>(config.transitions, config.initial);
}

function build<T, State extends keyof T & string>(transitions: T, current: State): Machine<T, State> {
  const lookup = (event: string) => (transitions as Transitions)[current]?.[event];
  return {
    current,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const target = lookup(event);
      if (target === undefined) throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      return build(transitions, target as keyof T & string) as never; // the signature is the guarantee
    },
  };
}

// TODO: context, guards and actions (see the task): both the runtime and the types change`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { machine, type AnyMachine } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
const proven = <T extends true>(): T | undefined => undefined;

const makeOrder = () =>
  machine({
    initial: "pending",
    transitions: {
      pending: { pay: "paid", cancel: "cancelled" },
      paid: { ship: "shipped", cancel: "cancelled" },
      shipped: { deliver: "delivered" },
      delivered: {},
      cancelled: {},
    },
  });
const order = makeOrder();

test("step 1: a machine starts in its initial state and follows events", () => {
  assert.equal(order.current, "pending");
  assert.equal(order.send("pay").send("ship").send("deliver").current, "delivered");
});

test("step 1: machines are immutable", () => {
  order.send("pay");
  assert.equal(order.current, "pending");
});

test("step 1: can() tells which events are allowed", () => {
  assert.equal(order.can("pay"), true);
  assert.equal(order.can("ship"), false);
  assert.equal(order.send("pay").can("ship"), true);
});

test("step 1: the current state is a literal type", () => {
  const paid = order.send("pay");
  assert.equal(proven<Expect<Equal<typeof order.current, "pending">>>(), undefined);
  assert.equal(proven<Expect<Equal<typeof paid.current, "paid">>>(), undefined);
});

test("step 1: events that are invalid in the current state do not compile (and throw)", () => {
  assert.throws(
    // @ts-expect-error an unpaid order cannot be shipped
    () => order.send("ship"),
    /not allowed/,
  );
  assert.throws(
    // @ts-expect-error an order cannot be paid twice
    () => order.send("pay").send("pay"),
    /not allowed/,
  );
  assert.throws(
    // @ts-expect-error delivered is a final state
    () => order.send("pay").send("ship").send("deliver").send("pay"),
    /not allowed/,
  );
});

test("step 2: unknown initial states and targets do not compile", () => {
  // @ts-expect-error "limbo" is not a state
  machine({ initial: "limbo", transitions: { a: {} } });
  // @ts-expect-error "b" is not a state, so the transition has no target
  machine({ initial: "a", transitions: { a: { go: "b" } } });
  assert.equal(machine({ initial: "a", transitions: { a: { go: "b" }, b: {} } }).send("go").current, "b");
});

function advance(current: AnyMachine<typeof order>): string {
  switch (current.current) {
    case "pending":
      return current.send("pay").current;
    case "paid":
      return current.send("ship").current;
    case "shipped":
      return current.send("deliver").current;
    case "delivered":
    case "cancelled":
      return current.current;
  }
}

test("step 2: switching on current narrows the machine", () => {
  assert.equal(advance(order), "paid");
  assert.equal(advance(order.send("pay")), "shipped");
  assert.equal(advance(order.send("cancel")), "cancelled");
});

// compile-only: never called
function narrowing(current: AnyMachine<typeof order>) {
  if (current.current === "paid") {
    current.send("ship");
    // @ts-expect-error pay is not valid once paid
    current.send("pay");
  }
}
void narrowing;

const makeWallet = () =>
  machine({
    initial: "open",
    context: { balance: 100 },
    transitions: {
      open: {
        spend: {
          target: "open",
          guard: (context) => context.balance >= 30,
          action: (context) => ({ ...context, balance: context.balance - 30 }),
        },
        close: "closed",
      },
      closed: {},
    },
  });

test("step 3: actions update the context, and the machine is still immutable", () => {
  const wallet = makeWallet();
  const spent = wallet.send("spend").send("spend");
  assert.equal(proven<Expect<Equal<typeof spent.context.balance, number>>>(), undefined);
  assert.equal(spent.context.balance, 40);
  assert.equal(wallet.context.balance, 100);
});

test("step 3: a failing guard rejects the event", () => {
  const nearlyEmpty = makeWallet().send("spend").send("spend").send("spend");
  assert.equal(nearlyEmpty.context.balance, 10);
  assert.throws(() => nearlyEmpty.send("spend"), /guard rejected/);
  assert.equal(nearlyEmpty.send("close").current, "closed");
});

test("step 3: machines without a context still work", () => {
  assert.equal(order.context, undefined);
});

test("step 3: guards and actions are typed by the context", () => {
  machine({
    initial: "a",
    context: { count: 1 },
    transitions: {
      a: {
        // @ts-expect-error the context has no property called missing
        go: { target: "a", guard: (context) => context.missing > 0 },
      },
    },
  });
  machine({
    initial: "a",
    context: { count: 1 },
    transitions: {
      a: {
        // @ts-expect-error an action must return the same shape of context
        go: { target: "a", action: () => ({ count: "many" }) },
      },
    },
  });
});`,
          hints: [
            "Add a `Context` type parameter to `Machine<T, State, Context>` and `build`, and a `readonly context: Context` property. Give `machine` a default, `Context = undefined`, so that machines without a context still work.",
            "`type Rule<State extends string, Context> = State | { target: State; guard?: (context: Context) => boolean; action?: (context: Context) => Context }`, and constrain `T extends Record<string, Record<string, Rule<string, Context>>>`.",
            "`send` may now find a string or an object. A helper `TargetOf<R> = R extends string ? R : R extends { target: infer Target } ? Target : never` gives the next state in both cases. At runtime, `typeof rule === \"string\"` tells them apart.",
          ],
          solution: `export type Guard<Context> = (context: Context) => boolean;
export type Action<Context> = (context: Context) => Context;
type Rule<State extends string, Context> = State | { target: State; guard?: Guard<Context>; action?: Action<Context> };
export type Transitions<Context> = Record<string, Record<string, Rule<string, Context>>>;

// A rule is either the target state or { target, guard?, action? }
type TargetOf<R> = R extends string ? R : R extends { target: infer Target } ? Target : never;

export type Machine<T, State extends keyof T & string, Context> = {
  readonly current: State;
  readonly context: Context;
  can(event: string): boolean;
  send<Event extends keyof T[State] & string>(
    event: Event,
  ): Machine<T, Extract<TargetOf<T[State][Event]>, keyof T & string>, Context>;
};

// The machine in any of its states, as a union: switching on current narrows it
export type AnyMachine<M> =
  M extends Machine<infer T, any, infer Context>
    ? { [State in keyof T & string]: Machine<T, State, Context> }[keyof T & string]
    : never;

// Every target must be a state of the machine: an unknown target turns its property type into never
type ValidTargets<T> = {
  transitions: {
    [From in keyof T]: { [Event in keyof T[From]]: TargetOf<T[From][Event]> extends keyof T ? unknown : never };
  };
};

export function machine<const T extends Transitions<Context>, Initial extends keyof T & string, Context = undefined>(
  config: { initial: Initial; context?: Context; transitions: T } & ValidTargets<T>,
): Machine<T, Initial, Context> {
  return build<T, Initial, Context>(config.transitions, config.initial, config.context as Context);
}

function build<T, State extends keyof T & string, Context>(
  transitions: T,
  current: State,
  context: Context,
): Machine<T, State, Context> {
  const lookup = (event: string) => (transitions as Transitions<Context>)[current]?.[event];
  return {
    current,
    context,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const rule = lookup(event);
      if (rule === undefined) throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      const { target, guard, action } = typeof rule === "string" ? { target: rule, guard: undefined, action: undefined } : rule;
      if (guard && !guard(context)) throw new Error(\`guard rejected "\${event}" in state "\${current}"\`);
      return build(transitions, target as keyof T & string, action ? action(context) : context) as never;
    },
  };
}`,
          explain: "The constraint `Rule<string, Context>` gives guards and actions their parameter types without annotations, because `Context` is inferred from `config.context` first and then used to contextually type the lambdas. Guards stay a runtime concern on purpose: the type of `send` always reaches the target, because the compiler cannot know whether a guard will pass. Keeping the typed happy path and the runtime check separate is what makes this design honest.",
        },
        {
          id: "step-4-typed-events",
          title: "Step 4: a typed EventEmitter hook",
          task: "Export a generic `createEmitter<Events>()` with `on(name, handler)` (returns an unsubscribe function) and `emit(name, payload)`, typed per event name. Then give every machine an `on` method: each `send` emits `\"transition\"` with `{ from, event, to }` and each rejected `send` emits `\"blocked\"` with `{ state, event }`. The transition payload must be a union that narrows by `event`. All machines in one chain share their subscribers.",
          check: "test",
          starterErrors: ["TS2339"],
          starter: `export type Guard<Context> = (context: Context) => boolean;
export type Action<Context> = (context: Context) => Context;
type Rule<State extends string, Context> = State | { target: State; guard?: Guard<Context>; action?: Action<Context> };
export type Transitions<Context> = Record<string, Record<string, Rule<string, Context>>>;

// A rule is either the target state or { target, guard?, action? }
type TargetOf<R> = R extends string ? R : R extends { target: infer Target } ? Target : never;

export type Machine<T, State extends keyof T & string, Context> = {
  readonly current: State;
  readonly context: Context;
  can(event: string): boolean;
  send<Event extends keyof T[State] & string>(
    event: Event,
  ): Machine<T, Extract<TargetOf<T[State][Event]>, keyof T & string>, Context>;
};

// The machine in any of its states, as a union: switching on current narrows it
export type AnyMachine<M> =
  M extends Machine<infer T, any, infer Context>
    ? { [State in keyof T & string]: Machine<T, State, Context> }[keyof T & string]
    : never;

// Every target must be a state of the machine: an unknown target turns its property type into never
type ValidTargets<T> = {
  transitions: {
    [From in keyof T]: { [Event in keyof T[From]]: TargetOf<T[From][Event]> extends keyof T ? unknown : never };
  };
};

export function machine<const T extends Transitions<Context>, Initial extends keyof T & string, Context = undefined>(
  config: { initial: Initial; context?: Context; transitions: T } & ValidTargets<T>,
): Machine<T, Initial, Context> {
  return build<T, Initial, Context>(config.transitions, config.initial, config.context as Context);
}

function build<T, State extends keyof T & string, Context>(
  transitions: T,
  current: State,
  context: Context,
): Machine<T, State, Context> {
  const lookup = (event: string) => (transitions as Transitions<Context>)[current]?.[event];
  return {
    current,
    context,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const rule = lookup(event);
      if (rule === undefined) throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      const { target, guard, action } = typeof rule === "string" ? { target: rule, guard: undefined, action: undefined } : rule;
      if (guard && !guard(context)) throw new Error(\`guard rejected "\${event}" in state "\${current}"\`);
      return build(transitions, target as keyof T & string, action ? action(context) : context) as never;
    },
  };
}

// TODO: add createEmitter (a typed event emitter), the TransitionEvent / MachineEvents types and Machine.on(),
// so that every send() emits "transition" and every rejected send() emits "blocked".`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { machine, type AnyMachine, createEmitter } from "./main.ts";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
const proven = <T extends true>(): T | undefined => undefined;

const makeOrder = () =>
  machine({
    initial: "pending",
    transitions: {
      pending: { pay: "paid", cancel: "cancelled" },
      paid: { ship: "shipped", cancel: "cancelled" },
      shipped: { deliver: "delivered" },
      delivered: {},
      cancelled: {},
    },
  });
const order = makeOrder();

test("step 1: a machine starts in its initial state and follows events", () => {
  assert.equal(order.current, "pending");
  assert.equal(order.send("pay").send("ship").send("deliver").current, "delivered");
});

test("step 1: machines are immutable", () => {
  order.send("pay");
  assert.equal(order.current, "pending");
});

test("step 1: can() tells which events are allowed", () => {
  assert.equal(order.can("pay"), true);
  assert.equal(order.can("ship"), false);
  assert.equal(order.send("pay").can("ship"), true);
});

test("step 1: the current state is a literal type", () => {
  const paid = order.send("pay");
  assert.equal(proven<Expect<Equal<typeof order.current, "pending">>>(), undefined);
  assert.equal(proven<Expect<Equal<typeof paid.current, "paid">>>(), undefined);
});

test("step 1: events that are invalid in the current state do not compile (and throw)", () => {
  assert.throws(
    // @ts-expect-error an unpaid order cannot be shipped
    () => order.send("ship"),
    /not allowed/,
  );
  assert.throws(
    // @ts-expect-error an order cannot be paid twice
    () => order.send("pay").send("pay"),
    /not allowed/,
  );
  assert.throws(
    // @ts-expect-error delivered is a final state
    () => order.send("pay").send("ship").send("deliver").send("pay"),
    /not allowed/,
  );
});

test("step 2: unknown initial states and targets do not compile", () => {
  // @ts-expect-error "limbo" is not a state
  machine({ initial: "limbo", transitions: { a: {} } });
  // @ts-expect-error "b" is not a state, so the transition has no target
  machine({ initial: "a", transitions: { a: { go: "b" } } });
  assert.equal(machine({ initial: "a", transitions: { a: { go: "b" }, b: {} } }).send("go").current, "b");
});

function advance(current: AnyMachine<typeof order>): string {
  switch (current.current) {
    case "pending":
      return current.send("pay").current;
    case "paid":
      return current.send("ship").current;
    case "shipped":
      return current.send("deliver").current;
    case "delivered":
    case "cancelled":
      return current.current;
  }
}

test("step 2: switching on current narrows the machine", () => {
  assert.equal(advance(order), "paid");
  assert.equal(advance(order.send("pay")), "shipped");
  assert.equal(advance(order.send("cancel")), "cancelled");
});

// compile-only: never called
function narrowing(current: AnyMachine<typeof order>) {
  if (current.current === "paid") {
    current.send("ship");
    // @ts-expect-error pay is not valid once paid
    current.send("pay");
  }
}
void narrowing;

const makeWallet = () =>
  machine({
    initial: "open",
    context: { balance: 100 },
    transitions: {
      open: {
        spend: {
          target: "open",
          guard: (context) => context.balance >= 30,
          action: (context) => ({ ...context, balance: context.balance - 30 }),
        },
        close: "closed",
      },
      closed: {},
    },
  });

test("step 3: actions update the context, and the machine is still immutable", () => {
  const wallet = makeWallet();
  const spent = wallet.send("spend").send("spend");
  assert.equal(proven<Expect<Equal<typeof spent.context.balance, number>>>(), undefined);
  assert.equal(spent.context.balance, 40);
  assert.equal(wallet.context.balance, 100);
});

test("step 3: a failing guard rejects the event", () => {
  const nearlyEmpty = makeWallet().send("spend").send("spend").send("spend");
  assert.equal(nearlyEmpty.context.balance, 10);
  assert.throws(() => nearlyEmpty.send("spend"), /guard rejected/);
  assert.equal(nearlyEmpty.send("close").current, "closed");
});

test("step 3: machines without a context still work", () => {
  assert.equal(order.context, undefined);
});

test("step 3: guards and actions are typed by the context", () => {
  machine({
    initial: "a",
    context: { count: 1 },
    transitions: {
      a: {
        // @ts-expect-error the context has no property called missing
        go: { target: "a", guard: (context) => context.missing > 0 },
      },
    },
  });
  machine({
    initial: "a",
    context: { count: 1 },
    transitions: {
      a: {
        // @ts-expect-error an action must return the same shape of context
        go: { target: "a", action: () => ({ count: "many" }) },
      },
    },
  });
});

test("step 4: createEmitter is typed per event name", () => {
  const emitter = createEmitter<{ ping: number; done: { at: string } }>();
  const seen: number[] = [];
  const off = emitter.on("ping", (value) => seen.push(value));
  emitter.emit("ping", 1);
  off();
  emitter.emit("ping", 2);
  assert.deepEqual(seen, [1]);
  // @ts-expect-error ping carries a number
  emitter.emit("ping", "1");
  // @ts-expect-error there is no pong event
  emitter.on("pong", () => {});
  // @ts-expect-error done carries { at: string }
  emitter.emit("done", { at: 1 });
});

test("step 4: machines emit typed transition events", () => {
  const fresh = makeOrder();
  const seen: string[] = [];
  const stop = fresh.on("transition", ({ from, event, to }) => {
    seen.push(\`\${from}-\${event}->\${to}\`);
  });
  fresh.send("pay").send("ship");
  stop();
  fresh.send("cancel");
  assert.deepEqual(seen, ["pending-pay->paid", "paid-ship->shipped"]);
});

test("step 4: rejected events are reported as blocked", () => {
  const wallet = makeWallet().send("spend").send("spend").send("spend");
  const blocked: string[] = [];
  wallet.on("blocked", (payload) => blocked.push(\`\${payload.state}:\${payload.event}\`));
  assert.throws(() => wallet.send("spend"), /guard rejected/);
  assert.deepEqual(blocked, ["open:spend"]);
});

test("step 4: transition events are narrowed by their event", () => {
  makeOrder().on("transition", (change) => {
    if (change.event === "ship") {
      const from: "paid" = change.from;
      const to: "shipped" = change.to;
      assert.equal(from + to, "paidshipped");
    }
  });
  // @ts-expect-error "refund" is not an event of this machine
  makeOrder().on("transition", (change) => change.event === "refund");
  // @ts-expect-error there is no "finished" event
  makeOrder().on("finished", () => {});
});`,
          hints: [
            "`Emitter<Events extends Record<string, unknown>>` has `on<K extends keyof Events>(name: K, handler: (payload: Events[K]) => void): () => void` and the matching `emit`. Store handlers in a `Map<name, Set<handler>>`.",
            "Create **one** emitter in `machine()` and pass it down through `build`, so every machine of a chain shares it. Emit \"transition\" after building the next machine.",
            "`TransitionEvent<T>` is a union over every state and event: `{ [From in keyof T & string]: { [Event in keyof T[From] & string]: { from: From; event: Event; to: TargetOf<T[From][Event]> } }[keyof T[From] & string] }[keyof T & string]`.",
          ],
          solution: `export type Emitter<Events extends Record<string, unknown>> = {
  on<K extends keyof Events>(name: K, handler: (payload: Events[K]) => void): () => void;
  emit<K extends keyof Events>(name: K, payload: Events[K]): void;
};

export function createEmitter<Events extends Record<string, unknown>>(): Emitter<Events> {
  const handlers = new Map<keyof Events, Set<(payload: never) => void>>();
  return {
    on(name, handler) {
      const registered = handlers.get(name) ?? new Set();
      registered.add(handler);
      handlers.set(name, registered);
      return () => {
        registered.delete(handler);
      };
    },
    emit(name, payload) {
      for (const handler of handlers.get(name) ?? []) handler(payload as never);
    },
  };
}

export type Guard<Context> = (context: Context) => boolean;
export type Action<Context> = (context: Context) => Context;
type Rule<State extends string, Context> = State | { target: State; guard?: Guard<Context>; action?: Action<Context> };
export type Transitions<Context> = Record<string, Record<string, Rule<string, Context>>>;

// A rule is either the target state or { target, guard?, action? }
type TargetOf<R> = R extends string ? R : R extends { target: infer Target } ? Target : never;

export type TransitionEvent<T> = {
  [From in keyof T & string]: {
    [Event in keyof T[From] & string]: { from: From; event: Event; to: TargetOf<T[From][Event]> };
  }[keyof T[From] & string];
}[keyof T & string];

export type MachineEvents<T> = {
  transition: TransitionEvent<T>;
  blocked: { state: keyof T & string; event: string };
};

export type Machine<T, State extends keyof T & string, Context> = {
  readonly current: State;
  readonly context: Context;
  can(event: string): boolean;
  send<Event extends keyof T[State] & string>(
    event: Event,
  ): Machine<T, Extract<TargetOf<T[State][Event]>, keyof T & string>, Context>;
  on<Name extends keyof MachineEvents<T>>(name: Name, handler: (payload: MachineEvents<T>[Name]) => void): () => void;
};

// The machine in any of its states, as a union: switching on current narrows it
export type AnyMachine<M> =
  M extends Machine<infer T, any, infer Context>
    ? { [State in keyof T & string]: Machine<T, State, Context> }[keyof T & string]
    : never;

// Every target must be a state of the machine: an unknown target turns its property type into never
type ValidTargets<T> = {
  transitions: {
    [From in keyof T]: { [Event in keyof T[From]]: TargetOf<T[From][Event]> extends keyof T ? unknown : never };
  };
};

export function machine<const T extends Transitions<Context>, Initial extends keyof T & string, Context = undefined>(
  config: { initial: Initial; context?: Context; transitions: T } & ValidTargets<T>,
): Machine<T, Initial, Context> {
  const emitter = createEmitter<MachineEvents<T>>();
  return build<T, Initial, Context>(config.transitions, config.initial, config.context as Context, emitter);
}

function build<T, State extends keyof T & string, Context>(
  transitions: T,
  current: State,
  context: Context,
  emitter: Emitter<MachineEvents<T>>,
): Machine<T, State, Context> {
  const lookup = (event: string) => (transitions as Transitions<Context>)[current]?.[event];
  return {
    current,
    context,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const rule = lookup(event);
      if (rule === undefined) {
        emitter.emit("blocked", { state: current, event });
        throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      }
      const { target, guard, action } = typeof rule === "string" ? { target: rule, guard: undefined, action: undefined } : rule;
      if (guard && !guard(context)) {
        emitter.emit("blocked", { state: current, event });
        throw new Error(\`guard rejected "\${event}" in state "\${current}"\`);
      }
      const next = build(transitions, target as keyof T & string, action ? action(context) : context, emitter);
      emitter.emit("transition", { from: current, event, to: target } as unknown as TransitionEvent<T>);
      return next as never;
    },
    on: emitter.on,
  };
}`,
          explain: "The transition event is a **distributed union** built by two nested mapped types and index accesses: one member per `(state, event)` pair, so after `change.event === \"ship\"` the compiler also knows `change.from` and `change.to`. The emitter's `Events[K]` lookup is the same dependent-parameter pattern as `where(column, op, value)` in the query builder. Sharing one emitter object across immutable machines is the practical compromise: the machines are values, the subscriber list is a service.",
        },
        {
          id: "step-5-order-demo",
          title: "Step 5: drive an order workflow",
          task: "The finished library is in the file. Below it, write the demo: `orderFlow = machine(...)` with context `{ total: 499, paid: 0 }` and states `pending` (`pay` goes to `paid`, guard `total > 0`, action sets `paid` to `total`; `cancel` goes to `cancelled`), `paid` (`ship` goes to `shipped`, guard `paid >= total`; `cancel` goes to `cancelled`), `shipped` (`deliver` goes to `delivered`), and the final states `delivered` and `cancelled`. Subscribe to `\"transition\"` and print `from --event--> to`; send `pay`, `ship`, `deliver`; print `final: <state>, paid <paid>`. Finally try `send(\"cancel\")` on the delivered machine inside a `try`, with `@ts-expect-error`, and print the error message.",
          starter: `export type Emitter<Events extends Record<string, unknown>> = {
  on<K extends keyof Events>(name: K, handler: (payload: Events[K]) => void): () => void;
  emit<K extends keyof Events>(name: K, payload: Events[K]): void;
};

export function createEmitter<Events extends Record<string, unknown>>(): Emitter<Events> {
  const handlers = new Map<keyof Events, Set<(payload: never) => void>>();
  return {
    on(name, handler) {
      const registered = handlers.get(name) ?? new Set();
      registered.add(handler);
      handlers.set(name, registered);
      return () => {
        registered.delete(handler);
      };
    },
    emit(name, payload) {
      for (const handler of handlers.get(name) ?? []) handler(payload as never);
    },
  };
}

export type Guard<Context> = (context: Context) => boolean;
export type Action<Context> = (context: Context) => Context;
type Rule<State extends string, Context> = State | { target: State; guard?: Guard<Context>; action?: Action<Context> };
export type Transitions<Context> = Record<string, Record<string, Rule<string, Context>>>;

// A rule is either the target state or { target, guard?, action? }
type TargetOf<R> = R extends string ? R : R extends { target: infer Target } ? Target : never;

export type TransitionEvent<T> = {
  [From in keyof T & string]: {
    [Event in keyof T[From] & string]: { from: From; event: Event; to: TargetOf<T[From][Event]> };
  }[keyof T[From] & string];
}[keyof T & string];

export type MachineEvents<T> = {
  transition: TransitionEvent<T>;
  blocked: { state: keyof T & string; event: string };
};

export type Machine<T, State extends keyof T & string, Context> = {
  readonly current: State;
  readonly context: Context;
  can(event: string): boolean;
  send<Event extends keyof T[State] & string>(
    event: Event,
  ): Machine<T, Extract<TargetOf<T[State][Event]>, keyof T & string>, Context>;
  on<Name extends keyof MachineEvents<T>>(name: Name, handler: (payload: MachineEvents<T>[Name]) => void): () => void;
};

// The machine in any of its states, as a union: switching on current narrows it
export type AnyMachine<M> =
  M extends Machine<infer T, any, infer Context>
    ? { [State in keyof T & string]: Machine<T, State, Context> }[keyof T & string]
    : never;

// Every target must be a state of the machine: an unknown target turns its property type into never
type ValidTargets<T> = {
  transitions: {
    [From in keyof T]: { [Event in keyof T[From]]: TargetOf<T[From][Event]> extends keyof T ? unknown : never };
  };
};

export function machine<const T extends Transitions<Context>, Initial extends keyof T & string, Context = undefined>(
  config: { initial: Initial; context?: Context; transitions: T } & ValidTargets<T>,
): Machine<T, Initial, Context> {
  const emitter = createEmitter<MachineEvents<T>>();
  return build<T, Initial, Context>(config.transitions, config.initial, config.context as Context, emitter);
}

function build<T, State extends keyof T & string, Context>(
  transitions: T,
  current: State,
  context: Context,
  emitter: Emitter<MachineEvents<T>>,
): Machine<T, State, Context> {
  const lookup = (event: string) => (transitions as Transitions<Context>)[current]?.[event];
  return {
    current,
    context,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const rule = lookup(event);
      if (rule === undefined) {
        emitter.emit("blocked", { state: current, event });
        throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      }
      const { target, guard, action } = typeof rule === "string" ? { target: rule, guard: undefined, action: undefined } : rule;
      if (guard && !guard(context)) {
        emitter.emit("blocked", { state: current, event });
        throw new Error(\`guard rejected "\${event}" in state "\${current}"\`);
      }
      const next = build(transitions, target as keyof T & string, action ? action(context) : context, emitter);
      emitter.emit("transition", { from: current, event, to: target } as unknown as TransitionEvent<T>);
      return next as never;
    },
    on: emitter.on,
  };
}

// ---- demo ----
// TODO: define orderFlow (see the task), subscribe to its transitions and drive it to "delivered".`,
          expected: `pending --pay--> paid
paid --ship--> shipped
shipped --deliver--> delivered
final: delivered, paid 499
"cancel" is not allowed in state "delivered"`,
          hints: [
            "A rule with both a guard and an action is an object: `pay: { target: \"paid\", guard: (context) => context.total > 0, action: (context) => ({ ...context, paid: context.total }) }`.",
            "Subscribe with `orderFlow.on(\"transition\", handler)` and destructure `{ from, event, to }` in the handler's parameter. Build the line with a template literal containing `--${event}-->`.",
            "The last call must be `delivered.send(\"cancel\")` in a `try { ... } catch (error) { console.log((error as Error).message); }`, with the `// @ts-expect-error` line directly above the call.",
          ],
          solution: `export type Emitter<Events extends Record<string, unknown>> = {
  on<K extends keyof Events>(name: K, handler: (payload: Events[K]) => void): () => void;
  emit<K extends keyof Events>(name: K, payload: Events[K]): void;
};

export function createEmitter<Events extends Record<string, unknown>>(): Emitter<Events> {
  const handlers = new Map<keyof Events, Set<(payload: never) => void>>();
  return {
    on(name, handler) {
      const registered = handlers.get(name) ?? new Set();
      registered.add(handler);
      handlers.set(name, registered);
      return () => {
        registered.delete(handler);
      };
    },
    emit(name, payload) {
      for (const handler of handlers.get(name) ?? []) handler(payload as never);
    },
  };
}

export type Guard<Context> = (context: Context) => boolean;
export type Action<Context> = (context: Context) => Context;
type Rule<State extends string, Context> = State | { target: State; guard?: Guard<Context>; action?: Action<Context> };
export type Transitions<Context> = Record<string, Record<string, Rule<string, Context>>>;

// A rule is either the target state or { target, guard?, action? }
type TargetOf<R> = R extends string ? R : R extends { target: infer Target } ? Target : never;

export type TransitionEvent<T> = {
  [From in keyof T & string]: {
    [Event in keyof T[From] & string]: { from: From; event: Event; to: TargetOf<T[From][Event]> };
  }[keyof T[From] & string];
}[keyof T & string];

export type MachineEvents<T> = {
  transition: TransitionEvent<T>;
  blocked: { state: keyof T & string; event: string };
};

export type Machine<T, State extends keyof T & string, Context> = {
  readonly current: State;
  readonly context: Context;
  can(event: string): boolean;
  send<Event extends keyof T[State] & string>(
    event: Event,
  ): Machine<T, Extract<TargetOf<T[State][Event]>, keyof T & string>, Context>;
  on<Name extends keyof MachineEvents<T>>(name: Name, handler: (payload: MachineEvents<T>[Name]) => void): () => void;
};

// The machine in any of its states, as a union: switching on current narrows it
export type AnyMachine<M> =
  M extends Machine<infer T, any, infer Context>
    ? { [State in keyof T & string]: Machine<T, State, Context> }[keyof T & string]
    : never;

// Every target must be a state of the machine: an unknown target turns its property type into never
type ValidTargets<T> = {
  transitions: {
    [From in keyof T]: { [Event in keyof T[From]]: TargetOf<T[From][Event]> extends keyof T ? unknown : never };
  };
};

export function machine<const T extends Transitions<Context>, Initial extends keyof T & string, Context = undefined>(
  config: { initial: Initial; context?: Context; transitions: T } & ValidTargets<T>,
): Machine<T, Initial, Context> {
  const emitter = createEmitter<MachineEvents<T>>();
  return build<T, Initial, Context>(config.transitions, config.initial, config.context as Context, emitter);
}

function build<T, State extends keyof T & string, Context>(
  transitions: T,
  current: State,
  context: Context,
  emitter: Emitter<MachineEvents<T>>,
): Machine<T, State, Context> {
  const lookup = (event: string) => (transitions as Transitions<Context>)[current]?.[event];
  return {
    current,
    context,
    can: (event) => lookup(event) !== undefined,
    send(event) {
      const rule = lookup(event);
      if (rule === undefined) {
        emitter.emit("blocked", { state: current, event });
        throw new Error(\`"\${event}" is not allowed in state "\${current}"\`);
      }
      const { target, guard, action } = typeof rule === "string" ? { target: rule, guard: undefined, action: undefined } : rule;
      if (guard && !guard(context)) {
        emitter.emit("blocked", { state: current, event });
        throw new Error(\`guard rejected "\${event}" in state "\${current}"\`);
      }
      const next = build(transitions, target as keyof T & string, action ? action(context) : context, emitter);
      emitter.emit("transition", { from: current, event, to: target } as unknown as TransitionEvent<T>);
      return next as never;
    },
    on: emitter.on,
  };
}

// ---- demo ----
const orderFlow = machine({
  initial: "pending",
  context: { total: 499, paid: 0 },
  transitions: {
    pending: {
      pay: { target: "paid", guard: (context) => context.total > 0, action: (context) => ({ ...context, paid: context.total }) },
      cancel: "cancelled",
    },
    paid: {
      ship: { target: "shipped", guard: (context) => context.paid >= context.total },
      cancel: "cancelled",
    },
    shipped: { deliver: "delivered" },
    delivered: {},
    cancelled: {},
  },
});

orderFlow.on("transition", ({ from, event, to }) => console.log(\`\${from} --\${event}--> \${to}\`));

const delivered = orderFlow.send("pay").send("ship").send("deliver");
console.log(\`final: \${delivered.current}, paid \${delivered.context.paid}\`);

try {
  // @ts-expect-error delivered is a final state: no event can be sent
  delivered.send("cancel");
} catch (error) {
  console.log((error as Error).message);
}`,
          explain: "The demo is the proof that the API reads well: no type arguments, no casts, parameter types for `guard` and `action` inferred, and the transition log destructured with full literal types. The one deliberate mistake (`cancel` after `delivered`) is rejected by the compiler and, for untyped callers, by the runtime check, which is the two-layer design you set out to build.",
        },
      ],
      interview: [
        {
          q: "What is the type-state pattern and how would you implement it in TypeScript?",
          a: "The type of a value encodes its state, so only operations valid in that state exist on it. Implement it either with one interface per state, where each method returns the next state's interface, or generically: `Machine<T, State>` whose `send<E extends keyof T[State]>` returns `Machine<T, Target>`. The runtime object is still a normal value; the compiler rejects calls that are invalid for the state, such as sending `ship` before `pay`, or any event from a final state.",
        },
        {
          q: "How do you design the error messages of a type-heavy library?",
          a: "Treat them as UI. Put errors on the argument the user wrote, keep generic parameter names short and meaningful, and for common mistakes make the failing type a branded error (a property or literal containing the explanation) instead of a bare `never`. Test that bad code is rejected with `@ts-expect-error`; do not assert on message text. Avoid deeply nested conditional types in public signatures, because the error then shows an unreadable expansion.",
        },
        {
          q: "Your team's editor has become slow because of a type-heavy module. What do you do?",
          a: "Measure first: `tsc --extendedDiagnostics` for instantiation counts and check time, then `--generateTrace` and a flame-graph viewer to find the dominant type. Typical fixes: name and reuse intermediate types, cut recursion depth, shrink huge unions, replace deep intersections with interfaces, add explicit return types on exported functions, or simplify the API so that less is inferred. If a type buys little safety, replace it with a simpler type plus a runtime check.",
        },
      ],
    },
  ],
};

export default level;
