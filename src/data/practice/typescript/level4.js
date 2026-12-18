// TypeScript · Level 4 — Advanced. Schema: see src/data/practice/index.js.
// Code is type-checked with `tsc --noEmit` (strict) and run with `node main.ts` (types are stripped).
const level = {
  id: "ts-advanced",
  title: "Advanced",
  summary: "Generic patterns, variance, branded types, type-state builders, a typed event emitter and the strictness flags beyond strict.",
  lessons: [
    {
      id: "generic-patterns",
      title: "Generic patterns",
      summary: "Constraints and defaults, inference sites and NoInfer, const type parameters, variadic tuples, overloads vs conditional types, and typed compose/curry helpers.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "A generic is a function or type with a **type parameter**: a placeholder the compiler fills in at each call. Senior-level generics are less about writing `<T>` and more about controlling **where** T is inferred from, **how tightly** it is constrained, and **what the caller is allowed to get wrong**.",
        },
        {
          type: "code",
          label: "constraints and defaults",
          code: "// extends = a constraint: T must have at least this shape\nfunction longest<T extends { length: number }>(a: T, b: T): T {\n  return a.length >= b.length ? a : b;\n}\nlongest(\"ab\", \"abc\");        // T = string\nlongest([1], [1, 2, 3]);     // T = number[]\n\n// = a default: used when T cannot be inferred and the caller gives none\ntype ApiResult<T = unknown, E extends Error = Error> =\n  | { ok: true; value: T }\n  | { ok: false; error: E };\n\n// keyof ties one parameter to the keys of another\nfunction get<T, K extends keyof T>(obj: T, key: K): T[K] {\n  return obj[key];\n}",
        },
        {
          type: "h",
          text: "Inference sites and NoInfer",
        },
        {
          type: "p",
          text: "TypeScript collects **candidates** for each type parameter from every place it appears in the arguments (the *inference sites*) and picks a type that fits them all. Usually that is what you want. Sometimes one site should only be **checked** against T, never help decide it. Wrap that site in `NoInfer<T>` (TypeScript 5.4+).",
        },
        {
          type: "code",
          label: "NoInfer",
          code: "function createFSM<S extends string>(states: S[], initial: S) { /* ... */ }\ncreateFSM([\"idle\", \"busy\"], \"oops\");   // no error: S = \"idle\" | \"busy\" | \"oops\"\n\nfunction createFSM<S extends string>(states: S[], initial: NoInfer<S>) { /* ... */ }\ncreateFSM([\"idle\", \"busy\"], \"oops\");   // error: \"oops\" is not assignable to \"idle\" | \"busy\"",
        },
        {
          type: "h",
          text: "const type parameters",
        },
        {
          type: "p",
          text: "When you pass an object or array literal, TypeScript widens it (`\"GET\"` becomes `string`). Writing `<const T>` asks for the **most specific** type, as if the argument had `as const`. For arrays the constraint must be `readonly`, otherwise the readonly tuple cannot satisfy it and the literal falls back to the widened type.",
        },
        {
          type: "code",
          label: "const T",
          code: "function defineRoutes<const T extends readonly { path: string }[]>(routes: T): T { return routes; }\nconst r = defineRoutes([{ path: \"/a\" }, { path: \"/b\" }]);\n// T = readonly [{ readonly path: \"/a\" }, { readonly path: \"/b\" }]",
        },
        {
          type: "h",
          text: "Variadic tuple types",
        },
        {
          type: "p",
          text: "Tuples can be spread inside other tuples, and a generic `T extends unknown[]` can stand for \"any list of arguments\". That is how you type `concat`, `zip`, argument forwarding and partial application: you describe a function's parameters as a tuple and rearrange it.",
        },
        {
          type: "code",
          label: "tuples as argument lists",
          code: "type Concat<A extends unknown[], B extends unknown[]> = [...A, ...B];\ntype R = Concat<[1, 2], [\"a\"]>;               // [1, 2, \"a\"]\n\nfunction call<A extends unknown[], R>(fn: (...args: A) => R, ...args: A): R {\n  return fn(...args);\n}\nconst n = call(Math.max, 1, 2, 3);            // A inferred as [number, number, number]",
        },
        {
          type: "h",
          text: "Overloads vs conditional return types",
        },
        {
          type: "p",
          text: "When the return type depends on the argument type you have two tools. **Overloads** list each valid call shape separately and are easy to read and check. A **conditional return type** (`T extends string ? number : number[]`) is one signature, but the function body cannot prove the branch, so it needs a cast.",
        },
        {
          type: "code",
          label: "same API, two styles",
          code: "// overloads: one signature per shape, implementation is checked loosely\nfunction parse(input: string): number;\nfunction parse(input: string[]): number[];\nfunction parse(input: string | string[]): number | number[] {\n  return typeof input === \"string\" ? Number(input) : input.map(Number);\n}\n\n// conditional: one signature, the body needs a cast\nfunction parse2<T extends string | string[]>(input: T): T extends string ? number : number[] {\n  return (typeof input === \"string\" ? Number(input) : input.map(Number)) as never;\n}",
        },
        {
          type: "tip",
          text: "Prefer overloads for public APIs with a few fixed shapes. Reach for a conditional return type when the shape comes from a type parameter you do not control (for example a union that should distribute). Put the most specific overload first: the compiler picks the **first** match.",
        },
        {
          type: "h",
          text: "Typed compose and curry",
        },
        {
          type: "p",
          text: "Higher-order helpers are where inference gets tested: each step's output must become the next step's input. The classic solution is a handful of overloads (this is how RxJS and lodash type `pipe`), with a loose signature for the implementation only.",
        },
        {
          type: "code",
          label: "curry and compose",
          code: "function curry<A, B, R>(fn: (a: A, b: B) => R): (a: A) => (b: B) => R {\n  return (a) => (b) => fn(a, b);\n}\nconst add = curry((a: number, b: number) => a + b);   // (a: number) => (b: number) => number\n\nfunction compose<A, B, C>(f: (b: B) => C, g: (a: A) => B): (a: A) => C {\n  return (a) => f(g(a));                              // right to left; pipe is left to right\n}",
        },
        {
          type: "warn",
          text: "Common inference failures: **(1)** an empty literal `[]` infers `never[]`, so give it a type; **(2)** a type parameter that appears only in the return type cannot be inferred, so the caller must write it or you must add a parameter; **(3)** context-sensitive callbacks (`(x) => x.id`) are inferred **after** the other arguments, so put the argument that fixes T before the callback; **(4)** if every parameter is `T`, the compiler widens to a union, which is what `NoInfer` prevents.",
        },
      ],
      example: {
        title: "Constraints, defaults, NoInfer, const and variadic tuples",
        output: `Ravi hi 8080 GET/200 2`,
        notes: [
          "The `Equal`/`Expect` lines are compile-time assertions: if an inferred type were different, `tsc` would fail with `TS2344`. They cost nothing at runtime.",
          "`tail` splits the tuple type itself, so the result keeps one type per position (`[number, boolean]`) instead of collapsing to `(number | boolean)[]`.",
        ],
        code: "type HasId = { id: number };\n\n// Constraint: T must have an id. The Map key type comes from T[\"id\"].\nfunction indexById<T extends HasId>(items: readonly T[]): Map<T[\"id\"], T> {\n  return new Map(items.map((item) => [item.id, item] as const));\n}\n\n// Default type argument: Box<> means Box<string>.\ntype Box<T = string> = { value: T };\n\n// NoInfer: T is decided by `value` only; the fallback must fit it.\nfunction orDefault<T>(value: T | undefined, fallback: NoInfer<T>): T {\n  return value ?? fallback;\n}\n\n// const type parameter: keeps literals and makes the tuple readonly.\nfunction tuple<const T extends readonly unknown[]>(...items: T): T {\n  return items;\n}\n\n// Variadic tuple: drop the first element, keep the rest typed.\nfunction tail<Head, Rest extends unknown[]>(items: [Head, ...Rest]): Rest {\n  const [, ...rest] = items;\n  return rest;\n}\n\ntype Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;\ntype Expect<T extends true> = T;\n\nconst users = [\n  { id: 7, name: \"Asha\" },\n  { id: 9, name: \"Ravi\" },\n];\nconst byId = indexById(users);\nconst box: Box = { value: \"hi\" };\nconst port = orDefault(undefined as number | undefined, 8080);\nconst pair = tuple(\"GET\", 200);\nconst rest = tail([\"x\", 1, true] as [string, number, boolean]);\n\ntype Checks = [\n  Expect<Equal<typeof byId, Map<number, { id: number; name: string }>>>,\n  Expect<Equal<typeof box, { value: string }>>,\n  Expect<Equal<typeof pair, readonly [\"GET\", 200]>>,\n  Expect<Equal<typeof rest, [number, boolean]>>,\n];\n\nconsole.log(byId.get(9)?.name, box.value, port, pair.join(\"/\"), rest.length);",
      },
      challenges: [
        {
          id: "pluck",
          title: "A type-safe pluck",
          task: "`pluck` returns `unknown[]` and accepts any string key, so the assignments below do not compile and a typo like `\"email\"` would be accepted. Make it generic with `T` and a key constrained by `keyof T` so the result type is the property's type, and `\"email\"` is rejected.",
          starterErrors: ["TS2322","TS2578"],
          starter: `type User = { id: number; name: string; active: boolean };

function pluck(items: object[], key: string): unknown[] {
  return items.map((item) => (item as Record<string, unknown>)[key]);
}

const users: User[] = [
  { id: 1, name: "Asha", active: true },
  { id: 2, name: "Ravi", active: false },
  { id: 3, name: "Meena", active: true },
];

const names: string[] = pluck(users, "name");
const ids: number[] = pluck(users, "id");

// @ts-expect-error "email" is not a key of User
pluck(users, "email");

console.log(names.join(","), ids.join(","));
console.log(pluck(users, "active"));`,
          expected: `Asha,Ravi,Meena 1,2,3
[ true, false, true ]`,
          hints: [
            "You need two type parameters: the item type `T` and the key `K`.",
            "Constrain the key with `K extends keyof T` and return `T[K][]`.",
          ],
          solution: `type User = { id: number; name: string; active: boolean };

function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {
  return items.map((item) => item[key]);
}

const users: User[] = [
  { id: 1, name: "Asha", active: true },
  { id: 2, name: "Ravi", active: false },
  { id: 3, name: "Meena", active: true },
];

const names: string[] = pluck(users, "name");
const ids: number[] = pluck(users, "id");

// @ts-expect-error "email" is not a key of User
pluck(users, "email");

console.log(names.join(","), ids.join(","));
console.log(pluck(users, "active"));`,
          explain: "`K extends keyof T` links the two parameters: only real keys are accepted, and `T[K]` looks up that key's type, so `\"name\"` gives `string[]` and `\"active\"` gives `boolean[]`. The `as Record<string, unknown>` cast disappears because `item[key]` is now provably valid. This pattern (`get`, `pick`, `sortBy`) is the bread and butter of typed utility code.",
        },
        {
          id: "noinfer-const",
          title: "Stop inference where it hurts",
          task: "Two helpers infer too loosely. `pickColor` accepts `\"purple\"` because both parameters feed `T`, and `defineRoutes` widens every path to `string`. Fix both signatures (not the checks) so the compile-time checks pass.",
          check: "types",
          starterErrors: ["TS2578","TS2344"],
          starter: `function pickColor<T extends string>(options: T[], chosen: T): T {
  return chosen;
}

type Route = { path: string; auth: boolean };

function defineRoutes<T extends readonly Route[]>(routes: T): T {
  return routes;
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const ok = pickColor(["red", "green"], "red");
type _OkIsUnion = Expect<Equal<typeof ok, "red" | "green">>;

// @ts-expect-error "purple" is not one of the options
pickColor(["red", "green"], "purple");

const routes = defineRoutes([
  { path: "/login", auth: false },
  { path: "/me", auth: true },
]);
type Paths = (typeof routes)[number]["path"];
type _PathsAreLiterals = Expect<Equal<Paths, "/login" | "/me">>;`,
          hints: [
            "For `pickColor` the second argument should be **checked** against `T`, not help infer it. Wrap it in `NoInfer<T>`.",
            "For `defineRoutes`, add the `const` modifier to the type parameter. The constraint must be a `readonly` array, which it already is.",
          ],
          solution: `function pickColor<T extends string>(options: T[], chosen: NoInfer<T>): T {
  return chosen;
}

type Route = { path: string; auth: boolean };

function defineRoutes<const T extends readonly Route[]>(routes: T): T {
  return routes;
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const ok = pickColor(["red", "green"], "red");
type _OkIsUnion = Expect<Equal<typeof ok, "red" | "green">>;

// @ts-expect-error "purple" is not one of the options
pickColor(["red", "green"], "purple");

const routes = defineRoutes([
  { path: "/login", auth: false },
  { path: "/me", auth: true },
]);
type Paths = (typeof routes)[number]["path"];
type _PathsAreLiterals = Expect<Equal<Paths, "/login" | "/me">>;`,
          explain: "In the starter, `T` gets candidates from both arguments and becomes `\"red\" | \"green\" | \"purple\"`, so nothing is rejected. `NoInfer<T>` removes that site from inference, so `T` comes from `options` alone and the second argument is validated. For the routes, a plain `T extends readonly Route[]` widens `\"/login\"` to `string` because object literal properties are mutable; `<const T>` infers the literal tuple, which is what makes `Paths` a precise union you can use for typed navigation.",
        },
        {
          id: "partial",
          title: "Partial application with variadic tuples",
          task: "Write a typed `partial(fn, ...preset)` that binds the **leading** arguments of `fn` and returns a function taking the rest. The starter uses `any`, so the `@ts-expect-error` lines in the tests are unused and `tsc` fails. Describe `fn`'s parameters as a tuple split in two, `[...A, ...B]`, and return a function taking `B`.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `// TODO: replace the \`any\`s with type parameters so the compiler checks every call.
export function partial(fn: (...args: any[]) => any, ...preset: any[]): (...rest: any[]) => any {
  return (...rest) => fn(...preset, ...rest);
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { partial } from "./main.ts";

function label(currency: string, amount: number, suffix: string): string {
  return \`\${currency} \${amount}\${suffix}\`;
}

test("binds leading arguments", () => {
  const inr = partial(label, "INR");
  assert.equal(inr(500, "/-"), "INR 500/-");
  const inr500 = partial(label, "INR", 500);
  assert.equal(inr500("/-"), "INR 500/-");
});

test("binding everything gives a zero-argument function", () => {
  const all = partial(label, "INR", 1, "!");
  assert.equal(all(), "INR 1!");
});

test("the remaining parameters are type-checked", () => {
  const inr = partial(label, "INR");
  const text: string = inr(1, "!");
  assert.equal(text, "INR 1!");
  // @ts-expect-error amount must be a number
  inr("1", "!");
  // @ts-expect-error the suffix is missing
  inr(1);
});

test("the preset arguments are type-checked", () => {
  // @ts-expect-error the first parameter is a string
  partial(label, 5);
  // @ts-expect-error there are only three parameters
  partial(label, "INR", 1, "!", "extra");
});`,
          hints: [
            "Type parameters: `A` for the bound arguments, `B` for the remaining ones, `R` for the result. Both lists extend `unknown[]`.",
            "`fn: (...args: [...A, ...B]) => R`, and the rest parameter `...preset: A` lets the compiler infer `A` from what you actually pass.",
            "Return `(...rest: B) => R`. The body is unchanged.",
          ],
          solution: `export function partial<A extends unknown[], B extends unknown[], R>(
  fn: (...args: [...A, ...B]) => R,
  ...preset: A
): (...rest: B) => R {
  return (...rest) => fn(...preset, ...rest);
}`,
          explain: "The compiler infers `A` from the preset arguments, then solves `B` as whatever is left of `fn`'s parameter list. Everything stays checked: a wrong preset type, too many presets, a wrong remaining argument or a missing one are all compile errors, which the tests prove with `@ts-expect-error`. The same technique types argument forwarding, wrappers and decorators without losing the original signature.",
        },
        {
          id: "typed-pipe",
          title: "A typed pipe",
          task: "`pipe` chains functions left to right, but its signature is all `any`, so a broken chain compiles. Write overloads for one to four steps so each step's input is the previous step's output, the result takes the first step's input and returns the last step's output. Keep a loose signature for the implementation only (use `unknown`, not `any`).",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `// TODO: type the chain so each step's output is the next step's input.
export function pipe(...fns: Array<(input: any) => any>): (input: any) => any {
  return (input) => fns.reduce((acc, fn) => fn(acc), input);
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { pipe } from "./main.ts";

const trim = (text: string) => text.trim();
const words = (text: string) => text.split(/\\s+/);
const count = (list: string[]) => list.length;
const double = (n: number) => n * 2;

test("runs the steps left to right", () => {
  assert.equal(pipe(trim)("  hi  "), "hi");
  assert.equal(pipe(trim, words)(" a b ").length, 2);
  assert.equal(pipe(trim, words, count)(" a b c "), 3);
  assert.equal(pipe(trim, words, count, double)(" a b c "), 6);
});

test("the result type is the last step's output", () => {
  const wordCount = pipe(trim, words, count);
  const n: number = wordCount("one two");
  assert.equal(n, 2);
  // @ts-expect-error the pipeline returns a number, not a string
  const s: string = wordCount("one two");
  assert.equal(typeof s, "number");
});

test("the input type is the first step's input", () => {
  const wordCount = pipe(trim, words, count);
  // @ts-expect-error the pipeline takes a string
  const bad = () => wordCount(42);
  assert.equal(typeof bad, "function");
});

test("a step must accept the previous step's output", () => {
  // @ts-expect-error count returns a number, trim needs a string
  pipe(count, trim);
  // @ts-expect-error words returns string[], double needs a number
  pipe(trim, words, double);
});`,
          hints: [
            "One overload per arity: `pipe<A, B>(f1: (a: A) => B): (a: A) => B`, then `pipe<A, B, C>(f1: (a: A) => B, f2: (b: B) => C): (a: A) => C`, and so on.",
            "Chain the letters: the output letter of step n is the input letter of step n + 1.",
            "The implementation signature is not visible to callers, so it can be `(...fns: Array<(input: unknown) => unknown>): (input: unknown) => unknown`.",
          ],
          solution: `export function pipe<A, B>(f1: (a: A) => B): (a: A) => B;
export function pipe<A, B, C>(f1: (a: A) => B, f2: (b: B) => C): (a: A) => C;
export function pipe<A, B, C, D>(f1: (a: A) => B, f2: (b: B) => C, f3: (c: C) => D): (a: A) => D;
export function pipe<A, B, C, D, E>(
  f1: (a: A) => B,
  f2: (b: B) => C,
  f3: (c: C) => D,
  f4: (d: D) => E,
): (a: A) => E;
export function pipe(...fns: Array<(input: unknown) => unknown>): (input: unknown) => unknown {
  return (input) => fns.reduce((acc, fn) => fn(acc), input);
}`,
          explain: "Each overload threads one more type parameter through the chain. A mismatch such as `pipe(count, trim)` fails because `B` would have to be both `number` and `string`. The implementation signature is only checked for compatibility with the overloads, so it can be loose. This is exactly how libraries like RxJS type `pipe`. The cost of overloads is that you must cap the arity; a recursive conditional type can remove that cap but is much harder to read.",
        },
      ],
      interview: [
        {
          q: "What does `NoInfer<T>` do and when would you use it?",
          a: "It marks a position where T must not be used as an inference candidate, so the type is decided by the other sites and this one is only checked against it. Typical uses are default or initial values (`fallback: NoInfer<T>`), a state-machine's initial state, and any API where one argument should be validated against another instead of widening the type parameter.",
        },
        {
          q: "When do you choose overloads over a conditional return type?",
          a: "Overloads when there are a few fixed call shapes: each one is readable, the implementation is checked loosely against them and error messages are clearer. A conditional return type when the output type is computed from a type parameter (it distributes over unions and composes with other types) but accept that the body needs a cast, because the compiler cannot narrow the return type from the argument. Never mix them without a reason: overload order matters, the first match wins.",
        },
        {
          q: "Why does `<const T>` need a readonly array constraint?",
          a: "A const type parameter infers the argument as if it had `as const`, which makes arrays readonly tuples. A readonly tuple is not assignable to a mutable `T[]` constraint, so inference fails and falls back to the widened type. Constraining to `readonly X[]` lets the literal through.",
        },
      ],
    },
    {
      id: "variance-assignability",
      title: "Variance & assignability",
      summary: "Covariance, contravariance and invariance, strictFunctionTypes, in/out annotations, readonly arrays, union and intersection assignability, excess property checks.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "TypeScript is **structural**: a value fits a type if it has the right shape, whatever it is called. **Variance** answers a follow-up question: if `Dog` is assignable to `Animal`, is `Box<Dog>` assignable to `Box<Animal>`? The answer depends on where the type parameter is used inside `Box`.",
        },
        {
          type: "list",
          items: [
            "**Covariant** (same direction): T only in output positions (return types, readonly properties). `Producer<Dog>` is a `Producer<Animal>`.",
            "**Contravariant** (reversed): T only in input positions (parameters). `Consumer<Animal>` is a `Consumer<Dog>`, because something that handles every animal handles dogs.",
            "**Invariant**: T in both positions (a mutable property, a getter plus a setter). Neither direction is safe, so only `Box<Dog>` fits `Box<Dog>`.",
            "**Bivariant**: either direction is accepted. This is unsound; TypeScript allows it in two places (methods and arrays) for convenience.",
          ],
        },
        {
          type: "code",
          label: "the four positions",
          code: "type Producer<T> = () => T;             // covariant\ntype Consumer<T> = (value: T) => void;  // contravariant (under strictFunctionTypes)\ntype Cell<T> = { get(): T; set(v: T): void }; // invariant in theory\n\nconst dogs: Producer<Dog> = ...;\nconst animals: Producer<Animal> = dogs;      // ok\nconst printAnimal: Consumer<Animal> = ...;\nconst printDog: Consumer<Dog> = printAnimal; // ok",
        },
        {
          type: "h",
          text: "strictFunctionTypes and method bivariance",
        },
        {
          type: "p",
          text: "With `strict` on, parameters of **function types** are checked contravariantly. But anything declared with **method syntax** (`handle(d: Dog): void`) stays bivariant, so classes and interfaces written with methods are accepted even when unsound. Declare it as a property (`handle: (d: Dog) => void`) and you get the strict check.",
        },
        {
          type: "warn",
          text: "Arrays are covariant in TypeScript, which is unsound: a `Dog[]` is assignable to `Animal[]`, and then `push` can put a cat into the dog array. Use `readonly Animal[]` for parameters you only read: it is sound, and it also accepts both `Animal[]` and `readonly Dog[]`.",
        },
        {
          type: "h",
          text: "in and out annotations",
        },
        {
          type: "p",
          text: "You can state a type parameter's variance yourself with `out T` (covariant), `in T` (contravariant) or `in out T` (invariant). The compiler verifies the annotation against the structure (error `TS2636` when it lies), speeds up checking of big generic types, and, crucially, can **enforce** invariance on method-style interfaces that would otherwise be bivariant.",
        },
        {
          type: "code",
          label: "annotations",
          code: "interface Source<out T> { get(): T }\ninterface Sink<in T> { accept(value: T): void }\ninterface Store<in out T> { get(): T; set(value: T): void }\n\ninterface Bad<out T> { accept: (value: T) => void }  // TS2636: T is used contravariantly",
        },
        {
          type: "h",
          text: "Unions, intersections and structure",
        },
        {
          type: "list",
          items: [
            "**Unions** widen: `A` is assignable to `A | B`, but `A | B` is only assignable to `A` if **both** members are.",
            "**Intersections** narrow: `A & B` is assignable to `A` and to `B`. An intersection of conflicting property types collapses to `never` for that property.",
            "A function accepting `(A | B)` can be used where a function accepting only `A` is expected (parameters are contravariant).",
            "**Excess property checks** apply only to *fresh* object literals assigned directly to a typed target. The same object passed through a variable is accepted, because structural typing only needs the required members.",
            "**Weak type detection**: a type whose properties are all optional rejects a value that shares none of them.",
          ],
        },
        {
          type: "tip",
          text: "Design rule: **accept the widest type you only read (`readonly T[]`, `Iterable<T>`, `Readonly<T>`), return the narrowest you produce.** Parameters are contravariant, results are covariant: a signature that follows this rule composes without casts.",
        },
      ],
      example: {
        title: "Variance in practice, including the unsound corners",
        output: `producer: Bruno
animal: Bruno
bark is undefined although the type says Dog
handlers: function function`,
        notes: [
          "The line with `@ts-expect-error` on `viaProperty` is rejected only because the handler is a function-typed **property**; the same handler in a **method** compiles. That is the whole bivariance gap.",
          "`dogs` ends up holding a plain animal, so `typeof dogs[1]?.bark` is `\"undefined\"` even though the type promises a function. The type system allowed it because arrays are covariant; `readonly` would have prevented the write.",
        ],
        code: "type Animal = { name: string };\ntype Dog = Animal & { bark(): string };\ntype Puppy = Dog & { ageMonths: number };\n\n// Covariant: T only appears in an output position (a return type).\ntype Producer<out T> = () => T;\n// Contravariant: T only appears in an input position (a parameter).\ntype Consumer<in T> = (value: T) => void;\n\nconst makeDog: Producer<Dog> = () => ({ name: \"Bruno\", bark: () => \"woof\" });\nconst makeAnimal: Producer<Animal> = makeDog; // ok: a Dog is an Animal\n\nconst describeAnimal: Consumer<Animal> = (animal) => console.log(\"animal:\", animal.name);\nconst describeDog: Consumer<Dog> = describeAnimal; // ok: handles every Animal, so handles a Dog\n\n// @ts-expect-error a Consumer<Dog> may call bark(), so it cannot stand in for a Consumer<Animal>\nconst describeAnyAnimal: Consumer<Animal> = describeDog as Consumer<Dog>;\n\n// Method shorthand is checked bivariantly, a function-typed property is not.\ninterface MethodStyle { handle(dog: Dog): void }\ninterface PropertyStyle { handle: (dog: Dog) => void }\nconst puppyOnly = (puppy: Puppy) => console.log(\"puppy months:\", puppy.ageMonths);\nconst viaMethod: MethodStyle = { handle: puppyOnly }; // compiles, but unsound\n// @ts-expect-error strictFunctionTypes: a Puppy handler cannot accept every Dog\nconst viaProperty: PropertyStyle = { handle: puppyOnly };\n\n// Arrays are covariant, which is unsound for writes. readonly arrays are sound.\nconst dogs: Dog[] = [makeDog()];\nconst animals: Animal[] = dogs; // compiles\nanimals.push({ name: \"Tom\" }); // a plain Animal is now inside the Dog[]\nconst frozen: readonly Animal[] = dogs;\n// @ts-expect-error readonly arrays have no push\nfrozen.push({ name: \"Tim\" });\n\nconsole.log(\"producer:\", makeAnimal().name);\ndescribeDog(makeDog());\nconsole.log(\"bark is\", typeof dogs[1]?.bark, \"although the type says Dog\");\nconsole.log(\"handlers:\", typeof viaMethod.handle, typeof viaProperty.handle);",
      },
      challenges: [
        {
          id: "predict-assignments",
          title: "Predict what compiles",
          task: "Each declaration below either compiles or does not. The `@ts-expect-error` directives are in the wrong places, so `tsc` complains both about unused directives (`TS2578`) and about real errors. Move the directives so that **exactly** the lines that fail have one. Do not change any code.",
          check: "types",
          starterErrors: ["TS2578","TS2322","TS2353"],
          starter: `type Animal = { name: string };
type Dog = Animal & { bark(): string };

declare const animal: Animal;
declare const dog: Dog;
declare const dogs: Dog[];
declare const feed: (animal: Animal) => void;
declare const walk: (dog: Dog) => void;
declare const value: string | number;

// Exactly the lines that do NOT compile need a \`// @ts-expect-error\` above them.
// The directives below are in the wrong places: move them.

// @ts-expect-error
const toAnimal: Animal = dog;

const toDog: Dog = animal;

const dogHandler: (dog: Dog) => void = feed;

// @ts-expect-error
const animalHandler: (animal: Animal) => void = walk;

// @ts-expect-error
const readOnlyView: readonly Animal[] = dogs;

const fresh: Animal = { name: "Tom", age: 3 };

const looseObject = { name: "Tom", age: 3 };
const viaVariable: Animal = looseObject;

const text: string = value;

// @ts-expect-error
const either: string | number = "x";`,
          hints: [
            "Ask for each line: is the source type assignable to the target? Think in terms of \"has at least these members\" and \"handles at least these inputs\".",
            "Failing lines here: Animal to Dog (missing `bark`), a Dog-only function used as an Animal handler, a fresh object literal with an extra property (excess property check), and a `string | number` into `string`.",
            "Compiling lines: Dog to Animal, an Animal handler used as a Dog handler (contravariance), a Dog[] viewed as readonly Animal[], the same object through a variable, a string into a union.",
          ],
          solution: `type Animal = { name: string };
type Dog = Animal & { bark(): string };

declare const animal: Animal;
declare const dog: Dog;
declare const dogs: Dog[];
declare const feed: (animal: Animal) => void;
declare const walk: (dog: Dog) => void;
declare const value: string | number;

// Exactly the lines that do NOT compile need a \`// @ts-expect-error\` above them.
// The directives below are in the wrong places: move them.

const toAnimal: Animal = dog;

// @ts-expect-error
const toDog: Dog = animal;

const dogHandler: (dog: Dog) => void = feed;

// @ts-expect-error
const animalHandler: (animal: Animal) => void = walk;

const readOnlyView: readonly Animal[] = dogs;

// @ts-expect-error
const fresh: Animal = { name: "Tom", age: 3 };

const looseObject = { name: "Tom", age: 3 };
const viaVariable: Animal = looseObject;

// @ts-expect-error
const text: string = value;

const either: string | number = "x";`,
          explain: "Dog to Animal and Dog[] to readonly Animal[] are covariant, so they pass. A function is contravariant in its parameter, so `(animal: Animal) => void` is a valid Dog handler but `(dog: Dog) => void` is not a valid Animal handler. The fresh literal fails the excess property check, while the identical value read through `looseObject` does not: excess checks only look at literals written in place. A union is assignable to a target only if every member is.",
        },
        {
          id: "unsound-push",
          title: "Close the unsound hole",
          task: "`describe` only reads its list but rejects a `readonly Dog[]`, and `add` lets a `Cat` be pushed into a `Dog[]` because arrays are covariant. Change the two **function signatures** (not the checks) so `describe(frozenDogs)` compiles and `add(dogs, cat)` is rejected.",
          check: "types",
          starterErrors: ["TS2345","TS2578"],
          starter: `type Animal = { name: string };
type Dog = Animal & { bark(): string };
type Cat = Animal & { meow(): string };

function describe(animals: Animal[]): string {
  return animals.map((animal) => animal.name).join(", ");
}

function add(list: Animal[], item: Animal): void {
  list.push(item);
}

// ---- checks: do not edit ----
declare const frozenDogs: readonly Dog[];
declare const dogs: Dog[];
declare const cat: Cat;
declare const dog: Dog;

describe(frozenDogs); // a read-only function must accept a read-only list of any Animal subtype

add(dogs, dog);
// @ts-expect-error a Cat must not be pushed into a Dog[]
add(dogs, cat);`,
          hints: [
            "A function that only reads should take `readonly Animal[]`: that accepts mutable and readonly lists of any Animal subtype.",
            "`add` needs the item to match the **list's** element type: make the signature generic, `T extends Animal`, with `list: T[]`.",
            "If the cat is still accepted, `T` is being inferred from both arguments. Protect the item with `NoInfer<T>`.",
          ],
          solution: `type Animal = { name: string };
type Dog = Animal & { bark(): string };
type Cat = Animal & { meow(): string };

function describe(animals: readonly Animal[]): string {
  return animals.map((animal) => animal.name).join(", ");
}

function add<T extends Animal>(list: T[], item: NoInfer<T>): void {
  list.push(item);
}

// ---- checks: do not edit ----
declare const frozenDogs: readonly Dog[];
declare const dogs: Dog[];
declare const cat: Cat;
declare const dog: Dog;

describe(frozenDogs); // a read-only function must accept a read-only list of any Animal subtype

add(dogs, dog);
// @ts-expect-error a Cat must not be pushed into a Dog[]
add(dogs, cat);`,
          explain: "`readonly Animal[]` removes every mutating method, so the covariance of arrays becomes sound and the wider parameter type is safe. For `add`, the unsound step was typing the list as `Animal[]`. Tying the item to the list's own element type through `T` (and keeping the item out of inference with `NoInfer`) makes the write position effectively invariant, which is exactly what a mutable container needs.",
        },
        {
          id: "variance-annotations",
          title: "Enforce variance with in / out",
          task: "`Sink` and `Store` are written with method syntax, so the compiler treats their type parameters bivariantly and the `@ts-expect-error` lines below are unused. Add the right variance annotation to each interface (`out`, `in` or `in out`) so unsound assignments are rejected and the sound ones still compile.",
          check: "types",
          starterErrors: ["TS2578"],
          starter: `type Animal = { name: string };
type Dog = Animal & { bark(): string };

interface Source<T> {
  get(): T;
}

interface Sink<T> {
  accept(value: T): void;
}

interface Store<T> {
  get(): T;
  set(value: T): void;
}

// ---- checks: do not edit ----
declare const dogSource: Source<Dog>;
declare const animalSink: Sink<Animal>;
declare const dogSink: Sink<Dog>;
declare const dogStore: Store<Dog>;
declare const animalStore: Store<Animal>;

const animalSource: Source<Animal> = dogSource; // producers are covariant
const sinkOfDogs: Sink<Dog> = animalSink; // consumers are contravariant

// @ts-expect-error a Sink<Dog> may call bark(), so it is not a Sink<Animal>
const unsoundSink: Sink<Animal> = dogSink;

// @ts-expect-error someone could set() a plain Animal into a Store<Dog>
const unsoundStore: Store<Animal> = dogStore;
// @ts-expect-error a Store<Animal> may hold a non-Dog, so get() is not a Dog
const unsoundStore2: Store<Dog> = animalStore;`,
          hints: [
            "`Source` only returns T, so it is **covariant**: `out T`.",
            "`Sink` only takes T as a parameter, so it is **contravariant**: `in T`.",
            "`Store` both reads and writes T, so it is **invariant**: `in out T`.",
          ],
          solution: `type Animal = { name: string };
type Dog = Animal & { bark(): string };

interface Source<out T> {
  get(): T;
}

interface Sink<in T> {
  accept(value: T): void;
}

interface Store<in out T> {
  get(): T;
  set(value: T): void;
}

// ---- checks: do not edit ----
declare const dogSource: Source<Dog>;
declare const animalSink: Sink<Animal>;
declare const dogSink: Sink<Dog>;
declare const dogStore: Store<Dog>;
declare const animalStore: Store<Animal>;

const animalSource: Source<Animal> = dogSource; // producers are covariant
const sinkOfDogs: Sink<Dog> = animalSink; // consumers are contravariant

// @ts-expect-error a Sink<Dog> may call bark(), so it is not a Sink<Animal>
const unsoundSink: Sink<Animal> = dogSink;

// @ts-expect-error someone could set() a plain Animal into a Store<Dog>
const unsoundStore: Store<Animal> = dogStore;
// @ts-expect-error a Store<Animal> may hold a non-Dog, so get() is not a Dog
const unsoundStore2: Store<Dog> = animalStore;`,
          explain: "Method-syntax members are exempt from strict parameter checks, so structurally measured variance is bivariant for `Sink` and `Store`. An explicit annotation overrides that measurement and is verified against the members (a wrong one is `TS2636`). That makes annotations the way to **opt in to soundness** on method-style APIs, and they also let the compiler skip the expensive structural comparison for large generic types.",
        },
        {
          id: "contravariant-validators",
          title: "Contravariant combinators",
          task: "A `Validator<in T>` consumes a T. Write two typed combinators. `contramap(validator, project)` adapts a `Validator<B>` to `Validator<A>` using a `project: (a: A) => B`. `both(left, right)` runs two validators over the **same** value and returns a `Validator<A & B>`. The tests include `@ts-expect-error` lines proving a value missing a required field does not compile.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export interface Validator<in T> {
  validate(value: T): string[];
}

// TODO: type these properly. Right now they accept anything and promise nothing.
export function contramap(validator: Validator<never>, project: (input: never) => unknown): Validator<unknown> {
  return { validate: (input) => validator.validate(project(input as never) as never) };
}

export function both(left: Validator<never>, right: Validator<never>): Validator<unknown> {
  return { validate: (value) => [...left.validate(value as never), ...right.validate(value as never)] };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { both, contramap, type Validator } from "./main.ts";

type Named = { name: string };
type Aged = { age: number };
type User = Named & Aged & { id: number };

const hasName: Validator<Named> = {
  validate: (value) => (value.name.trim() === "" ? ["name is empty"] : []),
};
const isAdult: Validator<Aged> = {
  validate: (value) => (value.age < 18 ? ["must be 18+"] : []),
};
const positive: Validator<number> = {
  validate: (value) => (value > 0 ? [] : ["must be positive"]),
};

test("contramap adapts a validator to a bigger input type", () => {
  const validId = contramap(positive, (user: User) => user.id);
  assert.deepEqual(validId.validate({ name: "A", age: 30, id: 0 }), ["must be positive"]);
  assert.deepEqual(validId.validate({ name: "A", age: 30, id: 5 }), []);
});

test("both combines validators of different shapes", () => {
  const validUser = both(hasName, isAdult);
  assert.deepEqual(validUser.validate({ name: " ", age: 10 }), ["name is empty", "must be 18+"]);
  assert.deepEqual(validUser.validate({ name: "Asha", age: 30 }), []);
});

test("the combined validator needs every field", () => {
  const validUser = both(hasName, isAdult);
  // @ts-expect-error age is missing
  const missingAge = () => validUser.validate({ name: "Asha" });
  // @ts-expect-error name is missing
  const missingName = () => validUser.validate({ age: 30 });
  assert.equal(typeof missingAge, "function");
  assert.equal(typeof missingName, "function");
});

test("a validator for a supertype is accepted where a subtype validator is needed", () => {
  const forUser: Validator<User> = both(hasName, isAdult);
  assert.deepEqual(forUser.validate({ name: "Asha", age: 30, id: 1 }), []);
  // @ts-expect-error a Validator<User> cannot validate a plain Named
  const forNamed: Validator<Named> = forUser;
  assert.ok(forNamed);
});`,
          hints: [
            "Both functions need two type parameters, `A` and `B`: `contramap<A, B>(validator: Validator<B>, project: (input: A) => B): Validator<A>`.",
            "`both<A, B>(left: Validator<A>, right: Validator<B>): Validator<A & B>`. A value of type `A & B` is assignable to both `A` and `B`, so both validators accept it.",
            "The bodies are one-liners: `validator.validate(project(input))` and `[...left.validate(value), ...right.validate(value)]`.",
          ],
          solution: `export interface Validator<in T> {
  validate(value: T): string[];
}

export function contramap<A, B>(validator: Validator<B>, project: (input: A) => B): Validator<A> {
  return { validate: (input) => validator.validate(project(input)) };
}

export function both<A, B>(left: Validator<A>, right: Validator<B>): Validator<A & B> {
  return { validate: (value) => [...left.validate(value), ...right.validate(value)] };
}`,
          explain: "Because `Validator` is contravariant, a validator for a small type (`Named`) can be reused for any bigger type, and combining validators produces a validator for the **intersection**, the opposite of what you get when combining producers (a union). `contramap` is the standard way to pre-process input, the same operation as `Array.prototype.map` but running backwards. The `in` annotation makes the compiler enforce this, so `Validator<User>` cannot be passed where a `Validator<Named>` is needed.",
        },
      ],
      interview: [
        {
          q: "Why is `Dog[]` assignable to `Animal[]`, and why is that a problem?",
          a: "Array element types are treated covariantly. That is convenient for reading but unsound for writing: after aliasing as `Animal[]` you can `push` a `Cat` into what is really a `Dog[]`, and no error is reported. Use `readonly Animal[]` for read-only parameters, and tie mutable writes to the element type with a generic.",
        },
        {
          q: "What is the difference between declaring a member as a method and as a function-typed property?",
          a: "Under `strictFunctionTypes`, parameters of function-typed properties are compared contravariantly, while method-syntax members are still compared bivariantly. Method syntax therefore accepts unsound substitutions (a handler for a subtype where a handler for the supertype is required). Choose property syntax, or add an `in` / `in out` annotation, when you want the strict check.",
        },
        {
          q: "Give an example where contravariance shows up in real code.",
          a: "Callbacks, comparators, validators, serializers and event handlers: anything that **consumes** a value. A `Comparator<Animal>` can sort dogs; a `Validator<Named>` can validate any user that has a name. Combining consumers yields an intersection of input requirements (`Validator<A & B>`), and `contramap` adapts a consumer to a different input type.",
        },
      ],
    },
    {
      id: "branded-types",
      title: "Branded & opaque types",
      summary: "Nominal typing through brands: smart constructors, unique-symbol brands, money and ID mix-ups, opaque types at module boundaries, and parsing at the edge.",
      minutes: 35,
      theory: [
        {
          type: "p",
          text: "Structural typing treats any two types with the same shape as the same type. That is a feature until it is not: a `UserId` and an `OrderId` are both `number`, so `ship(orderId, userId)` compiles and silently ships the wrong thing. A **brand** (also called a tag or opaque type) fakes a **nominal** type by intersecting the base type with a phantom property that only the compiler sees.",
        },
        {
          type: "code",
          label: "the pattern",
          code: "type Brand<T, Name extends string> = T & { readonly __brand: Name };\n\ntype UserId = Brand<number, \"UserId\">;\ntype OrderId = Brand<number, \"OrderId\">;\n\nconst u = 7 as UserId;                  // the cast: do this in ONE place\nconst n: number = u;                    // ok: a brand is a subtype of its base\nconst bad: UserId = 7;                  // error: number is not UserId\nfunction ship(user: UserId, order: OrderId) {}\nship(u, 42 as OrderId);                 // ok\nship(42 as OrderId, u);                 // error: swapped",
        },
        {
          type: "h",
          text: "unique symbol brands",
        },
        {
          type: "p",
          text: "A string key such as `__brand` can collide with a real property and shows up in autocomplete. Keying the brand with a **`unique symbol`** makes it impossible to forge accidentally and invisible to users. Declare it with `declare const`: it is erased entirely, nothing exists at runtime.",
        },
        {
          type: "code",
          label: "symbol brand",
          code: "declare const brand: unique symbol;\ntype Brand<T, Name extends string> = T & { readonly [brand]: Name };",
        },
        {
          type: "h",
          text: "Smart constructors",
        },
        {
          type: "p",
          text: "A brand is only as strong as the places that mint it. Put the cast inside a **smart constructor** that validates first, and never cast anywhere else. Then holding a `UserId` is **proof** that the check ran, so downstream code does not re-validate.",
        },
        {
          type: "h",
          text: "Parse, don't validate",
        },
        {
          type: "p",
          text: "A validator (`isEmail(s): boolean`) throws its knowledge away: the caller still holds a plain string. A **parser** (`parseEmail(s): Result<Email, string>`) returns a more precise type, so the knowledge is carried in the type. Do the parsing once, at the edge (HTTP handler, queue consumer, config loader), and let the rest of the program accept only the refined types.",
        },
        {
          type: "code",
          label: "a validator vs a parser",
          code: "// validate: knowledge is lost\nfunction isEmail(s: string): boolean { /* ... */ }\n\n// parse: knowledge is kept\nfunction parseEmail(s: string): Result<Email, string> { /* ... */ }\n\n// type guard flavour: narrows in place\nfunction isEmail(s: string): s is Email { /* ... */ }",
        },
        {
          type: "h",
          text: "Opaque types at module boundaries",
        },
        {
          type: "p",
          text: "Export the **type** and the **constructor**, keep the brand symbol private. Other modules can then produce a `Paise` only by calling `paise()`, and cannot name the hidden key to forge one. Combined with a generic brand (`Id<\"User\">`) one factory covers every entity.",
        },
        {
          type: "warn",
          text: "Brands do not exist at runtime. `JSON.parse`, database drivers and `as` casts all hand you plain values, and arithmetic on a branded number returns a plain `number` (so `a + b` must be re-branded). A brand protects against **mix-ups in your own code**, not against bad external data: that still needs the parser at the boundary.",
        },
        {
          type: "tip",
          text: "Good candidates for brands: IDs of different entities, units (paise vs rupees, ms vs seconds), validated strings (email, slug, non-empty), sanitised HTML, and \"already authorised\" tokens. Bad candidates: anything where a plain type already makes mix-ups impossible.",
        },
      ],
      example: {
        title: "Branded IDs and money units",
        output: `order 42 ships to user 7
INR 24.99 8`,
        notes: [
          "The three `@ts-expect-error` lines are the whole point: swapped arguments, a bare number and the wrong unit are all compile errors, yet there is **no runtime cost**: the output never mentions a brand.",
          "`addPaise` has to cast its result: `a + b` is a plain `number`. The cast stays inside the small module that owns the type.",
        ],
        code: "// The brand exists only in the type system: no property is ever created at runtime.\ndeclare const brand: unique symbol;\ntype Brand<T, Name extends string> = T & { readonly [brand]: Name };\n\ntype UserId = Brand<number, \"UserId\">;\ntype OrderId = Brand<number, \"OrderId\">;\ntype Paise = Brand<number, \"Paise\">;\ntype Rupees = Brand<number, \"Rupees\">;\n\n// Smart constructors are the only place that validates and casts.\nfunction userId(value: number): UserId {\n  if (!Number.isInteger(value) || value <= 0) throw new RangeError(`invalid UserId: ${value}`);\n  return value as UserId;\n}\n\nfunction orderId(value: number): OrderId {\n  if (!Number.isInteger(value) || value <= 0) throw new RangeError(`invalid OrderId: ${value}`);\n  return value as OrderId;\n}\n\nconst rupees = (value: number): Rupees => value as Rupees;\nconst toPaise = (amount: Rupees): Paise => Math.round(amount * 100) as Paise;\nconst addPaise = (a: Paise, b: Paise): Paise => (a + b) as Paise;\nconst formatPaise = (amount: Paise): string => `INR ${(amount / 100).toFixed(2)}`;\n\nfunction ship(user: UserId, order: OrderId): string {\n  return `order ${order} ships to user ${user}`;\n}\n\nconst total = addPaise(toPaise(rupees(19.99)), toPaise(rupees(5)));\n\n// A brand is a subtype of its base type, so reads need no conversion.\nconst asNumber: number = userId(7);\n\n// @ts-expect-error arguments swapped: an OrderId is not a UserId\nship(orderId(42), userId(7));\n// @ts-expect-error a bare number is not a UserId\nship(7, orderId(42));\n// @ts-expect-error Rupees and Paise are different units\nformatPaise(rupees(5));\n\nconsole.log(ship(userId(7), orderId(42)));\nconsole.log(formatPaise(total), asNumber + 1);",
      },
      challenges: [
        {
          id: "brand-ids",
          title: "Stop mixing up IDs",
          task: "`UserId` and `OrderId` are both plain `number`, so the swapped call in the starter compiles and the `@ts-expect-error` above it is unused. Brand both types with `Brand<number, ...>` and make the constructors `userId` and `orderId` validate (positive integers only, otherwise throw a `RangeError` with the message `invalid UserId: -1`) before casting.",
          starterErrors: ["TS2578"],
          starter: `type Brand<T, Name extends string> = T & { readonly __brand: Name };

type UserId = number; // TODO: brand it
type OrderId = number; // TODO: brand it

function userId(value: number): UserId {
  return value; // TODO: reject anything that is not a positive integer
}

function orderId(value: number): OrderId {
  return value; // TODO: reject anything that is not a positive integer
}

function describe(user: UserId, order: OrderId): string {
  return \`user \${user} placed order \${order}\`;
}

console.log(describe(userId(7), orderId(42)));

// @ts-expect-error the arguments are swapped, the compiler must notice
const swapped = () => describe(orderId(42), userId(7));
void swapped;

try {
  userId(-1);
} catch (error) {
  console.log(error instanceof RangeError ? error.message : "unexpected error");
}`,
          expected: `user 7 placed order 42
invalid UserId: -1`,
          hints: [
            "`type UserId = Brand<number, \"UserId\">` and the same for `OrderId`.",
            "Validate with `Number.isInteger(value) && value > 0`, then `return value as UserId`: the cast belongs inside the constructor.",
            "Build the message from the type name and the bad value with a template string, so the output reads `invalid UserId: -1`.",
          ],
          solution: `type Brand<T, Name extends string> = T & { readonly __brand: Name };

type UserId = Brand<number, "UserId">;
type OrderId = Brand<number, "OrderId">;

function userId(value: number): UserId {
  if (!Number.isInteger(value) || value <= 0) throw new RangeError(\`invalid UserId: \${value}\`);
  return value as UserId;
}

function orderId(value: number): OrderId {
  if (!Number.isInteger(value) || value <= 0) throw new RangeError(\`invalid OrderId: \${value}\`);
  return value as OrderId;
}

function describe(user: UserId, order: OrderId): string {
  return \`user \${user} placed order \${order}\`;
}

console.log(describe(userId(7), orderId(42)));

// @ts-expect-error the arguments are swapped, the compiler must notice
const swapped = () => describe(orderId(42), userId(7));
void swapped;

try {
  userId(-1);
} catch (error) {
  console.log(error instanceof RangeError ? error.message : "unexpected error");
}`,
          explain: "Once the two types carry different brands, neither is assignable to the other and the swapped call is rejected at compile time. The constructors are the only places allowed to cast, and they validate first, so any `UserId` you hold is known to be a positive integer. The swapped call is wrapped in a function that is never called, because the compiler error is what matters, not the runtime behaviour.",
        },
        {
          id: "money-units",
          title: "Paise vs rupees",
          task: "Money bugs are classic unit mix-ups. Export branded `Paise` and `Rupees` types (use a `unique symbol` brand) so `formatINR` only takes `Paise`, `addPaise` only adds `Paise`, and a bare number is rejected. `paise()` must accept only non-negative integers and `rupees()` only finite non-negative numbers (otherwise throw a `RangeError`).",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export type Paise = number; // TODO: a branded number
export type Rupees = number; // TODO: a branded number

export function paise(value: number): Paise {
  return value; // TODO: only non-negative integers
}

export function rupees(value: number): Rupees {
  return value;
}

export function toPaise(amount: Rupees): Paise {
  return Math.round(amount * 100);
}

export function addPaise(a: Paise, b: Paise): Paise {
  return a + b;
}

export function formatINR(amount: Paise): string {
  return \`INR \${(amount / 100).toFixed(2)}\`;
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { addPaise, formatINR, paise, rupees, toPaise } from "./main.ts";

test("converts and adds in paise", () => {
  const total = addPaise(toPaise(rupees(19.99)), paise(501));
  assert.equal(total, 2500);
  assert.equal(formatINR(total), "INR 25.00");
});

test("constructors reject bad amounts", () => {
  assert.throws(() => paise(1.5), RangeError);
  assert.throws(() => paise(-1), RangeError);
  assert.throws(() => rupees(Number.NaN), RangeError);
});

test("units cannot be mixed up", () => {
  const price = rupees(5);
  // @ts-expect-error Rupees is not Paise
  const wrongUnit = () => formatINR(price);
  // @ts-expect-error a bare number is not Paise
  const bareNumber = () => formatINR(500);
  // @ts-expect-error cannot add Rupees to Paise
  const mixed = () => addPaise(paise(100), price);
  assert.equal(typeof wrongUnit, "function");
  assert.equal(typeof bareNumber, "function");
  assert.equal(typeof mixed, "function");
});

test("a branded value still works as a number", () => {
  const amount: number = paise(250);
  assert.equal(amount / 100, 2.5);
});`,
          hints: [
            "`declare const unit: unique symbol;` then `type Unit<Name extends string> = number & { readonly [unit]: Name }`.",
            "`export type Paise = Unit<\"Paise\">` and the same for `Rupees`.",
            "Re-brand the results of arithmetic: `addPaise` and `toPaise` can call `paise(...)` so the result is validated too.",
          ],
          solution: `declare const unit: unique symbol;
type Unit<Name extends string> = number & { readonly [unit]: Name };

export type Paise = Unit<"Paise">;
export type Rupees = Unit<"Rupees">;

export function paise(value: number): Paise {
  if (!Number.isInteger(value) || value < 0) throw new RangeError(\`not a paise amount: \${value}\`);
  return value as Paise;
}

export function rupees(value: number): Rupees {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(\`not a rupee amount: \${value}\`);
  return value as Rupees;
}

export function toPaise(amount: Rupees): Paise {
  return paise(Math.round(amount * 100));
}

export function addPaise(a: Paise, b: Paise): Paise {
  return paise(a + b);
}

export function formatINR(amount: Paise): string {
  return \`INR \${(amount / 100).toFixed(2)}\`;
}`,
          explain: "The two aliases are structurally different (the brand value differs), so the compiler keeps the units apart. Arithmetic returns a plain `number`, so each function that produces money goes back through `paise()`: it re-validates (`1.5` paise would be caught) and restores the brand. `toPaise` rounds once, in one place, which is the other benefit of a typed unit: the conversion has exactly one home.",
        },
        {
          id: "parse-at-the-edge",
          title: "Parse, don't validate",
          task: "`isEmail` returns a boolean, which tells downstream code nothing. Export a branded `Email` type and make `parseEmail` trim and lower-case the input, return `{ ok: false, error: \"invalid email: <input>\" }` when it does not match, and otherwise `{ ok: true, value }` with a branded value. `welcomeMessage` must only accept an `Email`. Remove `isEmail`.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export type Email = string; // TODO: a branded string

// Validate-style: returns a boolean, so callers can forget to call it.
export function isEmail(input: string): boolean {
  return /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(input.trim());
}

// TODO: parse instead of validate. Trim, lower-case, and return an Email only when valid.
export function parseEmail(input: string): Result<Email, string> {
  return { ok: true, value: input };
}

export function welcomeMessage(to: Email): string {
  return \`Welcome, \${to}\`;
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEmail, welcomeMessage } from "./main.ts";

test("normalises and accepts a valid address", () => {
  const result = parseEmail("  Asha@Example.COM ");
  assert.deepEqual(result, { ok: true, value: "asha@example.com" });
});

test("rejects an invalid address with a reason", () => {
  const result = parseEmail("not-an-email");
  assert.deepEqual(result, { ok: false, error: "invalid email: not-an-email" });
});

test("only a parsed Email reaches the business logic", () => {
  const result = parseEmail("ravi@example.com");
  if (!result.ok) throw new Error("expected a valid email");
  assert.equal(welcomeMessage(result.value), "Welcome, ravi@example.com");

  // @ts-expect-error a raw string has not been parsed
  const raw = () => welcomeMessage("ravi@example.com");
  assert.equal(typeof raw, "function");
});

test("the value is only reachable after checking ok", () => {
  const result = parseEmail("x@y.zz");
  // @ts-expect-error value does not exist on the failure case
  const early = () => result.value;
  assert.equal(typeof early, "function");
});`,
          hints: [
            "Brand the string: `declare const emailBrand: unique symbol` and `export type Email = string & { readonly [emailBrand]: true }`.",
            "Normalise first (`input.trim().toLowerCase()`), test the pattern on the normalised string, and report the **original** input in the error.",
            "Cast only on the success path: `value: normalised as Email`.",
          ],
          solution: `declare const emailBrand: unique symbol;

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export type Email = string & { readonly [emailBrand]: true };

const EMAIL_PATTERN = /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/;

export function parseEmail(input: string): Result<Email, string> {
  const normalised = input.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalised)) {
    return { ok: false, error: \`invalid email: \${input}\` };
  }
  return { ok: true, value: normalised as Email };
}

export function welcomeMessage(to: Email): string {
  return \`Welcome, \${to}\`;
}`,
          explain: "The result type is a discriminated union, so a caller must check `ok` before touching `value` (the test shows the compile error otherwise). The only way to obtain an `Email` is `parseEmail`, so every function downstream can assume a normalised, valid address without checking again. Normalising inside the parser also means two spellings of the same address never reach your database as different values.",
        },
        {
          id: "typed-ids",
          title: "One factory, every entity",
          task: "Write a generic `Id<Entity>` brand and a `createIdKind(prefix)` factory. `createIdKind(\"usr\").next(42)` returns the string `\"usr_000042\"` typed as `Id<\"usr\">`; `parse(raw)` returns the same type when `raw` matches `<prefix>_<6 digits>`, otherwise `undefined`. Capture the literal prefix with a **const type parameter** so `Id<\"usr\">` and `Id<\"ord\">` are different types.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export type Id<Entity extends string> = string; // TODO: brand it with the entity name

export interface IdKind<Entity extends string> {
  next(sequence: number): Id<Entity>;
  parse(raw: string): Id<Entity> | undefined;
}

// TODO: capture the literal prefix ("usr", "ord") so each kind produces its own Id type.
export function createIdKind(prefix: string): IdKind<string> {
  const pattern = new RegExp(\`^\${prefix}_\\\\d{6}$\`);
  return {
    next: (sequence) => \`\${prefix}_\${String(sequence).padStart(6, "0")}\`,
    parse: (raw) => (pattern.test(raw) ? raw : undefined),
  };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { createIdKind, type Id } from "./main.ts";

const userIds = createIdKind("usr");
const orderIds = createIdKind("ord");

function loadUser(id: Id<"usr">): string {
  return \`loading \${id}\`;
}

test("generates and parses ids", () => {
  assert.equal(userIds.next(42), "usr_000042");
  assert.equal(orderIds.next(7), "ord_000007");
  assert.equal(userIds.parse("usr_000042"), "usr_000042");
  assert.equal(userIds.parse("ord_000042"), undefined);
  assert.equal(userIds.parse("usr_42"), undefined);
});

test("an id is only usable for its own entity", () => {
  assert.equal(loadUser(userIds.next(1)), "loading usr_000001");

  // @ts-expect-error an order id is not a user id
  const wrongEntity = () => loadUser(orderIds.next(1));
  // @ts-expect-error a raw string is not an id
  const rawString = () => loadUser("usr_000001");
  assert.equal(typeof wrongEntity, "function");
  assert.equal(typeof rawString, "function");
});

test("parse returns an id or undefined", () => {
  const parsed = userIds.parse("usr_000009");
  if (parsed === undefined) throw new Error("expected an id");
  assert.equal(loadUser(parsed), "loading usr_000009");
});`,
          hints: [
            "Brand with the entity name: `export type Id<Entity extends string> = string & { readonly [idBrand]: Entity }`.",
            "Make the factory generic: `createIdKind<const Entity extends string>(prefix: Entity): IdKind<Entity>`.",
            "Cast in exactly two places, `next` and the successful branch of `parse`: `as Id<Entity>`.",
          ],
          solution: `declare const idBrand: unique symbol;

export type Id<Entity extends string> = string & { readonly [idBrand]: Entity };

export interface IdKind<Entity extends string> {
  next(sequence: number): Id<Entity>;
  parse(raw: string): Id<Entity> | undefined;
}

export function createIdKind<const Entity extends string>(prefix: Entity): IdKind<Entity> {
  const pattern = new RegExp(\`^\${prefix}_\\\\d{6}$\`);
  return {
    next: (sequence) => \`\${prefix}_\${String(sequence).padStart(6, "0")}\` as Id<Entity>,
    parse: (raw) => (pattern.test(raw) ? (raw as Id<Entity>) : undefined),
  };
}`,
          explain: "Because the prefix is a type parameter, `createIdKind(\"usr\")` and `createIdKind(\"ord\")` return factories for different types, and the tests prove a function taking `Id<\"usr\">` rejects both an order id and a raw string. The factory is the module's only minting point, so the cast count stays at two no matter how many entities you add. This is the same idea as the opaque ID types in Rust (newtypes) or Haskell, expressed in TypeScript's type system.",
        },
      ],
      interview: [
        {
          q: "How do you create a nominal type in TypeScript, and what are the limits?",
          a: "Intersect the base type with a phantom property (`string & { readonly [brand]: \"Email\" }`), ideally keyed by a `unique symbol` so it cannot collide with real data. Create values only through a smart constructor that validates and then casts. The limit is that brands are erased: they stop mix-ups inside your code but do nothing for data from outside, and an `as` cast anywhere can forge one, so reviews should treat casts to branded types as a code smell outside the constructor.",
        },
        {
          q: "What does \"parse, don't validate\" mean in practice for a backend?",
          a: "At the edge (request body, queue message, env vars) convert untrusted input into precise types once, and return the refined type or an error. Internal functions then accept only the refined types (`Email`, `PositiveInt`, `UserId`), so invalid states cannot be represented and re-validation scattered through the code disappears. A boolean validator throws that knowledge away, a parser keeps it in the type.",
        },
        {
          q: "Why use a `unique symbol` for the brand key instead of a string like `__brand`?",
          a: "A string key is a real, visible property name: it can collide with an actual field, shows in autocomplete and can be forged by writing a literal. A `unique symbol` declared with `declare const` is only nameable by the module that owns it, never appears at runtime, and different brands cannot clash. If the symbol is not exported the type is truly opaque to other modules.",
        },
      ],
    },
    {
      id: "type-state-builders",
      title: "Type-state builders & pipelines",
      summary: "Fluent APIs that track their state in the type: required fields, this types, immutable builders, a typed query builder and a pipeline whose steps feed each other.",
      minutes: 45,
      theory: [
        {
          type: "p",
          text: "A normal builder checks at **runtime** that you set every required field (and throws if you did not). A **type-state builder** moves that check into the compiler: the builder's type records which fields are still missing, each setter returns a builder with a smaller \"missing\" set, and `build()` only exists when the set is empty. A forgotten field becomes a red squiggle, not a production error.",
        },
        {
          type: "code",
          label: "the core trick",
          code: "class Builder<in out Missing extends string> {\n  set<K extends Missing>(key: K, value: unknown): Builder<Exclude<Missing, K>> { /* ... */ }\n  build(this: Builder<never>): Result { /* ... */ }   // only callable when nothing is missing\n}\nnew Builder<\"host\" | \"port\">().set(\"host\", \"x\").build();  // error: Builder<\"port\"> is not Builder<never>",
        },
        {
          type: "list",
          items: [
            "**State in a type parameter**: the parameter is *phantom* (no value of that type exists); it only steers which methods are callable.",
            "**`this` parameter**: `build(this: Builder<never>)` declares what the receiver must look like. Calling it on any other state is an error.",
            "**Immutable steps**: each setter returns a **new** builder. A half-built builder can be reused as a template without the forks interfering.",
            "**Narrowing with `Exclude`**: `Exclude<Missing, K>` removes the field just set from the missing union.",
          ],
        },
        {
          type: "warn",
          text: "A phantom type parameter is **not compared** if nothing in the class uses it structurally: `Builder<\"port\">` is then assignable to `Builder<never>` and the `this` check passes. Add a variance annotation (`in out Missing`) or use the parameter in a member so the compiler tracks it.",
        },
        {
          type: "h",
          text: "Fluent APIs and the polymorphic this type",
        },
        {
          type: "p",
          text: "For a **mutable** fluent API on a class hierarchy, return the type `this` instead of the class name. Then a method defined on the base class returns the *subclass* when called on a subclass, so the chain keeps its extra methods. Returning the base class name loses them after the first call.",
        },
        {
          type: "code",
          label: "this vs the class name",
          code: "class Base { where(c: string): this { return this; } }\nclass Users extends Base { active(): this { return this; } }\n\nnew Users().where(\"x\").active();   // ok: where() returned Users\n// if where(): Base were declared, .active() would not exist on the result",
        },
        {
          type: "h",
          text: "A typed query builder",
        },
        {
          type: "p",
          text: "Types can carry information that is otherwise only in your head. A query builder over a row type `Row` can restrict columns to `keyof Row`, type each value as `Row[K]`, and track the selected columns in a second parameter so the **result rows are `Pick<Row, Selected>`**. Selecting two columns and reading a third is then a compile error.",
        },
        {
          type: "code",
          label: "selected columns in the type",
          code: "class Query<Row, Selected extends keyof Row = keyof Row> {\n  select<K extends keyof Row>(...cols: K[]): Query<Row, K> { /* ... */ }\n  where<K extends keyof Row>(col: K, op: \"=\" | \">\", value: Row[K]): Query<Row, Selected> { /* ... */ }\n  run(rows: Row[]): Pick<Row, Selected>[] { /* ... */ }\n}",
        },
        {
          type: "tip",
          text: "Type-checking column **names** does not make a query safe: values must still travel as parameters (`$1`, `$2`) and never be concatenated into the SQL text. Real projects usually reach for a query builder like Kysely, which is this idea taken all the way.",
        },
        {
          type: "h",
          text: "Pipelines: each output feeds the next input",
        },
        {
          type: "p",
          text: "A `Pipeline<In, Out>` is a builder whose state is the **current output type**. `step<Next>(fn: (input: Out) => Next)` returns `Pipeline<In, Next>`, so a step that does not accept the previous output is rejected. Accepting `Next | Promise<Next>` lets steps be sync or async while the result type stays `Next`. Inside the class the steps are stored loosely (`unknown`); the public signatures carry the guarantees.",
        },
      ],
      example: {
        title: "A server config builder that tracks missing fields",
        output: `{"host":"localhost","port":3000,"tls":false}
{"host":"localhost","port":443,"tls":true}`,
        notes: [
          "`base` is reused for both configs: every `set` returns a new builder, so the production setup does not touch the development one.",
          "`in out Missing` makes the phantom parameter invariant. Remove it and the premature `base.build()` stops being an error, because nothing in the class compares `Missing` structurally.",
        ],
        code: "type ServerConfig = { host: string; port: number; tls: boolean };\n\n// The type parameter lists the fields that are STILL MISSING.\nclass ServerBuilder<in out Missing extends keyof ServerConfig = keyof ServerConfig> {\n  readonly #values: Partial<ServerConfig>;\n\n  constructor(values: Partial<ServerConfig> = {}) {\n    this.#values = values;\n  }\n\n  // Setting a field removes it from the missing set. Immutable: returns a new builder.\n  set<K extends Missing>(key: K, value: ServerConfig[K]): ServerBuilder<Exclude<Missing, K>> {\n    return new ServerBuilder<Exclude<Missing, K>>({ ...this.#values, [key]: value });\n  }\n\n  // `this` parameter: only callable once nothing is missing.\n  build(this: ServerBuilder<never>): ServerConfig {\n    return this.#values as ServerConfig;\n  }\n}\n\nconst base = new ServerBuilder().set(\"host\", \"localhost\");\n\nconst dev = base.set(\"port\", 3000).set(\"tls\", false).build();\nconst prod = base.set(\"port\", 443).set(\"tls\", true).build();\n\n// @ts-expect-error port and tls are still missing\nbase.build();\n\n// @ts-expect-error \"host\" was already set, so it is no longer an allowed key\nbase.set(\"host\", \"example.com\");\n\n// @ts-expect-error the value must match the field's type\nnew ServerBuilder().set(\"port\", \"443\");\n\nconsole.log(JSON.stringify(dev));\nconsole.log(JSON.stringify(prod));",
      },
      challenges: [
        {
          id: "chain-this",
          title: "Keep the chain alive with this",
          task: "The chain in the starter breaks: `where` is declared to return `QueryBuilder`, so `.active()` does not exist on its result. Fix the return types so the whole chain type-checks, then run it.",
          starterErrors: ["TS2739","TS2339"],
          starter: `class QueryBuilder {
  protected readonly conditions: string[] = [];
  protected readonly table: string;

  constructor(table: string) {
    this.table = table;
  }

  where(condition: string): QueryBuilder {
    this.conditions.push(condition);
    return this;
  }

  toSql(): string {
    const clause = this.conditions.length > 0 ? \` WHERE \${this.conditions.join(" AND ")}\` : "";
    return \`SELECT * FROM \${this.table}\${clause}\`;
  }
}

class UserQuery extends QueryBuilder {
  constructor() {
    super("users");
  }

  active(): UserQuery {
    return this.where("active = true");
  }

  adults(): UserQuery {
    return this.where("age >= 18");
  }
}

// where() comes first and returns a plain QueryBuilder, so .active() is not found.
const query = new UserQuery().where("country = 'IN'").active().adults();
console.log(query.toSql());`,
          expected: `SELECT * FROM users WHERE country = 'IN' AND active = true AND age >= 18`,
          hints: [
            "After `where(...)` the compiler thinks it holds a plain `QueryBuilder`, which has no `active` method.",
            "Return the polymorphic type `this` instead of a class name, in the base class **and** in the subclass methods.",
          ],
          solution: `class QueryBuilder {
  protected readonly conditions: string[] = [];
  protected readonly table: string;

  constructor(table: string) {
    this.table = table;
  }

  where(condition: string): this {
    this.conditions.push(condition);
    return this;
  }

  toSql(): string {
    const clause = this.conditions.length > 0 ? \` WHERE \${this.conditions.join(" AND ")}\` : "";
    return \`SELECT * FROM \${this.table}\${clause}\`;
  }
}

class UserQuery extends QueryBuilder {
  constructor() {
    super("users");
  }

  active(): this {
    return this.where("active = true");
  }

  adults(): this {
    return this.where("age >= 18");
  }
}

const query = new UserQuery().where("country = 'IN'").active().adults();
console.log(query.toSql());`,
          explain: "`this` as a return type means \"whatever type the method was called on\". `where` called on a `UserQuery` returns a `UserQuery`, so `.active()` and `.adults()` stay available. The runtime is unchanged (each method returns `this` already); only the declared type was wrong. This is the standard way to type a mutable fluent API across inheritance.",
        },
        {
          id: "required-fields",
          title: "Required fields in the type",
          task: "Turn `RequestBuilder` into an immutable type-state builder. Track the required fields (`\"method\"` and `\"url\"`) in a type parameter, make every step return a **new** builder, and let `build()` be called only when both are set. `header` and `body` are optional and may be called at any time. The tests fork one builder into two and prove an incomplete request does not compile.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export type HttpMethod = "GET" | "POST" | "DELETE";

export interface RequestSpec {
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body?: string;
}

// TODO: track "method" and "url" in a type parameter, make every step return a NEW builder,
// and only allow build() once both are set.
export class RequestBuilder {
  private readonly spec: Partial<RequestSpec> = { headers: {} };

  method(value: HttpMethod): this {
    this.spec.method = value;
    return this;
  }

  url(value: string): this {
    this.spec.url = value;
    return this;
  }

  header(name: string, value: string): this {
    this.spec.headers = { ...this.spec.headers, [name]: value };
    return this;
  }

  body(value: string): this {
    this.spec.body = value;
    return this;
  }

  build(): RequestSpec {
    return this.spec as RequestSpec;
  }
}

export function request(): RequestBuilder {
  return new RequestBuilder();
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { request } from "./main.ts";

test("builds a complete request in any order", () => {
  const spec = request().url("/users").header("x-id", "1").method("POST").body("{}").build();
  assert.deepEqual(spec, { method: "POST", url: "/users", headers: { "x-id": "1" }, body: "{}" });
  assert.deepEqual(request().method("GET").url("/").build(), { method: "GET", url: "/", headers: {} });
});

test("builders are immutable: forks do not affect each other", () => {
  const base = request().method("GET").header("accept", "json");
  const users = base.url("/users").build();
  const orders = base.url("/orders").header("x-trace", "1").build();
  assert.equal(users.url, "/users");
  assert.deepEqual(users.headers, { accept: "json" });
  assert.equal(orders.url, "/orders");
  assert.deepEqual(orders.headers, { accept: "json", "x-trace": "1" });
});

test("build() needs both method and url", () => {
  // @ts-expect-error nothing set yet
  const none = () => request().build();
  // @ts-expect-error url is missing
  const noUrl = () => request().method("GET").build();
  // @ts-expect-error method is missing
  const noMethod = () => request().url("/").header("a", "b").build();
  assert.equal(typeof none, "function");
  assert.equal(typeof noUrl, "function");
  assert.equal(typeof noMethod, "function");
});

test("arguments are still type-checked", () => {
  // @ts-expect-error PUT is not an HttpMethod
  request().method("PUT");
  // @ts-expect-error the url must be a string
  request().url(42);
});`,
          hints: [
            "`class RequestBuilder<in out Missing extends \"method\" | \"url\" = \"method\" | \"url\">` with a constructor taking the spec so far (use `readonly #spec` instead of mutating).",
            "`method(value)` returns `RequestBuilder<Exclude<Missing, \"method\">>` built from `new RequestBuilder<...>({ ...this.#spec, method: value })`. `header` and `body` keep `Missing` unchanged.",
            "`build(this: RequestBuilder<never>): RequestSpec`. Without the `in out` annotation the incomplete builders would still be accepted.",
          ],
          solution: `export type HttpMethod = "GET" | "POST" | "DELETE";

export interface RequestSpec {
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body?: string;
}

type RequiredField = "method" | "url";

export class RequestBuilder<in out Missing extends RequiredField = RequiredField> {
  readonly #spec: Partial<RequestSpec>;

  constructor(spec: Partial<RequestSpec> = { headers: {} }) {
    this.#spec = spec;
  }

  method(value: HttpMethod): RequestBuilder<Exclude<Missing, "method">> {
    return new RequestBuilder<Exclude<Missing, "method">>({ ...this.#spec, method: value });
  }

  url(value: string): RequestBuilder<Exclude<Missing, "url">> {
    return new RequestBuilder<Exclude<Missing, "url">>({ ...this.#spec, url: value });
  }

  header(name: string, value: string): RequestBuilder<Missing> {
    return new RequestBuilder<Missing>({ ...this.#spec, headers: { ...this.#spec.headers, [name]: value } });
  }

  body(value: string): RequestBuilder<Missing> {
    return new RequestBuilder<Missing>({ ...this.#spec, body: value });
  }

  build(this: RequestBuilder<never>): RequestSpec {
    return this.#spec as RequestSpec;
  }
}

export function request(): RequestBuilder {
  return new RequestBuilder();
}`,
          explain: "Each setter copies the spec and returns a builder whose `Missing` set is smaller, so the starter's shared mutable state is gone and forks are independent (the test sets different urls on one base). `build`'s `this` parameter makes `RequestBuilder<never>` the only valid receiver, and `in out` makes the compiler actually compare the phantom parameter. The single cast (`as RequestSpec`) is the one place the code asserts \"the type-state guarantees this is complete\".",
        },
        {
          id: "typed-query",
          title: "A typed query builder",
          task: "`Query` works at runtime but accepts any string as a column and returns loose rows. Make it generic: `Query<Row, Selected>` where `select` narrows `Selected`, `where` takes a column of `Row` together with a value of that column's type, `orderBy` only accepts columns of `Row`, and `run` returns `Pick<Row, Selected>[]`. The entry point becomes `from<Row>(table)`. Keep the runtime code as it is.",
          check: "test",
          starterErrors: ["TS2558","TS2322","TS2578"],
          starter: `export type Operator = "=" | "!=" | ">" | "<";
export type Direction = "asc" | "desc";

type Condition = { column: string; op: Operator; value: unknown };
type State = {
  table: string;
  columns: readonly string[];
  conditions: readonly Condition[];
  order?: { column: string; direction: Direction };
  limit?: number;
};

const COMPARE: Record<Operator, (a: unknown, b: unknown) => boolean> = {
  "=": (a, b) => a === b,
  "!=": (a, b) => a !== b,
  ">": (a, b) => (a as number) > (b as number),
  "<": (a, b) => (a as number) < (b as number),
};

type AnyRow = Record<string, unknown>;

// TODO: make Query generic over the row type and the selected columns, and type every method.
export class Query {
  readonly #state: State;

  constructor(state: State) {
    this.#state = state;
  }

  select(...columns: string[]): Query {
    return new Query({ ...this.#state, columns });
  }

  where(column: string, op: Operator, value: unknown): Query {
    return new Query({ ...this.#state, conditions: [...this.#state.conditions, { column, op, value }] });
  }

  orderBy(column: string, direction: Direction = "asc"): Query {
    return new Query({ ...this.#state, order: { column, direction } });
  }

  limit(count: number): Query {
    return new Query({ ...this.#state, limit: count });
  }

  toSql(): { text: string; params: unknown[] } {
    const { table, columns, conditions, order, limit } = this.#state;
    let text = \`SELECT \${columns.length > 0 ? columns.join(", ") : "*"} FROM \${table}\`;
    if (conditions.length > 0) {
      text += \` WHERE \${conditions.map((c, i) => \`\${c.column} \${c.op} $\${i + 1}\`).join(" AND ")}\`;
    }
    if (order) text += \` ORDER BY \${order.column} \${order.direction.toUpperCase()}\`;
    if (limit !== undefined) text += \` LIMIT \${limit}\`;
    return { text, params: conditions.map((c) => c.value) };
  }

  run(rows: readonly AnyRow[]): AnyRow[] {
    const { columns, conditions, order, limit } = this.#state;
    let result = rows.filter((row) => conditions.every((c) => COMPARE[c.op](row[c.column], c.value)));
    if (order) {
      const { column, direction } = order;
      const sign = direction === "asc" ? 1 : -1;
      result = [...result].sort((a, b) => ((a[column] as number) < (b[column] as number) ? -sign : sign));
    }
    if (limit !== undefined) result = result.slice(0, limit);
    return columns.length === 0 ? result : result.map((row) => Object.fromEntries(columns.map((c) => [c, row[c]])));
  }
}

export function from(table: string): Query {
  return new Query({ table, columns: [], conditions: [] });
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { from } from "./main.ts";

type User = { id: number; name: string; age: number; email: string };

const users: User[] = [
  { id: 1, name: "Asha", age: 31, email: "asha@example.com" },
  { id: 2, name: "Ravi", age: 17, email: "ravi@example.com" },
  { id: 3, name: "Meena", age: 45, email: "meena@example.com" },
];

test("builds parameterised SQL", () => {
  const query = from<User>("users").select("id", "name").where("age", ">", 18).orderBy("name", "desc").limit(2);
  assert.deepEqual(query.toSql(), {
    text: "SELECT id, name FROM users WHERE age > $1 ORDER BY name DESC LIMIT 2",
    params: [18],
  });
  assert.equal(from<User>("users").toSql().text, "SELECT * FROM users");
});

test("queries are immutable", () => {
  const base = from<User>("users");
  base.where("id", "=", 1);
  assert.equal(base.toSql().text, "SELECT * FROM users");
});

test("runs against in-memory rows", () => {
  const rows = from<User>("users").select("name", "age").where("age", ">", 18).orderBy("name").run(users);
  assert.deepEqual(rows, [
    { name: "Asha", age: 31 },
    { name: "Meena", age: 45 },
  ]);
});

test("the result only has the selected columns", () => {
  const rows = from<User>("users").select("id", "name").run(users);
  const first = rows[0];
  if (!first) throw new Error("expected a row");
  const name: string = first.name;
  assert.equal(name, "Asha");
  // @ts-expect-error email was not selected
  const email = first.email;
  assert.equal(email, undefined);
});

test("columns and values are checked against the row type", () => {
  // @ts-expect-error password is not a column
  from<User>("users").select("password");
  // @ts-expect-error age is a number
  from<User>("users").where("age", ">", "18");
  // @ts-expect-error unknown sort column
  from<User>("users").orderBy("created");
});`,
          hints: [
            "Header: `class Query<Row extends object, Selected extends keyof Row = keyof Row>`. Column parameters are `keyof Row & string` because SQL identifiers are strings.",
            "`select<K extends keyof Row & string>(...columns: K[]): Query<Row, K>` and `where<K extends keyof Row & string>(column: K, op: Operator, value: Row[K]): Query<Row, Selected>`.",
            "Create the next query with an explicit type argument (`new Query<Row, K>(...)`), and let `run(rows: readonly Row[])` cast to `readonly Record<string, unknown>[]` internally and return `Pick<Row, Selected>[]`.",
          ],
          solution: `export type Operator = "=" | "!=" | ">" | "<";
export type Direction = "asc" | "desc";

type Condition = { column: string; op: Operator; value: unknown };
type State = {
  table: string;
  columns: readonly string[];
  conditions: readonly Condition[];
  order?: { column: string; direction: Direction };
  limit?: number;
};

const COMPARE: Record<Operator, (a: unknown, b: unknown) => boolean> = {
  "=": (a, b) => a === b,
  "!=": (a, b) => a !== b,
  ">": (a, b) => (a as number) > (b as number),
  "<": (a, b) => (a as number) < (b as number),
};

type AnyRow = Record<string, unknown>;

export class Query<Row extends object, Selected extends keyof Row = keyof Row> {
  readonly #state: State;

  constructor(state: State) {
    this.#state = state;
  }

  select<K extends keyof Row & string>(...columns: K[]): Query<Row, K> {
    return new Query<Row, K>({ ...this.#state, columns });
  }

  where<K extends keyof Row & string>(column: K, op: Operator, value: Row[K]): Query<Row, Selected> {
    return new Query<Row, Selected>({ ...this.#state, conditions: [...this.#state.conditions, { column, op, value }] });
  }

  orderBy(column: keyof Row & string, direction: Direction = "asc"): Query<Row, Selected> {
    return new Query<Row, Selected>({ ...this.#state, order: { column, direction } });
  }

  limit(count: number): Query<Row, Selected> {
    return new Query<Row, Selected>({ ...this.#state, limit: count });
  }

  toSql(): { text: string; params: unknown[] } {
    const { table, columns, conditions, order, limit } = this.#state;
    let text = \`SELECT \${columns.length > 0 ? columns.join(", ") : "*"} FROM \${table}\`;
    if (conditions.length > 0) {
      text += \` WHERE \${conditions.map((c, i) => \`\${c.column} \${c.op} $\${i + 1}\`).join(" AND ")}\`;
    }
    if (order) text += \` ORDER BY \${order.column} \${order.direction.toUpperCase()}\`;
    if (limit !== undefined) text += \` LIMIT \${limit}\`;
    return { text, params: conditions.map((c) => c.value) };
  }

  run(rows: readonly Row[]): Array<Pick<Row, Selected>> {
    const { columns, conditions, order, limit } = this.#state;
    const records = rows as readonly AnyRow[];
    let result = records.filter((row) => conditions.every((c) => COMPARE[c.op](row[c.column], c.value)));
    if (order) {
      const { column, direction } = order;
      const sign = direction === "asc" ? 1 : -1;
      result = [...result].sort((a, b) => ((a[column] as number) < (b[column] as number) ? -sign : sign));
    }
    if (limit !== undefined) result = result.slice(0, limit);
    const projected = columns.length === 0 ? result : result.map((row) => Object.fromEntries(columns.map((c) => [c, row[c]])));
    return projected as Array<Pick<Row, Selected>>;
  }
}

export function from<Row extends object>(table: string): Query<Row> {
  return new Query<Row>({ table, columns: [], conditions: [] });
}`,
          explain: "`Row` is fixed by `from<User>(\"users\")`, `Selected` starts as every key and `select` replaces it, so `run` can promise exactly the selected columns. `where` ties the value type to the column through `Row[K]`, which is why comparing `age` to `\"18\"` fails. Values still travel as `$1` parameters; the types only constrain which **identifiers** reach the SQL text. The runtime body needs a couple of casts at the boundary where the typed API meets untyped records, and keeping them in that one place is the trade-off every typed query builder makes.",
        },
        {
          id: "typed-pipeline",
          title: "A pipeline whose steps feed each other",
          task: "Make `Pipeline` generic as `Pipeline<In, Out>`. `pipeline<T>()` starts at `Pipeline<T, T>`, `step<Next>(name, fn)` takes a function from the current output to `Next | Promise<Next>` and returns `Pipeline<In, Next>`, and `run(input: In)` resolves to `Out`. A step that does not accept the previous output must not compile. Keep the runtime behaviour, including the \"step failed\" error.",
          check: "test",
          starterErrors: ["TS2558","TS2339","TS2322","TS2578"],
          starter: `type Step = { name: string; run: (input: unknown) => unknown };

// TODO: make Pipeline<In, Out> so each step's output type becomes the next step's input type.
export class Pipeline {
  readonly #steps: readonly Step[];

  constructor(steps: readonly Step[] = []) {
    this.#steps = steps;
  }

  step(name: string, run: (input: never) => unknown): Pipeline {
    return new Pipeline([...this.#steps, { name, run: run as (input: unknown) => unknown }]);
  }

  describe(): string[] {
    return this.#steps.map((step) => step.name);
  }

  async run(input: unknown): Promise<unknown> {
    let value = input;
    for (const step of this.#steps) {
      try {
        value = await step.run(value);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(\`step "\${step.name}" failed: \${reason}\`, { cause: error });
      }
    }
    return value;
  }
}

export function pipeline(): Pipeline {
  return new Pipeline();
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { pipeline } from "./main.ts";

const parse = pipeline<string>()
  .step("trim", (text) => text.trim())
  .step("to-number", (text) => Number(text))
  .step("double", async (n) => n * 2);

test("runs steps in order, sync and async", async () => {
  assert.equal(await parse.run("  21 "), 42);
  assert.deepEqual(parse.describe(), ["trim", "to-number", "double"]);
});

test("a pipeline is immutable", async () => {
  const base = pipeline<number>().step("inc", (n) => n + 1);
  const withDouble = base.step("double", (n) => n * 2);
  assert.equal(await base.run(1), 2);
  assert.equal(await withDouble.run(1), 4);
  assert.deepEqual(base.describe(), ["inc"]);
});

test("a failing step is reported by name", async () => {
  const failing = pipeline<string>().step("parse", (text) => {
    if (text === "") throw new Error("empty input");
    return text.length;
  });
  await assert.rejects(failing.run(""), /step "parse" failed: empty input/);
});

test("input and output types follow the steps", async () => {
  const length: number = await parse.run("1");
  assert.equal(length, 2);
  // @ts-expect-error the result is a number
  const text: string = await parse.run("1");
  assert.equal(typeof text, "number");
  // @ts-expect-error the pipeline takes a string
  const bad = () => parse.run(1);
  assert.equal(typeof bad, "function");
});

test("a step must accept the previous step's output", () => {
  // @ts-expect-error the previous step produced a number, not a string
  pipeline<string>().step("len", (text) => text.length).step("shout", (text: string) => text.toUpperCase());
});`,
          hints: [
            "`export class Pipeline<In, Out>` and `export function pipeline<T>(): Pipeline<T, T>`.",
            "`step<Next>(name: string, run: (input: Out) => Next | Promise<Next>): Pipeline<In, Next>`. Create the new pipeline with explicit type arguments: `new Pipeline<In, Next>(...)`.",
            "`async run(input: In): Promise<Out>`: keep the loop over `unknown` and cast once at the end (`value as Out`).",
          ],
          solution: `type Step = { name: string; run: (input: unknown) => unknown };

export class Pipeline<In, Out> {
  readonly #steps: readonly Step[];

  constructor(steps: readonly Step[] = []) {
    this.#steps = steps;
  }

  step<Next>(name: string, run: (input: Out) => Next | Promise<Next>): Pipeline<In, Next> {
    return new Pipeline<In, Next>([...this.#steps, { name, run: run as (input: unknown) => unknown }]);
  }

  describe(): string[] {
    return this.#steps.map((step) => step.name);
  }

  async run(input: In): Promise<Out> {
    let value: unknown = input;
    for (const step of this.#steps) {
      try {
        value = await step.run(value);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(\`step "\${step.name}" failed: \${reason}\`, { cause: error });
      }
    }
    return value as Out;
  }
}

export function pipeline<T>(): Pipeline<T, T> {
  return new Pipeline<T, T>();
}`,
          explain: "The type parameters describe the whole chain even though the steps are stored as untyped functions: the public signatures are the contract and the single `as Out` at the end is justified by them. Accepting `Next | Promise<Next>` and returning `Pipeline<In, Next>` gives sync-or-async steps with a plain result type. Because each `step` returns a **new** pipeline, a shared base can be extended in different ways, which the immutability test checks.",
        },
      ],
      interview: [
        {
          q: "How does a type-state builder make `build()` unavailable until the object is complete?",
          a: "The builder's type parameter records what is still missing. Each setter returns a builder with that field removed (`Exclude<Missing, K>`), and `build` declares a `this` parameter of `Builder<never>` so it is only callable when the set is empty. Make the parameter observable (use it in a member or add `in out`), otherwise phantom parameters are not compared and the check silently passes.",
        },
        {
          q: "Why return `this` instead of the class name from fluent methods?",
          a: "`this` is the polymorphic type of the receiver: a base-class method called on a subclass returns the subclass, so methods added by the subclass remain chainable. Returning the base class name widens the type after the first call. For immutable builders that create new instances you cannot use `this` and instead return a new generic type, which is also what lets the state type change between calls.",
        },
        {
          q: "What does a typed query builder protect you from, and what does it not?",
          a: "It checks identifiers and value types at compile time: unknown columns, a value of the wrong type for a column, selecting a column and then reading one you did not select. It does not make the query itself safe from injection: values must still be bound as parameters, and the row type is a claim about the database that can drift from the real schema unless you generate it (Kysely, Prisma and similar tools do).",
        },
      ],
    },
    {
      id: "typed-event-emitter",
      title: "A typed event emitter",
      summary: "An event map type, a generic emitter whose payloads follow the event name, void events, once and wildcard listeners, unsubscribe functions, and mapped-type tricks.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "Node's built-in `EventEmitter` types every payload as `any[]`: you can emit `\"login\"` with a number and listen with a handler that expects an object. A typed emitter fixes that with one idea: describe all events in a single **event map** type, and let every method pick its payload from that map by event name.",
        },
        {
          type: "code",
          label: "the event map",
          code: "type Events = {\n  login: { userId: string };\n  logout: void;          // no payload\n  score: number;\n};\n\nclass TypedEmitter<E extends object> {\n  on<K extends keyof E>(event: K, listener: (payload: E[K]) => void): () => void { /* ... */ }\n  emit<K extends keyof E>(event: K, payload: E[K]): void { /* ... */ }\n}\nconst bus = new TypedEmitter<Events>();\nbus.on(\"login\", (e) => e.userId);      // e: { userId: string }\nbus.emit(\"score\", \"x\");                // error: string is not number",
        },
        {
          type: "h",
          text: "keyof and indexed access do the work",
        },
        {
          type: "p",
          text: "`K extends keyof E` restricts the event name to real events, and `E[K]` looks up that one event's payload. Because `K` is inferred from the first argument, the listener's parameter and the emitted payload are both checked against the same entry. That is the same trick as `pluck` from the generic patterns lesson.",
        },
        {
          type: "warn",
          text: "Constrain the map with `E extends object`, not `Record<string, unknown>`. Interfaces have no implicit index signature, so `interface Events {...}` would be rejected by the `Record` constraint (`TS2344`) while a `type` alias happens to pass.",
        },
        {
          type: "h",
          text: "Events without a payload",
        },
        {
          type: "p",
          text: "For a `void` event you want `emit(\"logout\")` with **no** second argument, and for the others the argument is mandatory. Compute the argument list as a tuple and spread it into the rest parameter. Wrap both sides of the check in tuples (`[P] extends [void]`) so a union payload is not distributed.",
        },
        {
          type: "code",
          label: "optional payload as a rest tuple",
          code: "type EmitArgs<P> = [P] extends [void] ? [] : [payload: P];\n\nemit<K extends keyof E>(event: K, ...args: EmitArgs<E[K]>): boolean { /* ... */ }\nbus.emit(\"logout\");                // ok\nbus.emit(\"logout\", 1);             // error: expected 1 argument, got 2\nbus.emit(\"score\");                 // error: payload required",
        },
        {
          type: "h",
          text: "Unsubscribe functions, once and wildcards",
        },
        {
          type: "list",
          items: [
            "**Return an unsubscribe function** from `on`. Callers cannot lose track of the exact listener reference, and it works for inline arrow functions (`off(event, listener)` cannot).",
            "**`once`** is `on` plus an unsubscribe inside the wrapper, run before the listener so a throwing listener still unsubscribes.",
            "**Wildcard listeners** receive *every* event. Type the argument as a discriminated union built from the map: `{ [K in keyof E]: { event: K; payload: E[K] } }[keyof E]`. Checking `entry.event` then narrows `entry.payload`.",
          ],
        },
        {
          type: "code",
          label: "mapped types over the event map",
          code: "// a union with one member per event: narrowable on .event\ntype AnyEvent<E> = { [K in keyof E]: { event: K; payload: E[K] } }[keyof E];\n\n// key remapping: login -> onLogin\ntype Handlers<E> = { [K in keyof E & string as `on${Capitalize<K>}`]: (payload: E[K]) => void };",
        },
        {
          type: "tip",
          text: "Test the **types**, not just the behaviour. A line such as `// @ts-expect-error` above `bus.emit(\"login\", { userId: 1 })` turns \"the wrong payload does not compile\" into a regression test. If someone later loosens `emit` to `any`, the directive becomes unused and `tsc` fails. Wrap such calls in a function you never call so they cannot run.",
        },
        {
          type: "warn",
          text: "Inside the class you will store listeners as `Set<(payload: never) => void>` and cast once when calling them. That cast is the price of keeping the **public** API fully typed; keep it in one place and let the public signatures prove it is safe.",
        },
      ],
      example: {
        title: "A typed emitter with void events",
        output: `login: u1
logout
score: 42`,
        notes: [
          "`bus.emit(\"logout\")` takes no payload because `[void] extends [void]` makes `EmitArgs` the empty tuple. The four rejected calls live in a function that is never called, so they never run.",
          "`on` returns `() => set.delete(listener)`: calling `stop()` unsubscribes, which is why the second login prints nothing.",
        ],
        code: "type Events = {\n  login: { userId: string };\n  logout: void;\n  score: number;\n};\n\ntype Listener<Payload> = (payload: Payload) => void;\n// A void event takes no payload argument at all.\ntype EmitArgs<Payload> = [Payload] extends [void] ? [] : [payload: Payload];\n\nclass TypedEmitter<E extends object> {\n  readonly #listeners = new Map<keyof E, Set<Listener<never>>>();\n\n  // Returns an unsubscribe function, so callers never need to keep the listener around.\n  on<K extends keyof E>(event: K, listener: Listener<E[K]>): () => void {\n    const set = this.#listeners.get(event) ?? new Set<Listener<never>>();\n    set.add(listener);\n    this.#listeners.set(event, set);\n    return () => set.delete(listener);\n  }\n\n  emit<K extends keyof E>(event: K, ...args: EmitArgs<E[K]>): void {\n    const payload = (args as unknown[])[0] as E[K];\n    for (const listener of this.#listeners.get(event) ?? []) {\n      (listener as Listener<E[K]>)(payload);\n    }\n  }\n}\n\nconst bus = new TypedEmitter<Events>();\n\nconst stop = bus.on(\"login\", (event) => console.log(\"login:\", event.userId));\nbus.on(\"logout\", () => console.log(\"logout\"));\nbus.on(\"score\", (points) => console.log(\"score:\", points + 1));\n\nbus.emit(\"login\", { userId: \"u1\" });\nbus.emit(\"logout\");\nbus.emit(\"score\", 41);\nstop();\nbus.emit(\"login\", { userId: \"u2\" }); // nobody is listening any more\n\n// Never called: it only exists so the compiler has to reject each bad call.\nfunction rejectedCalls(): void {\n  // @ts-expect-error the payload of \"login\" is an object, not a string\n  bus.emit(\"login\", \"u1\");\n  // @ts-expect-error \"login\" needs its payload\n  bus.emit(\"login\");\n  // @ts-expect-error \"logout\" takes no payload\n  bus.emit(\"logout\", { userId: \"u1\" });\n  // @ts-expect-error unknown event name\n  bus.emit(\"signup\", { userId: \"u1\" });\n}",
      },
      challenges: [
        {
          id: "handler-map",
          title: "Derive handler names from the event map",
          task: "Define `Handlers<E>` with a **mapped type with key remapping**: for every event `K` in `E` there is a property `on<K capitalised>` (`login` gives `onLogin`) whose value is a function taking that event's payload. All handlers are required.",
          check: "types",
          starterErrors: ["TS18046","TS2344","TS2578"],
          starter: `type Events = {
  login: { userId: string };
  logout: void;
  score: number;
};

// TODO: for every event name, an optional-free handler named "on" + the capitalised event name,
// taking that event's payload. E.g. login -> onLogin(payload: { userId: string }) => void.
type Handlers<E> = Record<string, (payload: unknown) => void>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const handlers: Handlers<Events> = {
  onLogin: (payload) => console.log(payload.userId),
  onLogout: () => console.log("bye"),
  onScore: (points) => console.log(points + 1),
};

type _Keys = Expect<Equal<keyof Handlers<Events>, "onLogin" | "onLogout" | "onScore">>;
type _Login = Expect<Equal<Handlers<Events>["onLogin"], (payload: { userId: string }) => void>>;

// @ts-expect-error every event needs a handler
const incomplete: Handlers<Events> = { onLogin: () => {}, onLogout: () => {} };

// @ts-expect-error onScore receives a number, not a string
const wrongPayload: Handlers<Events> = { onLogin: () => {}, onLogout: () => {}, onScore: (points: string) => points };`,
          hints: [
            "Iterate the keys with `[K in keyof E & string]` (the `& string` lets you use `Capitalize<K>`).",
            "Remap the key with `as` followed by a template literal type made of the text `on` and `Capitalize<K>` (the theory code block shows the exact form).",
            "The value type is `(payload: E[K]) => void`.",
          ],
          solution: `type Events = {
  login: { userId: string };
  logout: void;
  score: number;
};

type Handlers<E> = {
  [K in keyof E & string as \`on\${Capitalize<K>}\`]: (payload: E[K]) => void;
};

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const handlers: Handlers<Events> = {
  onLogin: (payload) => console.log(payload.userId),
  onLogout: () => console.log("bye"),
  onScore: (points) => console.log(points + 1),
};

type _Keys = Expect<Equal<keyof Handlers<Events>, "onLogin" | "onLogout" | "onScore">>;
type _Login = Expect<Equal<Handlers<Events>["onLogin"], (payload: { userId: string }) => void>>;

// @ts-expect-error every event needs a handler
const incomplete: Handlers<Events> = { onLogin: () => {}, onLogout: () => {} };

// @ts-expect-error onScore receives a number, not a string
const wrongPayload: Handlers<Events> = { onLogin: () => {}, onLogout: () => {}, onScore: (points: string) => points };`,
          explain: "Key remapping (`as` in a mapped type) turns one source of truth, the event map, into a second typed surface without repeating the event names. `Capitalize` is one of the built-in string-manipulation types. Because the properties are non-optional, forgetting a handler is a compile error, and each handler's parameter is inferred from the payload of its own event.",
        },
        {
          id: "emit-payloads",
          title: "Payloads that follow the event name",
          task: "Make `TypedEmitter` generic over an event map. `on` returns an unsubscribe function, `off` removes a listener, and `emit` returns `true` if anyone was listening. Each listener's parameter and each emitted payload come from the event map, and an event with a `void` payload is emitted with no second argument. The tests prove wrong calls do not compile.",
          check: "test",
          starterErrors: ["TS2558","TS2339","TS2578"],
          starter: `// TODO: make the emitter generic over an event map, so each event name decides its payload type.
export class TypedEmitter {
  readonly #listeners = new Map<string, Set<(payload: never) => void>>();

  on(event: string, listener: (payload: never) => void): () => void {
    const set = this.#listeners.get(event) ?? new Set<(payload: never) => void>();
    set.add(listener);
    this.#listeners.set(event, set);
    return () => this.off(event, listener);
  }

  off(event: string, listener: (payload: never) => void): void {
    this.#listeners.get(event)?.delete(listener);
  }

  emit(event: string, payload?: unknown): boolean {
    const set = this.#listeners.get(event);
    if (!set || set.size === 0) return false;
    for (const listener of [...set]) (listener as (payload: unknown) => void)(payload);
    return true;
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { TypedEmitter } from "./main.ts";

type Events = {
  login: { userId: string };
  logout: void;
  score: number;
};

test("delivers each payload to the listeners of that event", () => {
  const emitter = new TypedEmitter<Events>();
  const seen: string[] = [];
  emitter.on("login", (event) => seen.push(\`login:\${event.userId}\`));
  emitter.on("logout", () => seen.push("logout"));
  emitter.on("score", (points) => seen.push(\`score:\${points + 1}\`));

  assert.equal(emitter.emit("login", { userId: "u1" }), true);
  assert.equal(emitter.emit("logout"), true);
  assert.equal(emitter.emit("score", 41), true);
  assert.deepEqual(seen, ["login:u1", "logout", "score:42"]);
});

test("emit reports whether anyone was listening", () => {
  const emitter = new TypedEmitter<Events>();
  assert.equal(emitter.emit("score", 1), false);
});

test("on returns an unsubscribe function and off removes a listener", () => {
  const emitter = new TypedEmitter<Events>();
  const seen: number[] = [];
  const record = (points: number) => seen.push(points);
  const stop = emitter.on("score", record);
  emitter.emit("score", 1);
  stop();
  emitter.emit("score", 2);
  emitter.on("score", record);
  emitter.off("score", record);
  emitter.emit("score", 3);
  assert.deepEqual(seen, [1]);
});

test("payloads are inferred from the event name", () => {
  const emitter = new TypedEmitter<Events>();
  emitter.on("login", (event) => {
    const id: string = event.userId;
    assert.equal(typeof id, "string");
  });
  // @ts-expect-error score listeners receive a number
  emitter.on("score", (points: string) => points);
});

test("bad emits do not compile", () => {
  const emitter = new TypedEmitter<Events>();
  const badCalls = () => {
    // @ts-expect-error userId must be a string
    emitter.emit("login", { userId: 1 });
    // @ts-expect-error login needs its payload
    emitter.emit("login");
    // @ts-expect-error logout takes no payload
    emitter.emit("logout", 1);
    // @ts-expect-error unknown event
    emitter.emit("signup", { userId: "u1" });
  };
  assert.equal(typeof badCalls, "function");
});`,
          hints: [
            "`class TypedEmitter<Events extends object>` with `on<K extends keyof Events>(event: K, listener: (payload: Events[K]) => void)`.",
            "For `emit`, compute the arguments: `type EmitArgs<P> = [P] extends [void] ? [] : [payload: P]` and declare `...args: EmitArgs<Events[K]>`.",
            "Inside, read the payload with `(args as unknown[])[0] as Events[K]` and cast the stored listener once when calling it.",
          ],
          solution: `type Listener<Payload> = (payload: Payload) => void;
type EmitArgs<Payload> = [Payload] extends [void] ? [] : [payload: Payload];

export class TypedEmitter<Events extends object> {
  readonly #listeners = new Map<keyof Events, Set<Listener<never>>>();

  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    const set = this.#listeners.get(event) ?? new Set<Listener<never>>();
    set.add(listener);
    this.#listeners.set(event, set);
    return () => this.off(event, listener);
  }

  off<K extends keyof Events>(event: K, listener: Listener<Events[K]>): void {
    this.#listeners.get(event)?.delete(listener);
  }

  emit<K extends keyof Events>(event: K, ...args: EmitArgs<Events[K]>): boolean {
    const set = this.#listeners.get(event);
    if (!set || set.size === 0) return false;
    const payload = (args as unknown[])[0] as Events[K];
    for (const listener of [...set]) (listener as Listener<Events[K]>)(payload);
    return true;
  }
}`,
          explain: "`K` links the event name to its payload everywhere: `on` checks the listener against `Events[K]` and `emit` checks the arguments against the same entry. The conditional rest tuple makes `void` events argument-free while keeping the payload mandatory for the others. The storage uses `Listener<never>` (every listener is assignable to it), so the only cast is where a listener is finally called with a payload the public API already proved correct.",
        },
        {
          id: "once-any",
          title: "once, onAny and listenerCount",
          task: "Extend the emitter. `once(event, listener)` calls the listener at most once and returns an unsubscribe function that also works before it fires. `onAny(listener)` registers a wildcard listener that is called **after** the specific listeners with `{ event, payload }`, a union that narrows on `event`. `emit` returns true if a specific or a wildcard listener exists. `listenerCount(event)` counts specific listeners. The starter throws \"not implemented\" from `once` and `onAny`.",
          check: "test",
          starter: `type Listener<Payload> = (payload: Payload) => void;
type EmitArgs<Payload> = [Payload] extends [void] ? [] : [payload: Payload];

// One member per event: { event: "login", payload: {...} } | { event: "logout", payload: void } | ...
export type AnyEvent<Events> = { [K in keyof Events]: { event: K; payload: Events[K] } }[keyof Events];

export class TypedEmitter<Events extends object> {
  readonly #listeners = new Map<keyof Events, Set<Listener<never>>>();
  readonly #anyListeners = new Set<Listener<AnyEvent<Events>>>();

  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    const set = this.#listeners.get(event) ?? new Set<Listener<never>>();
    set.add(listener);
    this.#listeners.set(event, set);
    return () => set.delete(listener);
  }

  once<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    // TODO: call the listener at most once, then unsubscribe it. Return an unsubscribe function.
    throw new Error("once is not implemented");
  }

  onAny(listener: Listener<AnyEvent<Events>>): () => void {
    // TODO: register a wildcard listener that receives every event as { event, payload }.
    throw new Error("onAny is not implemented");
  }

  listenerCount(event: keyof Events): number {
    return this.#listeners.get(event)?.size ?? 0;
  }

  emit<K extends keyof Events>(event: K, ...args: EmitArgs<Events[K]>): boolean {
    const payload = (args as unknown[])[0] as Events[K];
    const specific = [...(this.#listeners.get(event) ?? [])];
    for (const listener of specific) (listener as Listener<Events[K]>)(payload);
    // TODO: after the specific listeners, call every wildcard listener with { event, payload }.
    return specific.length > 0;
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { TypedEmitter } from "./main.ts";

type Events = {
  login: { userId: string };
  logout: void;
  score: number;
};

test("once fires a single time", () => {
  const emitter = new TypedEmitter<Events>();
  const seen: number[] = [];
  emitter.once("score", (points) => seen.push(points));
  emitter.emit("score", 1);
  emitter.emit("score", 2);
  assert.deepEqual(seen, [1]);
  assert.equal(emitter.listenerCount("score"), 0);
});

test("a once listener can be cancelled before it fires", () => {
  const emitter = new TypedEmitter<Events>();
  const seen: number[] = [];
  const cancel = emitter.once("score", (points) => seen.push(points));
  assert.equal(emitter.listenerCount("score"), 1);
  cancel();
  emitter.emit("score", 1);
  assert.deepEqual(seen, []);
});

test("onAny sees every event after the specific listeners", () => {
  const emitter = new TypedEmitter<Events>();
  const log: string[] = [];
  emitter.on("login", () => log.push("specific"));
  emitter.onAny((entry) => log.push(\`any:\${entry.event}\`));
  emitter.emit("login", { userId: "u1" });
  emitter.emit("logout");
  assert.deepEqual(log, ["specific", "any:login", "any:logout"]);
});

test("a wildcard listener counts as listening and can be removed", () => {
  const emitter = new TypedEmitter<Events>();
  const stop = emitter.onAny(() => {});
  assert.equal(emitter.emit("score", 1), true);
  stop();
  assert.equal(emitter.emit("score", 1), false);
});

test("the wildcard payload narrows on the event name", () => {
  const emitter = new TypedEmitter<Events>();
  const log: string[] = [];
  emitter.onAny((entry) => {
    if (entry.event === "login") log.push(entry.payload.userId);
    else if (entry.event === "score") log.push(String(entry.payload + 1));
    else log.push("logout");
  });
  emitter.emit("login", { userId: "u1" });
  emitter.emit("score", 1);
  emitter.emit("logout");
  assert.deepEqual(log, ["u1", "2", "logout"]);

  // @ts-expect-error without narrowing, payload is a union
  emitter.onAny((entry) => entry.payload.userId);
});`,
          hints: [
            "`once`: register with `this.on`, and inside the wrapper call the returned unsubscribe **first**, then the listener. Return that unsubscribe.",
            "The wildcard type is `type AnyEvent<E> = { [K in keyof E]: { event: K; payload: E[K] } }[keyof E]`. Keep wildcard listeners in their own `Set`.",
            "In `emit`, after the loop over specific listeners, build `{ event, payload } as AnyEvent<Events>` and call each wildcard listener with it.",
          ],
          solution: `type Listener<Payload> = (payload: Payload) => void;
type EmitArgs<Payload> = [Payload] extends [void] ? [] : [payload: Payload];

// One member per event: { event: "login", payload: {...} } | { event: "logout", payload: void } | ...
export type AnyEvent<Events> = { [K in keyof Events]: { event: K; payload: Events[K] } }[keyof Events];

export class TypedEmitter<Events extends object> {
  readonly #listeners = new Map<keyof Events, Set<Listener<never>>>();
  readonly #anyListeners = new Set<Listener<AnyEvent<Events>>>();

  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    const set = this.#listeners.get(event) ?? new Set<Listener<never>>();
    set.add(listener);
    this.#listeners.set(event, set);
    return () => set.delete(listener);
  }

  once<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    const stop = this.on(event, (payload) => {
      stop();
      listener(payload);
    });
    return stop;
  }

  onAny(listener: Listener<AnyEvent<Events>>): () => void {
    this.#anyListeners.add(listener);
    return () => this.#anyListeners.delete(listener);
  }

  listenerCount(event: keyof Events): number {
    return this.#listeners.get(event)?.size ?? 0;
  }

  emit<K extends keyof Events>(event: K, ...args: EmitArgs<Events[K]>): boolean {
    const payload = (args as unknown[])[0] as Events[K];
    const specific = [...(this.#listeners.get(event) ?? [])];
    for (const listener of specific) (listener as Listener<Events[K]>)(payload);
    const wildcard = { event, payload } as AnyEvent<Events>;
    for (const listener of [...this.#anyListeners]) listener(wildcard);
    return specific.length + this.#anyListeners.size > 0;
  }
}`,
          explain: "`once` is built from `on`, so it inherits the payload typing for free, and unsubscribing before invoking means a throwing listener cannot fire twice. The wildcard argument is a **discriminated union** generated by indexing a mapped type with `keyof E`, so `entry.event === \"login\"` narrows `entry.payload` to the login payload (the test shows that without narrowing, `payload.userId` does not compile). The one cast in `emit` asserts that the pair the code just received matches one member of that union, which the signature already guarantees.",
        },
        {
          id: "async-bus",
          title: "An async event bus",
          task: "Build `AsyncBus<Events>`, the shape most backends need. Listeners may be async. `emit` returns a promise that resolves after **all** listeners finished; if some failed it still runs every listener and then rejects with an `AggregateError` whose message is `N listener(s) failed for \"<event>\"`. `waitFor(event)` resolves with the **next** payload of that event, typed from the event map, and stops listening afterwards. Keep payload typing as strict as in the sync emitter. The starter has the runtime but no generics.",
          check: "test",
          starterErrors: ["TS2558","TS2339","TS2322","TS2571","TS2578"],
          starter: `type AnyListener = (payload: never) => void | Promise<void>;

// TODO: make this generic over an event map. emit() must await all listeners, and waitFor()
// must resolve with the NEXT payload of an event, typed from the event name.
export class AsyncBus {
  readonly #listeners = new Map<string, Set<AnyListener>>();

  on(event: string, listener: AnyListener): () => void {
    const set = this.#listeners.get(event) ?? new Set<AnyListener>();
    set.add(listener);
    this.#listeners.set(event, set);
    return () => set.delete(listener);
  }

  async emit(event: string, payload?: unknown): Promise<void> {
    const listeners = [...(this.#listeners.get(event) ?? [])];
    const results = await Promise.allSettled(
      listeners.map(async (listener) => (listener as (payload: unknown) => void | Promise<void>)(payload)),
    );
    const errors = results.filter((r): r is PromiseRejectedResult => r.status === "rejected").map((r) => r.reason);
    if (errors.length > 0) throw new AggregateError(errors, \`\${errors.length} listener(s) failed for "\${event}"\`);
  }

  waitFor(event: string): Promise<unknown> {
    return new Promise((resolve) => {
      const stop = this.on(event, (payload: unknown) => {
        stop();
        resolve(payload);
      });
    });
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { AsyncBus } from "./main.ts";

type Events = {
  "order.paid": { orderId: string; paise: number };
  "order.shipped": { orderId: string };
  "shutdown": void;
};

test("emit waits for async listeners", async () => {
  const bus = new AsyncBus<Events>();
  const log: string[] = [];
  bus.on("order.paid", async (event) => {
    await Promise.resolve();
    log.push(\`invoice:\${event.orderId}\`);
  });
  bus.on("order.paid", (event) => {
    log.push(\`email:\${event.paise}\`);
  });
  await bus.emit("order.paid", { orderId: "o1", paise: 4900 });
  assert.deepEqual(log.sort(), ["email:4900", "invoice:o1"]);
});

test("one failing listener does not stop the others, and all failures are reported", async () => {
  const bus = new AsyncBus<Events>();
  const log: string[] = [];
  bus.on("shutdown", () => {
    throw new Error("disk busy");
  });
  bus.on("shutdown", async () => {
    log.push("flushed");
  });
  bus.on("shutdown", async () => {
    throw new Error("queue busy");
  });
  await assert.rejects(bus.emit("shutdown"), (error: unknown) => {
    assert.ok(error instanceof AggregateError);
    assert.equal(error.errors.length, 2);
    assert.equal(error.message, '2 listener(s) failed for "shutdown"');
    return true;
  });
  assert.deepEqual(log, ["flushed"]);
});

test("waitFor resolves with the next payload, typed from the event name", async () => {
  const bus = new AsyncBus<Events>();
  const pending: Promise<{ orderId: string }> = bus.waitFor("order.shipped");
  await bus.emit("order.shipped", { orderId: "o9" });
  assert.deepEqual(await pending, { orderId: "o9" });
  // @ts-expect-error the payload is an object, not a number
  const wrong: Promise<number> = bus.waitFor("order.shipped");
  void wrong;
});

test("waitFor stops listening after the first payload", async () => {
  const bus = new AsyncBus<Events>();
  const first = bus.waitFor("order.paid");
  await bus.emit("order.paid", { orderId: "a", paise: 1 });
  await bus.emit("order.paid", { orderId: "b", paise: 2 });
  assert.equal((await first).orderId, "a");
});

test("payloads are checked", () => {
  const bus = new AsyncBus<Events>();
  const badCalls = () => {
    // @ts-expect-error paise must be a number
    void bus.emit("order.paid", { orderId: "o1", paise: "4900" });
    // @ts-expect-error shutdown has no payload
    void bus.emit("shutdown", {});
    // @ts-expect-error unknown event
    void bus.emit("order.refunded", { orderId: "o1" });
  };
  assert.equal(typeof badCalls, "function");
});`,
          hints: [
            "Same skeleton as `TypedEmitter`: `AsyncBus<Events extends object>`, `on<K extends keyof Events>`, `emit<K>(event, ...args: EmitArgs<Events[K]>): Promise<void>`.",
            "A listener returns `void | Promise<void>`. Run them all with `Promise.allSettled(listeners.map(async (l) => l(payload)))` so a synchronous throw also becomes a rejection.",
            "`waitFor<K extends keyof Events>(event: K): Promise<Events[K]>` returns a promise that registers a listener which unsubscribes itself and calls `resolve(payload)`.",
          ],
          solution: `type Listener<Payload> = (payload: Payload) => void | Promise<void>;
type EmitArgs<Payload> = [Payload] extends [void] ? [] : [payload: Payload];

export class AsyncBus<Events extends object> {
  readonly #listeners = new Map<keyof Events, Set<Listener<never>>>();

  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    const set = this.#listeners.get(event) ?? new Set<Listener<never>>();
    set.add(listener);
    this.#listeners.set(event, set);
    return () => set.delete(listener);
  }

  async emit<K extends keyof Events>(event: K, ...args: EmitArgs<Events[K]>): Promise<void> {
    const payload = (args as unknown[])[0] as Events[K];
    const listeners = [...(this.#listeners.get(event) ?? [])] as Array<Listener<Events[K]>>;
    const results = await Promise.allSettled(listeners.map(async (listener) => listener(payload)));
    const errors = results.filter((r): r is PromiseRejectedResult => r.status === "rejected").map((r) => r.reason);
    if (errors.length > 0) {
      throw new AggregateError(errors, \`\${errors.length} listener(s) failed for "\${String(event)}"\`);
    }
  }

  waitFor<K extends keyof Events>(event: K): Promise<Events[K]> {
    return new Promise((resolve) => {
      const stop = this.on(event, (payload) => {
        stop();
        resolve(payload);
      });
    });
  }
}`,
          explain: "`Promise.allSettled` is the key: one failing subscriber must not prevent the others from running, and the caller still deserves to know about every failure (`AggregateError`). Wrapping each call in an `async` arrow turns synchronous throws into rejections as well. `waitFor` reuses `on` and returns `Promise<Events[K]>`, so awaiting `\"order.shipped\"` yields `{ orderId: string }` with no annotation. This is the typed in-process version of what a message broker's consumer API gives you.",
        },
      ],
      interview: [
        {
          q: "How do you type an emitter so that the payload depends on the event name?",
          a: "Define an event map (`{ login: { userId: string }; logout: void }`) and make the class generic over it. Methods take `K extends keyof E` for the event name and use `E[K]` for the payload, so `K` is inferred from the first argument and both the listener parameter and the emitted value are checked against the same map entry.",
        },
        {
          q: "How do you make `emit(\"logout\")` legal with no payload but `emit(\"login\")` an error?",
          a: "Compute the rest parameter from the payload type: `type EmitArgs<P> = [P] extends [void] ? [] : [payload: P]` and declare `...args: EmitArgs<E[K]>`. Wrap both sides in tuples so a union payload is not distributed. Optional parameters (`payload?: E[K]`) would make the payload optional for every event, which is the bug you are avoiding.",
        },
        {
          q: "What are the design risks of an in-process event emitter in a backend service?",
          a: "Errors thrown in listeners can break the emit call or be lost (isolate and aggregate them, as `Promise.allSettled` does), listeners can leak memory if never removed (return unsubscribe functions, cap listener counts), emission is not durable (a crash loses events, so use a queue or an outbox for anything important) and ordering/async behaviour must be explicit (does `emit` await listeners?). The types guard the payload contract; they do not fix these.",
        },
      ],
    },
    {
      id: "strictness-flags",
      title: "Strictness flags beyond strict",
      summary: "What strict turns on, and the extra flags worth enabling: noUncheckedIndexedAccess, exactOptionalPropertyTypes, noImplicitOverride, noPropertyAccessFromIndexSignature, useUnknownInCatchVariables, noFallthroughCasesInSwitch.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "`\"strict\": true` is a **bundle**. It switches on a family of flags, and it grows over time as TypeScript adds new ones. Knowing what is inside the bundle, and which valuable flags are **outside** it, is a standard senior question: the unchecked flags are where the remaining runtime errors hide.",
        },
        {
          type: "list",
          items: [
            "**Inside `strict`**: `strictNullChecks`, `noImplicitAny`, `noImplicitThis`, `strictFunctionTypes`, `strictBindCallApply`, `strictPropertyInitialization`, `alwaysStrict`, `useUnknownInCatchVariables` and `strictBuiltinIteratorReturn`.",
            "**Outside `strict`** (opt in): `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noFallthroughCasesInSwitch`, `noImplicitReturns`, `noUnusedLocals` and `noUnusedParameters`.",
          ],
        },
        {
          type: "code",
          label: "tsconfig.json",
          code: "{\n  \"compilerOptions\": {\n    \"strict\": true,\n    \"noUncheckedIndexedAccess\": true,\n    \"exactOptionalPropertyTypes\": true,\n    \"noImplicitOverride\": true,\n    \"noPropertyAccessFromIndexSignature\": true,\n    \"noFallthroughCasesInSwitch\": true\n  }\n}",
        },
        {
          type: "warn",
          text: "You enable these in **your tsconfig**: the challenges in this lesson run with the flag being taught turned on, so add that line to your `compilerOptions` before you start (the task of each challenge names the flag). Without it your copy of the starter may compile cleanly.",
        },
        {
          type: "h",
          text: "noUncheckedIndexedAccess",
        },
        {
          type: "p",
          text: "By default `arr[5]` and `record[\"key\"]` are typed as the element type, as if they always exist. With this flag, every index access (arrays, tuples out of range, index signatures, destructuring from arrays) becomes `T | undefined`. It is the single most valuable flag after `strict`: it forces the \"is it there?\" check that causes real `Cannot read properties of undefined` crashes. Loops with `for...of` and `.map` are unaffected, and a check like `if (item !== undefined)` narrows it.",
        },
        {
          type: "h",
          text: "exactOptionalPropertyTypes",
        },
        {
          type: "p",
          text: "Normally `{ nickname?: string }` means \"string or undefined\", so you can assign `undefined` explicitly. With the flag, an optional property means \"**absent**, or a string\": assigning `undefined` is an error unless the type says `string | undefined`. It separates \"not provided\" from \"explicitly cleared\", and catches the spread bug where `{ ...stored, ...patch }` overwrites a value with `undefined`.",
        },
        {
          type: "h",
          text: "noImplicitOverride and noFallthroughCasesInSwitch",
        },
        {
          type: "p",
          text: "`noImplicitOverride` requires the `override` keyword on every method that replaces a base-class method. If the base method is later renamed or deleted, the subclass fails to compile (`TS4113`) instead of silently becoming a new, never-called method. `noFallthroughCasesInSwitch` reports a non-empty `case` that runs into the next one (`TS7029`); empty cases stacked together are still fine.",
        },
        {
          type: "h",
          text: "noPropertyAccessFromIndexSignature and useUnknownInCatchVariables",
        },
        {
          type: "p",
          text: "With `noPropertyAccessFromIndexSignature`, keys that come from an index signature must be read with brackets (`env[\"PORT\"]`, not `env.PORT`, error `TS4111`), so dynamic lookups look different from declared properties and a typo in a known property is not silently an index access. `useUnknownInCatchVariables` (already part of `strict`) types `catch (e)` as `unknown`, which is honest: anything can be thrown, including strings. Narrow it with `instanceof` before reading `.message`.",
        },
        {
          type: "code",
          label: "the narrowing habit",
          code: "try {\n  risky();\n} catch (error) {\n  const message = error instanceof Error ? error.message : String(error);\n  logger.error(message);\n}",
        },
        {
          type: "tip",
          text: "Adopt flags one at a time on an existing codebase: turn one on, fix or suppress with `@ts-expect-error`, commit, repeat. `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` produce the most errors in old code; they also find the most bugs.",
        },
      ],
      example: {
        title: "One program, five extra flags",
        output: `non-error: boom
91 10 3 child example.com two`,
        compilerOptions: {
          noUncheckedIndexedAccess: true,
          exactOptionalPropertyTypes: true,
          noImplicitOverride: true,
          noPropertyAccessFromIndexSignature: true,
          noFallthroughCasesInSwitch: true,
        },
        notes: [
          "This program is checked with five extra flags on top of `strict`. Add them to your tsconfig (see the warning above) and the two `@ts-expect-error` lines are the proof that they are active.",
          "`label` has no `default` and no fall-through: with a union of two literals the compiler knows the switch is exhaustive, so no `undefined` return is reported.",
        ],
        code: "// Compiled with: noUncheckedIndexedAccess, exactOptionalPropertyTypes, noImplicitOverride,\n// noPropertyAccessFromIndexSignature and noFallthroughCasesInSwitch (all on top of strict).\n\nconst scores: Record<string, number> = { asha: 91 };\nconst asha = scores[\"asha\"]; // number | undefined, even though the key exists\nconst first = [10, 20, 30][0]; // number | undefined\n\ntype Options = { retries?: number };\nconst options: Options = { retries: 3 };\n// @ts-expect-error the key may be absent, but it may not be present-and-undefined\nconst broken: Options = { retries: undefined };\n\nclass Base {\n  run(): string {\n    return \"base\";\n  }\n}\nclass Child extends Base {\n  override run(): string {\n    return \"child\";\n  }\n}\n\ntype Headers = { [name: string]: string };\nconst headers: Headers = { host: \"example.com\" };\n// @ts-expect-error index-signature keys must be read with brackets\nconst viaDot = headers.host;\n\nfunction label(level: 1 | 2): string {\n  switch (level) {\n    case 1:\n      return \"one\";\n    case 2:\n      return \"two\";\n  }\n}\n\ntry {\n  throw \"boom\";\n} catch (error) {\n  // error is unknown, so it must be narrowed before use\n  console.log(error instanceof Error ? error.message : `non-error: ${String(error)}`);\n}\n\nconsole.log(asha ?? 0, first ?? 0, options.retries, new Child().run(), headers[\"host\"], label(2));\nvoid broken;\nvoid viaDot;",
      },
      challenges: [
        {
          id: "unchecked-index",
          title: "noUncheckedIndexedAccess",
          task: "Enable `\"noUncheckedIndexedAccess\": true` in your tsconfig. Without handling missing keys the order below sums to `NaN` because `kiwi` is not in the price list. Make `lineTotal` return `number | undefined` and handle both the missing destructured parts and the missing price. Unknown products print `unknown` and add nothing to the total.",
          starterErrors: ["TS2538"],
          compilerOptions: {
            noUncheckedIndexedAccess: true,
          },
          starter: `const prices: Record<string, number> = { apple: 40, mango: 90 };
const lines = ["apple x2", "mango x1", "kiwi x3"];

function lineTotal(line: string): number {
  const [name, quantity] = line.split(" x");
  return prices[name] * Number(quantity);
}

let total = 0;
for (const line of lines) {
  const amount = lineTotal(line);
  console.log(\`\${line}: \${amount}\`);
  total += amount;
}
console.log(\`total: \${total}\`);`,
          expected: `apple x2: 80
mango x1: 90
kiwi x3: unknown
total: 170`,
          hints: [
            "With the flag on, `prices[name]` and each destructured element from `split` are `... | undefined`.",
            "Check `name` and `quantity` for `undefined` first, then `const price = prices[name]` and check that too.",
            "At the call site use `amount ?? \"unknown\"` for the text and `amount ?? 0` for the total.",
          ],
          solution: `const prices: Record<string, number> = { apple: 40, mango: 90 };
const lines = ["apple x2", "mango x1", "kiwi x3"];

function lineTotal(line: string): number | undefined {
  const [name, quantity] = line.split(" x");
  if (name === undefined || quantity === undefined) return undefined;
  const price = prices[name];
  if (price === undefined) return undefined;
  return price * Number(quantity);
}

let total = 0;
for (const line of lines) {
  const amount = lineTotal(line);
  console.log(\`\${line}: \${amount ?? "unknown"}\`);
  total += amount ?? 0;
}
console.log(\`total: \${total}\`);`,
          explain: "Under the flag the compiler stops pretending that every key of a `Record<string, number>` exists. Narrowing the value into a local (`const price = prices[name]`) and checking it is the idiomatic fix, because the compiler cannot narrow a repeated index expression. The runtime behaviour improves too: the starter silently produced `NaN` for an unknown product, while the new version reports it and keeps the total correct.",
        },
        {
          id: "exact-optional",
          title: "exactOptionalPropertyTypes",
          task: "Enable `\"exactOptionalPropertyTypes\": true`. A form sends `nickname: undefined` for an empty field, and the patch must **not** clear the stored nickname. Fix the call so only provided fields are patched, without changing the `Profile` type or adding `| undefined` to it. The output must show `nickname` kept as `Ash` after the rename.",
          starterErrors: ["TS2379"],
          compilerOptions: {
            exactOptionalPropertyTypes: true,
          },
          starter: `type Profile = { name: string; nickname?: string };

function applyPatch(profile: Profile, patch: Partial<Profile>): Profile {
  return { ...profile, ...patch };
}

const stored: Profile = { name: "Asha", nickname: "Ash" };

// Values from a form: an empty field arrives as undefined.
const form: { name: string; nickname: string | undefined } = { name: "Asha Rao", nickname: undefined };

const afterRename = applyPatch(stored, { name: form.name, nickname: form.nickname });
console.log(JSON.stringify(afterRename));

const afterNickname = applyPatch(stored, { nickname: "Ashu" });
console.log(JSON.stringify(afterNickname));`,
          expected: `{"name":"Asha Rao","nickname":"Ash"}
{"name":"Asha","nickname":"Ashu"}`,
          hints: [
            "The error is that an explicit `undefined` is not allowed for an optional property. The same value would also overwrite `\"Ash\"` in the spread.",
            "Only include the key when there is a value: `...(form.nickname !== undefined && { nickname: form.nickname })`.",
          ],
          solution: `type Profile = { name: string; nickname?: string };

function applyPatch(profile: Profile, patch: Partial<Profile>): Profile {
  return { ...profile, ...patch };
}

const stored: Profile = { name: "Asha", nickname: "Ash" };

// Values from a form: an empty field arrives as undefined.
const form: { name: string; nickname: string | undefined } = { name: "Asha Rao", nickname: undefined };

const afterRename = applyPatch(stored, {
  name: form.name,
  ...(form.nickname !== undefined && { nickname: form.nickname }),
});
console.log(JSON.stringify(afterRename));

const afterNickname = applyPatch(stored, { nickname: "Ashu" });
console.log(JSON.stringify(afterNickname));`,
          explain: "Without the flag, `{ nickname: undefined }` is accepted and the spread in `applyPatch` silently **erases** the stored nickname. The flag turns that data-loss bug into a compile error and pushes you to model \"not provided\" as \"key absent\". Spreading `false` is a no-op, which makes the conditional-spread idiom the compact way to build an object with optional keys.",
        },
        {
          id: "override-switch",
          title: "noImplicitOverride and noFallthroughCasesInSwitch",
          task: "Enable `\"noImplicitOverride\": true` and `\"noFallthroughCasesInSwitch\": true`. Mark the intent on the subclass methods and fix whatever the compiler then reveals; and stop `retries` from running into the next case (`high` must be 3, `medium` 2, `low` 1). Expected output: `[log] disk full`, `[EMAIL] DISK FULL`, `3 2 1`.",
          starterErrors: ["TS4114","TS7029"],
          compilerOptions: {
            noImplicitOverride: true,
            noFallthroughCasesInSwitch: true,
          },
          starter: `class Notifier {
  channel(): string {
    return "log";
  }

  format(message: string): string {
    return \`[\${this.channel()}] \${message}\`;
  }
}

class EmailNotifier extends Notifier {
  // meant to replace channel()
  chanel(): string {
    return "EMAIL";
  }

  format(message: string): string {
    return super.format(message).toUpperCase();
  }
}

function retries(level: "low" | "medium" | "high"): number {
  let count = 0;
  switch (level) {
    case "high":
      count += 3;
      break;
    case "medium":
      count += 2;
    case "low":
      count += 1;
      break;
  }
  return count;
}

console.log(new Notifier().format("disk full"));
console.log(new EmailNotifier().format("disk full"));
console.log(retries("high"), retries("medium"), retries("low"));`,
          expected: `[log] disk full
[EMAIL] DISK FULL
3 2 1`,
          hints: [
            "Add `override` to every subclass method that replaces a base method. The compiler will then reject one of them (`TS4113`): look at its name.",
            "The misspelled `chanel` never overrode `channel`, so the email prefix was ignored. Fix the name.",
            "The `medium` case needs a `break` so it does not add the `low` amount.",
          ],
          solution: `class Notifier {
  channel(): string {
    return "log";
  }

  format(message: string): string {
    return \`[\${this.channel()}] \${message}\`;
  }
}

class EmailNotifier extends Notifier {
  override channel(): string {
    return "EMAIL";
  }

  override format(message: string): string {
    return super.format(message).toUpperCase();
  }
}

function retries(level: "low" | "medium" | "high"): number {
  let count = 0;
  switch (level) {
    case "high":
      count += 3;
      break;
    case "medium":
      count += 2;
      break;
    case "low":
      count += 1;
      break;
  }
  return count;
}

console.log(new Notifier().format("disk full"));
console.log(new EmailNotifier().format("disk full"));
console.log(retries("high"), retries("medium"), retries("low"));`,
          explain: "Before the flag, the typo in `chanel` compiled: it was just a new method nobody called, and emails were logged with the wrong prefix. `override` states the intent, so the compiler can verify it, and it also protects against a future rename of the base method. The fall-through in `retries` computed `medium` as 3, a classic off-by-one that `noFallthroughCasesInSwitch` finds; deliberate fall-through is expressed by stacking **empty** cases or by a comment-free `return`/`break`.",
        },
        {
          id: "env-access",
          title: "noPropertyAccessFromIndexSignature and catch unknown",
          task: "Enable `\"noPropertyAccessFromIndexSignature\": true` (`useUnknownInCatchVariables` is already part of `strict`, so it is on). Read the index-signature keys with brackets, and rewrite the error handling so `catch` narrows the unknown error: a `SyntaxError` becomes `invalid JSON`, another `Error` gives its message, and anything else (the string thrown by the task) becomes `non-error thrown: <value>`. Print each task's result as `failed: <description>`.",
          starterErrors: ["TS18046","TS4111"],
          compilerOptions: {
            noPropertyAccessFromIndexSignature: true,
            useUnknownInCatchVariables: true,
          },
          starter: `type Env = { NODE_ENV: "development" | "production"; [key: string]: string | undefined };

const env: Env = { NODE_ENV: "production", PORT: "8080", DEBUG: undefined };

function describeError(error: unknown): string {
  return String(error);
}

function runTask(kind: "bad-json" | "string" | "ok"): string {
  try {
    if (kind === "bad-json") JSON.parse("{oops");
    if (kind === "string") throw "disk full";
    return "done";
  } catch (error) {
    return \`failed: \${error.message}\`;
  }
}

console.log(env.NODE_ENV, Number(env.PORT), env.DEBUG ?? "off");
console.log(runTask("ok"));
console.log(runTask("bad-json"));
console.log(runTask("string"));
console.log(describeError(new Error("x")));`,
          expected: `production 8080 off
done
failed: invalid JSON
failed: non-error thrown: disk full
x`,
          hints: [
            "`NODE_ENV` is declared, so `env.NODE_ENV` stays. `PORT` and `DEBUG` come from the index signature: `env[\"PORT\"]`.",
            "Implement `describeError(error: unknown)` with `instanceof SyntaxError`, then `instanceof Error`, then a fallback using `String(error)`.",
            "In the `catch` block return `failed: ${describeError(error)}` using that helper.",
          ],
          solution: `type Env = { NODE_ENV: "development" | "production"; [key: string]: string | undefined };

const env: Env = { NODE_ENV: "production", PORT: "8080", DEBUG: undefined };

function describeError(error: unknown): string {
  if (error instanceof SyntaxError) return "invalid JSON";
  if (error instanceof Error) return error.message;
  return \`non-error thrown: \${String(error)}\`;
}

function runTask(kind: "bad-json" | "string" | "ok"): string {
  try {
    if (kind === "bad-json") JSON.parse("{oops");
    if (kind === "string") throw "disk full";
    return "done";
  } catch (error) {
    return \`failed: \${describeError(error)}\`;
  }
}

console.log(env.NODE_ENV, Number(env["PORT"]), env["DEBUG"] ?? "off");
console.log(runTask("ok"));
console.log(runTask("bad-json"));
console.log(runTask("string"));
console.log(describeError(new Error("x")));`,
          explain: "Brackets make dynamic lookups visible and keep real, declared properties (`NODE_ENV`) distinct from open-ended ones. In the catch block `error` is `unknown` because JavaScript lets you throw anything, so the one-line `error.message` was a latent crash for the string case. Checking `SyntaxError` before `Error` matters: it is a subclass, so the order decides which branch runs. Putting the narrowing in a helper keeps every catch block to one line.",
        },
        {
          id: "hardened-loader",
          title: "Harden a config loader under every flag",
          task: "Turn on **all six** flags (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `useUnknownInCatchVariables`, `noFallthroughCasesInSwitch`) and make the loader compile and pass its tests. The behaviour to keep: `timeoutMs` is **absent** (not `undefined`) when `TIMEOUT_MS` is not set, `primaryOrigin` is `null` when there are no origins, a `debug` log level must not fall into `warn`, and `tryLoad` never reads `.message` off an unknown error.",
          check: "test",
          starterErrors: ["TS4114","TS7029","TS4111","TS2322","TS18046"],
          compilerOptions: {
            noUncheckedIndexedAccess: true,
            exactOptionalPropertyTypes: true,
            noImplicitOverride: true,
            noPropertyAccessFromIndexSignature: true,
            useUnknownInCatchVariables: true,
            noFallthroughCasesInSwitch: true,
          },
          starter: `export type LogLevel = "debug" | "info" | "warn" | "error";
export type Env = Record<string, string | undefined>;

export interface Config {
  port: number;
  logLevel: LogLevel;
  origins: string[];
  primaryOrigin: string | null;
  timeoutMs?: number;
}

export class ConfigError extends Error {
  readonly key: string;

  constructor(key: string, message: string) {
    super(\`\${key}: \${message}\`);
    this.name = "ConfigError";
    this.key = key;
  }
}

export class PortError extends ConfigError {
  constructor(raw: string) {
    super("PORT", \`invalid port "\${raw}"\`);
    this.name = "PortError";
  }

  toString(): string {
    return \`PortError(\${this.key})\`;
  }
}

function parseLogLevel(raw: string | undefined): LogLevel {
  let level: LogLevel = "info";
  switch (raw?.toLowerCase()) {
    case "trace":
    case "debug":
      level = "debug";
    case "warn":
      level = "warn";
      break;
    case "error":
      level = "error";
      break;
  }
  return level;
}

function parsePort(raw: string): number {
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new PortError(raw);
  return port;
}

export function loadConfig(env: Env): Config {
  const origins = (env.ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin !== "");
  const timeoutMs = env.TIMEOUT_MS === undefined ? undefined : Number(env.TIMEOUT_MS);
  return {
    port: parsePort(env.PORT ?? "3000"),
    logLevel: parseLogLevel(env.LOG_LEVEL),
    origins,
    primaryOrigin: origins[0],
    timeoutMs,
  };
}

export type LoadResult = { ok: true; config: Config } | { ok: false; message: string };

export function tryLoad(env: Env): LoadResult {
  try {
    return { ok: true, config: loadConfig(env) };
  } catch (error) {
    return { ok: false, message: error.message };
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig, PortError, tryLoad } from "./main.ts";

test("defaults", () => {
  assert.deepEqual(loadConfig({}), {
    port: 3000,
    logLevel: "info",
    origins: [],
    primaryOrigin: null,
  });
});

test("reads every setting", () => {
  const config = loadConfig({
    PORT: "8080",
    LOG_LEVEL: "DEBUG",
    ORIGINS: "https://a.example, https://b.example",
    TIMEOUT_MS: "2500",
  });
  assert.deepEqual(config, {
    port: 8080,
    logLevel: "debug",
    origins: ["https://a.example", "https://b.example"],
    primaryOrigin: "https://a.example",
    timeoutMs: 2500,
  });
});

test("log level aliases and each level", () => {
  assert.equal(loadConfig({ LOG_LEVEL: "trace" }).logLevel, "debug");
  assert.equal(loadConfig({ LOG_LEVEL: "warn" }).logLevel, "warn");
  assert.equal(loadConfig({ LOG_LEVEL: "error" }).logLevel, "error");
  assert.equal(loadConfig({ LOG_LEVEL: "nonsense" }).logLevel, "info");
});

test("an invalid port throws a PortError", () => {
  assert.throws(
    () => loadConfig({ PORT: "abc" }),
    (error: unknown) => error instanceof PortError && error.key === "PORT" && String(error) === "PortError(PORT)",
  );
});

test("tryLoad reports expected and unexpected failures", () => {
  assert.deepEqual(tryLoad({ PORT: "0" }), { ok: false, message: 'PORT: invalid port "0"' });
  const ok = tryLoad({ PORT: "9000" });
  assert.equal(ok.ok, true);
});`,
          hints: [
            "Run `tsc` and fix the errors one flag at a time: `env.PORT` becomes `env[\"PORT\"]`, `origins[0]` becomes `origins[0] ?? null`.",
            "Build the config without `timeoutMs` first, then `return timeout === undefined ? config : { ...config, timeoutMs: Number(timeout) }`.",
            "Add `override` to `toString`, a `break` after the `debug` case, and narrow in `tryLoad` with `error instanceof ConfigError`.",
          ],
          solution: `export type LogLevel = "debug" | "info" | "warn" | "error";
export type Env = Record<string, string | undefined>;

export interface Config {
  port: number;
  logLevel: LogLevel;
  origins: string[];
  primaryOrigin: string | null;
  timeoutMs?: number;
}

export class ConfigError extends Error {
  readonly key: string;

  constructor(key: string, message: string) {
    super(\`\${key}: \${message}\`);
    this.name = "ConfigError";
    this.key = key;
  }
}

export class PortError extends ConfigError {
  constructor(raw: string) {
    super("PORT", \`invalid port "\${raw}"\`);
    this.name = "PortError";
  }

  override toString(): string {
    return \`PortError(\${this.key})\`;
  }
}

function parseLogLevel(raw: string | undefined): LogLevel {
  let level: LogLevel = "info";
  switch (raw?.toLowerCase()) {
    case "trace":
    case "debug":
      level = "debug";
      break;
    case "warn":
      level = "warn";
      break;
    case "error":
      level = "error";
      break;
  }
  return level;
}

function parsePort(raw: string): number {
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new PortError(raw);
  return port;
}

export function loadConfig(env: Env): Config {
  const origins = (env["ORIGINS"] ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin !== "");
  const config: Config = {
    port: parsePort(env["PORT"] ?? "3000"),
    logLevel: parseLogLevel(env["LOG_LEVEL"]),
    origins,
    primaryOrigin: origins[0] ?? null,
  };
  const timeout = env["TIMEOUT_MS"];
  return timeout === undefined ? config : { ...config, timeoutMs: Number(timeout) };
}

export type LoadResult = { ok: true; config: Config } | { ok: false; message: string };

export function tryLoad(env: Env): LoadResult {
  try {
    return { ok: true, config: loadConfig(env) };
  } catch (error) {
    return { ok: false, message: error instanceof ConfigError ? error.message : "unexpected error" };
  }
}`,
          explain: "Every flag removes one category of \"it compiled but it was wrong\": the starter would have returned `primaryOrigin: undefined` for an empty list, written an explicit `timeoutMs: undefined` into the config, mapped `debug` to `warn` through the fall-through, and crashed on a non-Error throw. Together with `strict` these flags are a good default for any new service, and each fix here is small precisely because the compiler points at the exact line.",
        },
      ],
      interview: [
        {
          q: "What does `strict` include, and which common flags are not part of it?",
          a: "`strict` enables `strictNullChecks`, `noImplicitAny`, `noImplicitThis`, `strictFunctionTypes`, `strictBindCallApply`, `strictPropertyInitialization`, `alwaysStrict`, `useUnknownInCatchVariables` and `strictBuiltinIteratorReturn`. It does not include `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noFallthroughCasesInSwitch`, `noImplicitReturns` or the unused-code checks. New projects should enable the ones that fit their team on top of `strict`.",
        },
        {
          q: "Why is `noUncheckedIndexedAccess` not part of `strict` even though it catches real bugs?",
          a: "It changes how common code reads: every array index and dictionary lookup becomes `T | undefined`, which is noisy for code that has already checked the bounds (a numeric loop over indexes, for instance). The TypeScript team treats it as opt-in for that reason. The cost is worth paying for dictionary lookups and external data, and `for...of`, `.map` and `.at()` with a check keep most loops free of friction.",
        },
        {
          q: "What is the difference between an optional property and a property that accepts `undefined`?",
          a: "Without `exactOptionalPropertyTypes` they are the same: `{ a?: string }` accepts `{ a: undefined }`. With it, `a?: string` means the key may be **absent** but, if present, must be a string; `a?: string | undefined` explicitly allows `undefined`. The distinction matters for spread-based patches (`{ ...stored, ...patch }` overwrites with `undefined`), `Object.keys`, serialisation (JSON drops undefined but keeps null) and validation libraries.",
        },
      ],
    },
  ],
};

export default level;
