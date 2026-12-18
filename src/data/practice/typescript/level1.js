// TypeScript · Level 1 — Basics. Schema: see src/data/practice/index.js.
// Code is type-checked with `tsc --noEmit` (strict) and run with `node main.ts` (types are stripped).
const level = {
  id: "ts-basics",
  title: "Basics",
  summary: "Annotations, inference, the basic types, objects, unions and the strict-mode habits.",
  lessons: [
    {
      id: "annotations-inference",
      title: "Annotations, inference & strictness",
      summary: "What TypeScript infers for free, where you must annotate, and why strict mode catches real bugs.",
      minutes: 25,
      theory: [
        { type: "p", text: "TypeScript is JavaScript plus a **type checker** that runs before your code does. It adds no behaviour: when Node runs a `.ts` file it simply erases the types, and `tsc --noEmit` reports every place where the types disagree. A type error never changes what the program does at runtime. It stops a mistake from getting that far." },
        { type: "code", label: "annotations and inference", code: "const city = \"Mumbai\";          // inferred: \"Mumbai\" (a literal type, because const cannot change)\nlet count = 3;                   // inferred: number\nconst prices: number[] = [10, 20];   // annotated\n\nfunction total(items: number[]): number {\n  return items.reduce((a, b) => a + b, 0);\n}" },
        { type: "h", text: "Let inference work" },
        { type: "p", text: "You annotate **function parameters** (TypeScript cannot guess them) and the **public shape** of what you export. Almost everything else can be left to inference: local variables, return types of small functions and array literals. Annotating `const n: number = 5` adds noise and *widens* the type from the literal `5`." },
        { type: "warn", text: "A parameter with no annotation is an error under `strict` (`TS7006: Parameter 'x' implicitly has an 'any' type`). Without strict mode it silently becomes `any`, which switches the checker off for that value and everything it touches." },
        { type: "h", text: "null and undefined are real types" },
        { type: "p", text: "With `strict` on (which includes `strictNullChecks`), `null` and `undefined` are **not** assignable to other types. A value that might be missing has to say so: `string | undefined`, or an optional property `name?: string`. The compiler then forces you to handle the missing case before you use the value." },
        { type: "list", items: [
          "`number`, `string`, `boolean`, `bigint`, `symbol`, `null`, `undefined` are the primitive types (lower-case; `Number` and `String` are wrapper objects you never want).",
          "Arrays: `number[]` or `Array<number>`. Both mean the same thing.",
          "Literal types: `\"gold\"`, `42`, `true` are types of exactly one value, and unions of them (`\"basic\" | \"gold\"`) model fixed sets of options.",
          "`// @ts-expect-error` silences the error on the next line, and **fails** if there turns out to be no error there. That makes it the way to prove that something is rejected.",
        ] },
        { type: "tip", text: "Run `tsc --noEmit` in watch mode (`npx tsc --noEmit --watch`) while you work. The compiler's error code (for example `TS2322`, type not assignable) is the most searchable part of any message." },
      ],
      example: {
        title: "Inference, annotations and an expected error",
        code: `const city = "Mumbai";
let count = 3;
const prices: number[] = [10, 20];

function total(items: number[]): number {
  return items.reduce((sum, item) => sum + item, 0);
}

// @ts-expect-error count is a number, so a string is rejected
count = "four";

console.log(city, count, total(prices));`,
        output: `Mumbai four 30`,
        notes: [
          "The assignment on the `@ts-expect-error` line is rejected by the compiler, but it still runs, because types do not exist at runtime. That is why `count` prints as `four`. Never ship code like this; the line only proves what the checker catches.",
          "`city` is inferred as the literal type `\"Mumbai\"`, not `string`, because a `const` can never change.",
        ],
      },
      challenges: [
        {
          id: "fix-the-types",
          title: "Make the compiler happy",
          task: "Three declarations disagree with their annotations. Fix the **values** (do not change the annotations) so `tsc` reports no errors.",
          check: "types",
          starterErrors: ["TS2322"],
          starter: `const rate: number = "7.5";
let active: boolean = 1;
const names: string[] = ["Asha", 42];`,
          hints: [
            "Read each error: it names the type it found and the type it expected.",
            "A number is written without quotes, a boolean is `true` or `false`, and every array element must be a string.",
          ],
          solution: `const rate: number = 7.5;
let active: boolean = true;
const names: string[] = ["Asha", "Ravi"];`,
          explain: "All three errors are `TS2322` (type not assignable). The fix is in the values because the annotations state the intent; changing them to match the bad values would only hide the bug.",
        },
        {
          id: "annotate-function",
          title: "Annotate a function",
          task: "`applyDiscount` has unannotated parameters, which strict mode rejects. Annotate it so prices and percentages are numbers and it returns a number (whole paise, rounded). Then run it.",
          starterErrors: ["TS7006"],
          starter: `function applyDiscount(price, percent) {
  return Math.round((price * (100 - percent)) / 100);
}

console.log(applyDiscount(2000, 10));
console.log(applyDiscount(999, 5));`,
          expected: `1800
949`,
          hints: [
            "Each parameter needs `: type`; the return type goes after the closing parenthesis.",
            "`function applyDiscount(price: number, percent: number): number`.",
          ],
          solution: `function applyDiscount(price: number, percent: number): number {
  return Math.round((price * (100 - percent)) / 100);
}

console.log(applyDiscount(2000, 10));
console.log(applyDiscount(999, 5));`,
          explain: "Parameters are the one place inference cannot help, so they are always annotated. The explicit return type is optional here (it would be inferred as `number`), but on exported functions it documents the contract and keeps a later edit from silently changing it.",
        },
        {
          id: "handle-missing",
          title: "Handle a value that might not exist",
          task: "`user.name` is optional, so `user.name.toUpperCase()` is an error under strict null checks. Make `displayName` return the upper-cased name, or `\"UNKNOWN\"` when there is none, without changing the `User` type.",
          starterErrors: ["TS18048"],
          starter: `type User = { id: number; name?: string };

function displayName(user: User): string {
  return user.name.toUpperCase();
}

console.log(displayName({ id: 1, name: "Asha" }));
console.log(displayName({ id: 2 }));`,
          expected: `ASHA
UNKNOWN`,
          hints: [
            "`user.name` has type `string | undefined`, and you can only call string methods on a string.",
            "Check for undefined first, or use `user.name?.toUpperCase() ?? \"UNKNOWN\"`.",
          ],
          solution: `type User = { id: number; name?: string };

function displayName(user: User): string {
  return user.name?.toUpperCase() ?? "UNKNOWN";
}

console.log(displayName({ id: 1, name: "Asha" }));
console.log(displayName({ id: 2 }));`,
          explain: "Optional chaining (`?.`) short-circuits to `undefined` when the name is missing, and `??` supplies the fallback. The compiler accepts it because the result can no longer be `undefined`. Without strict null checks this bug would only surface at runtime as \"Cannot read properties of undefined\".",
        },
        {
          id: "plan-literals",
          title: "Model a fixed set of options",
          task: "Export a `Plan` type that only allows `\"basic\"`, `\"gold\"` and `\"premium\"`, and `discountFor(plan)` returning 0, 5 and 10 percent. The tests include a `@ts-expect-error` line proving that `\"platinum\"` is rejected, so a loose `string` type will not compile.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export type Plan = string; // TODO: only the three plans

export function discountFor(plan: Plan): number {
  return 0; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { discountFor } from "./main.ts";

test("discounts by plan", () => {
  assert.equal(discountFor("basic"), 0);
  assert.equal(discountFor("gold"), 5);
  assert.equal(discountFor("premium"), 10);
});

test("unknown plans are a compile error", () => {
  // @ts-expect-error "platinum" is not a Plan
  discountFor("platinum");
});`,
          hints: [
            "A union of string literals: `\"basic\" | \"gold\" | \"premium\"`.",
            "A lookup object typed `Record<Plan, number>` makes the compiler check that every plan has a discount.",
          ],
          solution: `export type Plan = "basic" | "gold" | "premium";

const DISCOUNTS: Record<Plan, number> = {
  basic: 0,
  gold: 5,
  premium: 10,
};

export function discountFor(plan: Plan): number {
  return DISCOUNTS[plan];
}`,
          explain: "The union makes invalid plans unrepresentable, and `Record<Plan, number>` turns \"forgot to handle a plan\" into a compile error when you add a fourth one. `@ts-expect-error` in the test file is what proves the type rejects bad input: if `Plan` were `string`, that line would be an unused directive (`TS2578`) and `tsc` would fail.",
        },
      ],
      interview: [
        { q: "Does TypeScript make your code safer at runtime?", a: "No. Types are erased before the code runs and add no runtime checks. They catch mistakes at compile time. Data from outside (JSON, user input, an API) still has to be validated at runtime, and the types for it are only a claim until you do." },
        { q: "When should you annotate a type and when should you let TypeScript infer it?", a: "Annotate function parameters and the public shape of exported functions, classes and objects. Let inference handle local variables and obvious return types. Over-annotating adds noise and can widen literal types." },
        { q: "What does `strict` turn on, and why does it matter?", a: "It enables a family of flags including `strictNullChecks`, `noImplicitAny` and `strictFunctionTypes`. Without it, `null` and `undefined` slip into every type and untyped values become `any`, which removes most of the checker's value." },
      ],
    },
    {
      id: "arrays-tuples-enums",
      title: "Arrays, tuples & enums",
      summary: "Typed arrays, fixed-shape tuples, and the three ways to model a closed set of values.",
      minutes: 30,
      theory: [
        { type: "p", text: "Arrays and tuples both hold lists, but they answer different questions. An **array** (`T[]`) is any number of the same type. A **tuple** is a fixed number of elements where each position has its own type. At runtime both are plain JavaScript arrays; the difference exists only for the checker." },
        { type: "code", label: "arrays", code: "const ids: number[] = [1, 2, 3];\nconst names: Array<string> = [\"Asha\", \"Ravi\"];   // identical to string[]\nconst frozen: readonly number[] = [1, 2, 3];     // no push, pop, sort, index assignment\nconst copy: number[] = [...frozen];               // spread makes a mutable copy\n\nconst empty = [];             // evolves: any[] at first, then narrows as you push\nconst nums = [1, 2, 3];       // inferred number[]\nconst mixed = [1, \"a\"];       // inferred (string | number)[]" },
        { type: "tip", text: "Prefer `readonly T[]` for **parameters** that you only read. A function that takes `readonly number[]` accepts both mutable and readonly arrays, and the compiler proves it does not modify the caller's data. A `number[]` parameter would reject a readonly argument." },
        { type: "h", text: "Tuples" },
        { type: "p", text: "Use a tuple when position carries meaning: a `[key, value]` pair, a `[lat, lng]` coordinate, the return value of a function that gives back two things. Elements can be **labelled** (the labels are documentation only), **optional**, or collected with a **rest** element." },
        { type: "code", label: "tuples", code: "const point: [x: number, y: number] = [3, 4];\nconst [x, y] = point;                           // destructuring keeps each type\n\ntype Row = [id: number, name: string, ...tags: string[]];   // rest element\ntype Range = [from: number, to?: number];                    // optional element\n\nconst ro: readonly [number, number] = [1, 2];   // a read-only pair\nfunction minMax(n: number[]): [min: number, max: number] {\n  return [Math.min(...n), Math.max(...n)];\n}\nconst [lo, hi] = minMax([4, 1, 9]);             // lo: number, hi: number" },
        { type: "warn", text: "A tuple type is not enforced against mutation methods: `const t: [number, number] = [1, 2]; t.push(3)` compiles. Use `readonly [number, number]` when the length must really stay fixed. Indexing past the end (`t[2]`) is an error for a tuple but silently `number` for an array, unless you turn on `noUncheckedIndexedAccess`." },
        { type: "h", text: "Modelling a closed set of values" },
        { type: "p", text: "Three tools solve \"this value is one of a fixed list\". Each has a different runtime cost, and interviewers love asking which you would pick." },
        { type: "list", items: [
          "**Union of literals** (`\"admin\" | \"editor\"`): zero runtime code, perfect inference, values are plain strings you can send over JSON. The default choice.",
          "**`as const` object** plus a derived type: gives you a runtime object to iterate or look up (`Object.values`) while the type stays a union. The best choice when you need both.",
          "**`enum`**: real runtime object, but it is TypeScript-only syntax, not erasable. A string enum is *nominal*: `\"debug\"` is not assignable to `LogLevel`, only `LogLevel.Debug` is. A numeric enum also exposes a reverse mapping (`Priority[1]`).",
        ] },
        { type: "code", label: "the as const object pattern", code: "const Status = { Active: \"active\", Paused: \"paused\", Archived: \"archived\" } as const;\ntype Status = (typeof Status)[keyof typeof Status];   // \"active\" | \"paused\" | \"archived\"\n\nconst all = Object.values(Status);   // (\"active\" | \"paused\" | \"archived\")[]\ntype Key = keyof typeof Status;      // \"Active\" | \"Paused\" | \"Archived\"\n\nenum Priority { Low = 1, Medium, High }   // numeric: Low=1, Medium=2, High=3\nenum Level { Debug = \"debug\", Info = \"info\" }" },
        { type: "warn", text: "**Node cannot run enums.** Node 22+ strips types but does not transform code, so `enum` (and `const enum`, `namespace` with values, constructor parameter properties) fail with `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`. Use a union or an `as const` object, or compile with `tsc` or run with `tsx`. The challenges here that use `enum` are check-only. A `const enum` is worse still: it is inlined by the compiler, which breaks under `isolatedModules`, in published libraries, and with single-file transpilers." },
        { type: "tip", text: "`Object.keys(obj)` is typed `string[]`, not `(keyof typeof obj)[]`, because an object may legally have extra properties at runtime. `Object.values(Status)` on an `as const` object keeps the literal union. When you need typed keys, cast deliberately: `Object.keys(obj) as (keyof typeof obj)[]`, and know it is a claim, not a proof." },
      ],
      example: {
        title: "Tuples, readonly arrays and an as const object",
        code: `const Role = { Admin: "admin", Editor: "editor", Viewer: "viewer" } as const;
type Role = (typeof Role)[keyof typeof Role];

const roles: Role[] = Object.values(Role);
console.log(roles.join(","));

const point: [x: number, y: number] = [3, 4];
const [x, y] = point;
console.log(Math.hypot(x, y));

const row: [id: number, name: string, ...tags: string[]] = [7, "Asha", "go", "ts"];
const [id, name, ...tags] = row;
console.log(id, name, tags.length);

const frozen: readonly number[] = [1, 2, 3];
// @ts-expect-error readonly arrays have no push
frozen.push(4);
console.log(frozen.length);`,
        output: `admin,editor,viewer
5
7 Asha 2
4`,
        notes: [
          "`readonly` is a compile-time promise only: the rejected `push` still runs, which is why the length is 4. Use `Object.freeze` if you need runtime immutability.",
          "`Object.values(Role)` keeps the literal union because `as const` froze the property types. Without `as const` it would be `string[]`.",
        ],
      },
      challenges: [
        {
          id: "fix-array-types",
          title: "Make the compiler happy",
          task: "Four lines disagree with their types. Fix the values (keep every annotation). For the `readonly` array, do not drop `readonly`: build a new array `moreIds` that has the extra element instead of pushing.",
          check: "types",
          starterErrors: ["TS2322","TS2339"],
          starter: `const scores: number[] = [90, "85", 70];
const entry: [string, number] = ["retries"];
const ids: readonly number[] = [1, 2, 3];
ids.push(4);`,
          hints: [
            "Read each error: it names the type it found and the type it expected. A tuple needs exactly its declared elements.",
            "A tuple `[string, number]` needs two elements, in that order.",
            "Replace `ids.push(4)` with `const moreIds: readonly number[] = [...ids, 4];`.",
          ],
          solution: `const scores: number[] = [90, 85, 70];
const entry: [string, number] = ["retries", 3];
const ids: readonly number[] = [1, 2, 3];
const moreIds: readonly number[] = [...ids, 4];`,
          explain: "A mistyped element is `TS2322`, a tuple of the wrong length is also `TS2322`, and calling a mutating method on a readonly array is `TS2339` (the method does not exist on the readonly type). Spreading into a new array is the idiomatic way to \"change\" immutable data.",
        },
        {
          id: "minmax-tuples",
          title: "Return a tuple",
          task: "Implement `minMax` (smallest and largest value) and `parseEntry` (`\"retries=3\"` into the key and the value **as a number**). The return types are labelled tuples, so callers can destructure them. Then run it.",
          starter: `function minMax(nums: number[]): [min: number, max: number] {
  return [0, 0]; // TODO
}

function parseEntry(line: string): [key: string, value: number] {
  return ["", 0]; // TODO
}

const [lo, hi] = minMax([4, 9, 2, 7]);
console.log(lo, hi);

const [key, value] = parseEntry("retries=3");
console.log(key, value + 1);`,
          expected: `2 9
retries 4`,
          hints: [
            "`Math.min(...nums)` and `Math.max(...nums)` spread the array into arguments.",
            "`line.split(\"=\")` gives `[key, rawValue]`; convert the second with `Number(...)`.",
          ],
          solution: `function minMax(nums: number[]): [min: number, max: number] {
  return [Math.min(...nums), Math.max(...nums)];
}

function parseEntry(line: string): [key: string, value: number] {
  const [key, rawValue] = line.split("=");
  return [key, Number(rawValue)];
}

const [lo, hi] = minMax([4, 9, 2, 7]);
console.log(lo, hi);

const [key, value] = parseEntry("retries=3");
console.log(key, value + 1);`,
          explain: "Returning a tuple lets the caller name the parts however it likes while each keeps its own type (`value + 1` is arithmetic because the second element is a `number`; with a string it would print `31`). Note that `split` is typed `string[]`, so `key` and `rawValue` are `string` even if the input had no `=`; turning on `noUncheckedIndexedAccess` would make you handle that.",
        },
        {
          id: "enum-and-const-object",
          title: "An enum and an as const object",
          task: "Part 1: replace `type Priority = number` with a numeric `enum Priority` (`Low = 1`, then `Medium` and `High` auto-numbered). Part 2: make `Channel` an `as const` object and derive the union type `Channel` from its values. Everything below the marker must compile unchanged. This challenge is check-only because Node cannot run enums.",
          check: "types",
          starterErrors: ["TS2344","TS2693","TS2578"],
          starter: `type Priority = number; // TODO: make this an enum

const Channel = { Email: "email", Sms: "sms", Push: "push" }; // TODO: as const
type Channel = string; // TODO: derive the union of the values

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type PriorityKeys = Expect<Equal<keyof typeof Priority, "Low" | "Medium" | "High">>;
const urgent: Priority = Priority.High;
const asNumber: number = Priority.Medium;
// @ts-expect-error enum values are not plain strings
const fromString: Priority = "high";

type ChannelValues = Expect<Equal<Channel, "email" | "sms" | "push">>;
type ChannelKeys = Expect<Equal<keyof typeof Channel, "Email" | "Sms" | "Push">>;
const chosen: Channel = Channel.Sms;
// @ts-expect-error "fax" is not a Channel
const unknownChannel: Channel = "fax";
// @ts-expect-error as const makes the properties readonly
Channel.Email = "sms";`,
          hints: [
            "`enum Priority { Low = 1, Medium, High }`: members after an initialised numeric member count up from it.",
            "`as const` after the object literal freezes the property types to the literals `\"email\"` and so on.",
            "`type Channel = (typeof Channel)[keyof typeof Channel];` the same name can be both a value and a type.",
          ],
          solution: `enum Priority { Low = 1, Medium, High }

const Channel = { Email: "email", Sms: "sms", Push: "push" } as const;
type Channel = (typeof Channel)[keyof typeof Channel];

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type PriorityKeys = Expect<Equal<keyof typeof Priority, "Low" | "Medium" | "High">>;
const urgent: Priority = Priority.High;
const asNumber: number = Priority.Medium;
// @ts-expect-error enum values are not plain strings
const fromString: Priority = "high";

type ChannelValues = Expect<Equal<Channel, "email" | "sms" | "push">>;
type ChannelKeys = Expect<Equal<keyof typeof Channel, "Email" | "Sms" | "Push">>;
const chosen: Channel = Channel.Sms;
// @ts-expect-error "fax" is not a Channel
const unknownChannel: Channel = "fax";
// @ts-expect-error as const makes the properties readonly
Channel.Email = "sms";`,
          explain: "`enum Priority` creates both a type and a runtime object (and exists only after the compiler transforms it, so Node cannot run this file). The `as const` object gives the same single source of truth with plain erasable syntax: one declaration provides the runtime values, the key union (`keyof typeof`) and the value union (`(typeof X)[keyof typeof X]`). An unused `@ts-expect-error` (`TS2578`) is how the checks catch a too-loose answer.",
        },
        {
          id: "roles-from-array",
          title: "One list, one type",
          task: "Export `ROLES` as a readonly tuple of `\"admin\"`, `\"editor\"`, `\"viewer\"`, a `Role` type derived from it, `permissionsFor(role)` (admin: read, write, delete; editor: read, write; viewer: read), and `parseRole(input)` returning the matching role or `undefined`. The tests prove `\"owner\"` is rejected at compile time, so `Role` must not be `string`.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export const ROLES = ["admin", "editor", "viewer"]; // TODO: readonly tuple
export type Role = string; // TODO: derive from ROLES

export function permissionsFor(role: Role): readonly string[] {
  return []; // TODO
}

export function parseRole(input: string): Role | undefined {
  return undefined; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { ROLES, permissionsFor, parseRole } from "./main.ts";
import type { Role } from "./main.ts";

test("lists the roles", () => {
  assert.deepEqual([...ROLES], ["admin", "editor", "viewer"]);
});

test("permissions per role", () => {
  assert.deepEqual(permissionsFor("admin"), ["read", "write", "delete"]);
  assert.deepEqual(permissionsFor("editor"), ["read", "write"]);
  assert.deepEqual(permissionsFor("viewer"), ["read"]);
});

test("parseRole accepts only real roles", () => {
  assert.equal(parseRole("editor"), "editor");
  assert.equal(parseRole("owner"), undefined);
});

test("Role is the union of the array's values", () => {
  const first: Role = ROLES[0];
  assert.equal(first, "admin");
  // @ts-expect-error "owner" is not a Role
  permissionsFor("owner");
});

function neverCalled() {
  // @ts-expect-error ROLES is readonly
  ROLES.push("owner");
}
void neverCalled;`,
          hints: [
            "`as const` on the array literal makes it `readonly [\"admin\", \"editor\", \"viewer\"]`.",
            "`(typeof ROLES)[number]` is the union of every element type.",
            "A `Record<Role, readonly string[]>` forces you to list every role, and `ROLES.find((role) => role === input)` returns `Role | undefined` without a cast.",
          ],
          solution: `export const ROLES = ["admin", "editor", "viewer"] as const;
export type Role = (typeof ROLES)[number];

const PERMISSIONS: Record<Role, readonly string[]> = {
  admin: ["read", "write", "delete"],
  editor: ["read", "write"],
  viewer: ["read"],
};

export function permissionsFor(role: Role): readonly string[] {
  return PERMISSIONS[role];
}

export function parseRole(input: string): Role | undefined {
  return ROLES.find((role) => role === input);
}`,
          explain: "One array is the single source of truth: the runtime list (for validation and iteration) and the `Role` union are derived from it, so they cannot drift apart. `find` with an equality check returns the *array's* element, which is already typed `Role`, so no cast or type guard is needed to turn a `string` into a `Role`. `Record<Role, ...>` makes adding a fourth role a compile error until its permissions exist.",
        },
      ],
      interview: [
        { q: "Enum, union of literals or `as const` object: which do you pick?", a: "A union of literals by default: no runtime code, great inference, plain JSON-friendly values. An `as const` object when I also need the values at runtime (iteration, lookup, validation), deriving the type from it. A regular enum only when the codebase already uses them or I need a nominal string type, knowing that it is not erasable (breaks type-stripping runtimes and `erasableSyntaxOnly`) and that `const enum` is fragile under `isolatedModules`." },
        { q: "Why is `Object.keys(obj)` typed `string[]` and not `(keyof T)[]`?", a: "Because TypeScript types are structural and open: a value of type `{ a: number }` may have extra properties at runtime (it may be a subtype), so the keys are not guaranteed to be only `\"a\"`. Casting (`as (keyof T)[]`) is fine when you control the object, but it is an assertion." },
        { q: "What is the difference between a tuple and an array type?", a: "An array `T[]` has any length and one element type. A tuple `[A, B]` has a fixed length with a type per position (plus optional, rest and labelled elements). At runtime both are JavaScript arrays. Mutating methods like `push` are still allowed on a mutable tuple, so use `readonly [A, B]` to really fix it." },
      ],
    },
    {
      id: "objects-interfaces",
      title: "Objects, interfaces & structural typing",
      summary: "Describe object shapes with `type` and `interface`, and understand why TypeScript compares shapes, not names.",
      minutes: 30,
      theory: [
        { type: "p", text: "Most of the types you write describe **objects**. An object type lists property names with their types. You can write it inline, as a `type` alias, or as an `interface`; the three are interchangeable for plain shapes." },
        { type: "code", label: "object types", code: "type Point = { x: number; y: number };\n\ninterface User {\n  readonly id: number;          // cannot be reassigned\n  name: string;\n  email?: string;               // optional: string | undefined\n  address: { city: string; pin: string };   // nested object type\n}\n\nfunction show(u: User) {\n  // u.id = 2;                  // error: read-only property\n  return u.name + \" \" + (u.email ?? \"no email\") + \" \" + u.address.city;\n}" },
        { type: "h", text: "Index signatures and Record" },
        { type: "p", text: "When the keys are not known ahead of time (a word count, a cache, a lookup table), use an **index signature** or its alias `Record<K, V>`. Every property must match the value type." },
        { type: "code", label: "dictionaries", code: "type Counts = { [word: string]: number };   // same as Record<string, number>\nconst counts: Counts = {};\ncounts[\"go\"] = 1;                           // any string key is allowed\nconst c = counts[\"rust\"];                   // typed number, but may be undefined at runtime!\n\ntype Env = Record<\"dev\" | \"prod\", string>;  // a fixed set of keys: both are required" },
        { type: "warn", text: "Reading from an index signature is typed `number`, not `number | undefined`, even though a missing key gives `undefined`. Turn on `noUncheckedIndexedAccess` to make the compiler insert the `| undefined`, or guard the read yourself." },
        { type: "h", text: "Excess property checking" },
        { type: "p", text: "When you assign a **fresh object literal** directly to a typed target, TypeScript rejects properties the target does not declare, because it is almost always a typo. The check applies to the literal only: if you put the same object in a variable first, extra properties are allowed, because shapes are compared structurally." },
        { type: "code", label: "excess properties", code: "interface Options { retries: number }\n\nconst a: Options = { retries: 3, retrys: 4 };   // error TS2353: the literal has an unknown property\nconst raw = { retries: 3, verbose: true };\nconst b: Options = raw;                          // fine: not a fresh literal\n\ninterface Style { color?: string }            // every property optional: a \"weak\" type\nconst style = { colour: \"red\" };\nconst s: Style = style;                          // error TS2559: nothing in common with Style" },
        { type: "h", text: "interface vs type" },
        { type: "list", items: [
          "**Declaration merging**: two `interface Config` declarations in one scope merge into one. A `type` alias cannot be declared twice. This is how libraries let you extend their types (`Express.Request`, `Window`).",
          "**Extending**: `interface B extends A` reports a conflict when a property type is incompatible. `type B = A & {...}` (intersection) quietly produces `never` for a conflicting property instead.",
          "**Reach**: `type` can name anything: unions, tuples, primitives, mapped and conditional types. `interface` is only for object shapes (and callable or constructable ones).",
          "Rule of thumb: `interface` for public object contracts and class shapes, `type` for unions and computed types. Pick one and stay consistent.",
        ] },
        { type: "h", text: "Structural typing" },
        { type: "p", text: "TypeScript is **structural**: a value fits a type if it has at least the required properties with compatible types. The name of the type, or the class it came from, does not matter. Go interfaces work the same way, so this will feel familiar. It also means two unrelated types with the same shape are interchangeable; when they must not be (a `UserId` and an `OrderId`, both numbers), add a *brand* (a later lesson)." },
        { type: "warn", text: "`{}` does not mean \"empty object\". It means \"any value that is not `null` or `undefined`\", so `const x: {} = 5` compiles. For \"some object\" use `object` or `Record<string, unknown>`; for \"an object with no properties\" use `Record<string, never>`." },
        { type: "tip", text: "Optional (`email?: string`) means the property may be missing. A required property that holds `undefined` (`email: string | undefined`) must still be written out. With `exactOptionalPropertyTypes` on, `email?: string` also forbids explicitly assigning `undefined`." },
      ],
      example: {
        title: "Extending, merging and structural fit",
        code: `interface Named {
  name: string;
}

interface Employee extends Named {
  readonly id: number;
  manager?: Employee;
}

interface Config { host: string }
interface Config { port: number }          // merges with the declaration above
const config: Config = { host: "localhost", port: 8080 };

function describe(e: Employee): string {
  return e.id + ":" + e.name + (e.manager ? " reports to " + e.manager.name : "");
}

const boss: Employee = { id: 1, name: "Meera" };
const extra = { id: 2, name: "Ravi", manager: boss, team: "platform" };

console.log(describe(extra));                 // extra properties are fine from a variable
// @ts-expect-error the literal has a property Employee does not declare
console.log(describe({ id: 3, name: "Asha", team: "data" }));

const byName: Record<string, number> = { [boss.name]: boss.id };
console.log(JSON.stringify(byName), config.host + ":" + config.port);`,
        output: `2:Ravi reports to Meera
3:Asha
{"Meera":1} localhost:8080`,
        notes: [
          "`extra` has a `team` property that `Employee` never mentions. Passing the variable is fine (structural typing), but the same literal written inline is rejected by the excess property check. The rejected call still runs, which is why it prints `3:Asha`.",
          "The two `interface Config` declarations were merged into one type with both properties; `type Config = ...` twice would be a duplicate identifier error.",
        ],
      },
      challenges: [
        {
          id: "fix-object-errors",
          title: "Make the compiler happy",
          task: "Four lines break the `User` contract. Fix them without changing the interface: remove the unknown property, copy instead of reassigning the `readonly` id (`updated` has id 2), handle the optional email with a fallback of `\"none\"`, and fix the dictionary value.",
          check: "types",
          starterErrors: ["TS2353","TS2540","TS2322"],
          starter: `interface User {
  readonly id: number;
  name: string;
  email?: string;
}

const user: User = { id: 1, name: "Asha", nickname: "A" };
user.id = 2;
const email: string = user.email;
const ages: { [name: string]: number } = { asha: 31, ravi: "29" };`,
          hints: [
            "An unknown property on a fresh literal is `TS2353`. Delete it (or add it to the interface if it were part of the contract).",
            "Create a new object: `const updated: User = { ...user, id: 2 };`.",
            "`user.email` is `string | undefined`; `user.email ?? \"none\"` is a `string`.",
          ],
          solution: `interface User {
  readonly id: number;
  name: string;
  email?: string;
}

const user: User = { id: 1, name: "Asha" };
const updated: User = { ...user, id: 2 };
const email: string = user.email ?? "none";
const ages: { [name: string]: number } = { asha: 31, ravi: 29 };`,
          explain: "Each error maps to one concept: excess property check (`TS2353`), `readonly` (`TS2540`), optional means `| undefined` (`TS2322`), and an index signature constrains every value (`TS2322`). Copy-with-change (`{ ...user, id: 2 }`) is how you \"modify\" readonly data.",
        },
        {
          id: "chain-of-command",
          title: "Extend an interface",
          task: "`chain` prints an employee and the managers above them. Declare the types so it compiles: `Person` has a `name`; `Employee` extends `Person`, has a numeric `id`, and an optional `manager` that is itself an `Employee`. Then run it.",
          starterErrors: ["TS2304"],
          starter: `// TODO: interface Person
// TODO: interface Employee extends Person

function chain(e: Employee): string {
  const names: string[] = [];
  let current: Employee | undefined = e;
  while (current) {
    names.push(current.name);
    current = current.manager;
  }
  return names.join(" > ");
}

const cto: Employee = { id: 1, name: "Meera" };
const lead: Employee = { id: 2, name: "Ravi", manager: cto };
const dev: Employee = { id: 3, name: "Asha", manager: lead };

console.log(chain(dev));
console.log(chain(cto));`,
          expected: `Asha > Ravi > Meera
Meera`,
          hints: [
            "`interface Person { name: string }`.",
            "`interface Employee extends Person { ... }` adds `id: number` and `manager?: Employee`; an interface may refer to itself.",
          ],
          solution: `interface Person {
  name: string;
}

interface Employee extends Person {
  id: number;
  manager?: Employee;
}

function chain(e: Employee): string {
  const names: string[] = [];
  let current: Employee | undefined = e;
  while (current) {
    names.push(current.name);
    current = current.manager;
  }
  return names.join(" > ");
}

const cto: Employee = { id: 1, name: "Meera" };
const lead: Employee = { id: 2, name: "Ravi", manager: cto };
const dev: Employee = { id: 3, name: "Asha", manager: lead };

console.log(chain(dev));
console.log(chain(cto));`,
          explain: "`extends` copies the base members into the new interface (and checks that they stay compatible). A self-referencing property is how recursive data such as org charts, trees and linked lists are typed; the optional `manager` is what ends the recursion. The loop variable is annotated `Employee | undefined` because `while (current)` narrows it, and `current.manager` is already `Employee | undefined`.",
        },
        {
          id: "shape-toolbox",
          title: "Dictionaries, merging and readonly",
          task: "Make the three parts compile: (a) `Inventory` maps any item name to a count; (b) add a second `interface AppConfig` declaration that adds `port: number` (merging); (c) give `Point` readonly `x` and `y`. Everything under the marker must compile unchanged.",
          check: "types",
          starterErrors: ["TS2339","TS2353","TS2578"],
          starter: `type Inventory = {}; // TODO (a)

interface AppConfig {
  host: string;
}
// TODO (b): declare AppConfig again here

type Point = { x: number; y: number }; // TODO (c)

// ---- checks: do not edit ----
const stock: Inventory = { apples: 3, pears: 0 };
stock.kiwis = 5;
// @ts-expect-error counts must be numbers
stock.plums = "many";

const config: AppConfig = { host: "localhost", port: 8080 };
// @ts-expect-error port is now required
const incomplete: AppConfig = { host: "localhost" };

const origin: Point = { x: 0, y: 0 };
// @ts-expect-error x is readonly
origin.x = 1;`,
          hints: [
            "`type Inventory = { [item: string]: number }` or `Record<string, number>`.",
            "Declaring `interface AppConfig { port: number }` again in the same scope merges the two.",
            "`{ readonly x: number; readonly y: number }`.",
          ],
          solution: `type Inventory = { [item: string]: number };

interface AppConfig {
  host: string;
}
interface AppConfig {
  port: number;
}

type Point = { readonly x: number; readonly y: number };

// ---- checks: do not edit ----
const stock: Inventory = { apples: 3, pears: 0 };
stock.kiwis = 5;
// @ts-expect-error counts must be numbers
stock.plums = "many";

const config: AppConfig = { host: "localhost", port: 8080 };
// @ts-expect-error port is now required
const incomplete: AppConfig = { host: "localhost" };

const origin: Point = { x: 0, y: 0 };
// @ts-expect-error x is readonly
origin.x = 1;`,
          explain: "`{}` accepts any non-null value, so the starter rejects `stock.kiwis` (`TS2339`): it has no such property. An index signature opens the keys while keeping the value type closed. Merging only works for `interface`; this is the mechanism libraries use so you can add fields to `Request` or `Window`. `readonly` on properties is shallow and compile-time only.",
        },
        {
          id: "merge-options",
          title: "Typed options with overrides",
          task: "Implement `mergeOptions(base, overrides)`: it returns a **new** `Options` where `overrides` replace the base values, and `headers` are merged (override wins). The overrides may contain any subset of options. The tests also prove that a mistyped option name is a compile error and that `DEFAULTS.headers` is read-only.",
          check: "test",
          starterErrors: ["TS2345"],
          starter: `export interface Options {
  retries: number;
  timeoutMs: number;
  verbose?: boolean;
  headers: Readonly<Record<string, string>>;
}

export const DEFAULTS: Options = {
  retries: 3,
  timeoutMs: 1000,
  headers: { accept: "application/json" },
};

export function mergeOptions(base: Options, overrides: Options): Options {
  return base; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, mergeOptions } from "./main.ts";

test("applies only the given overrides", () => {
  const merged = mergeOptions(DEFAULTS, { retries: 5 });
  assert.equal(merged.retries, 5);
  assert.equal(merged.timeoutMs, 1000);
  assert.equal(merged.verbose, undefined);
});

test("merges headers, override wins", () => {
  const merged = mergeOptions(DEFAULTS, { headers: { accept: "text/plain", "x-id": "7" } });
  assert.deepEqual(merged.headers, { accept: "text/plain", "x-id": "7" });
  const kept = mergeOptions(DEFAULTS, { verbose: true });
  assert.deepEqual(kept.headers, { accept: "application/json" });
});

test("does not mutate the defaults", () => {
  mergeOptions(DEFAULTS, { retries: 9, headers: { a: "b" } });
  assert.equal(DEFAULTS.retries, 3);
  assert.deepEqual(DEFAULTS.headers, { accept: "application/json" });
});

test("typos and read-only writes are compile errors", () => {
  // @ts-expect-error retrys is not an option
  mergeOptions(DEFAULTS, { retrys: 3 });
});

function neverCalled() {
  // @ts-expect-error headers are readonly
  DEFAULTS.headers["x-id"] = "1";
}
void neverCalled;`,
          hints: [
            "A parameter that accepts \"any subset of `Options`\" is `Partial<Options>`.",
            "Spread both objects into a new one: `{ ...base, ...overrides }`; then set `headers` separately.",
            "`headers: { ...base.headers, ...overrides.headers }`. Spreading `undefined` is allowed and adds nothing.",
          ],
          solution: `export interface Options {
  retries: number;
  timeoutMs: number;
  verbose?: boolean;
  headers: Readonly<Record<string, string>>;
}

export const DEFAULTS: Options = {
  retries: 3,
  timeoutMs: 1000,
  headers: { accept: "application/json" },
};

export function mergeOptions(base: Options, overrides: Partial<Options>): Options {
  return {
    ...base,
    ...overrides,
    headers: { ...base.headers, ...overrides.headers },
  };
}`,
          explain: "`Partial<Options>` makes every property optional, so callers pass a subset, yet the excess property check still rejects `retrys` because the literal is fresh. Building a new object with spreads leaves `DEFAULTS` untouched (immutability by construction), and the nested `headers` need their own spread because spread is shallow. `Readonly<Record<string, string>>` is what makes the header write a compile error.",
        },
      ],
      interview: [
        { q: "What is the difference between `interface` and `type`?", a: "For object shapes they are almost interchangeable. Interfaces support declaration merging and report conflicts on `extends`; type aliases can also name unions, tuples, primitives and computed (mapped, conditional) types, and an intersection with conflicting properties yields `never` silently. I use `interface` for public object contracts and `type` for everything else, consistently." },
        { q: "Why does `const p: Point = { x: 1, y: 2, z: 3 }` fail, while assigning the same object from a variable works?", a: "Excess property checking only applies to fresh object literals, because an extra property on a literal is almost certainly a typo. A variable holding the object is compared structurally: it has the required properties, so it is assignable; extra properties are allowed." },
        { q: "Is TypeScript structurally or nominally typed, and what does that change?", a: "Structurally: compatibility depends on the shape, not the declared name. Any value with the right properties satisfies an interface without `implements`, much like Go interfaces. The downside is that distinct concepts with the same shape (`UserId` vs `OrderId`) are interchangeable unless you add a brand." },
      ],
    },
    {
      id: "unions-narrowing-basics",
      title: "Unions & narrowing basics",
      summary: "Model \"one of several types\" with unions, and let control flow narrow them to something you can use.",
      minutes: 30,
      theory: [
        { type: "p", text: "A **union type** `A | B` means \"a value that is either an `A` or a `B`\". It is the most-used feature in everyday TypeScript: optional values (`string | undefined`), fixed option sets (`\"asc\" | \"desc\"`), results that can be several shapes. On a union you may only use what **all** members share, until you **narrow** it." },
        { type: "code", label: "unions", code: "type Id = string | number;\ntype Direction = \"asc\" | \"desc\";                    // a union of literal types\ntype MaybeName = string | null | undefined;\n\nfunction pad(id: Id) {\n  // id.padStart(5)              // error: padStart does not exist on number\n  if (typeof id === \"string\") {\n    return id.padStart(5, \"0\");  // here id is string\n  }\n  return String(id).padStart(5, \"0\");               // here id is number\n}" },
        { type: "h", text: "How narrowing works" },
        { type: "p", text: "The compiler follows your control flow (**control-flow analysis**). Inside an `if`, after an early `return`, in the right-hand side of `&&`, the type of a variable is refined by the condition you tested. These are the checks it understands:" },
        { type: "list", items: [
          "`typeof x === \"string\"` (also `\"number\"`, `\"boolean\"`, `\"bigint\"`, `\"symbol\"`, `\"function\"`, `\"undefined\"`, `\"object\"`).",
          "**Truthiness**: `if (x)` removes `null`, `undefined`, `0`, `\"\"`, `false`, `0n`.",
          "**Equality**: `x === \"asc\"`, `x !== undefined`, `x != null` (loose equality removes both `null` and `undefined`), `a === b` narrows both to their overlap.",
          "**`in`**: `\"radius\" in shape` narrows to the union members that have that property.",
          "`Array.isArray(x)`, `x instanceof Date`, and assignments (`let v: string | number = 5` is a `number` until reassigned).",
        ] },
        { type: "warn", text: "Truthiness narrowing is a bug magnet for numbers and strings: `if (!count)` is true for `0`, and `if (!name)` is true for `\"\"`. When a value can legitimately be `0` or empty, test `=== undefined` or `== null` instead. Also `typeof null === \"object\"`, so `typeof x === \"object\"` alone does not rule out `null`." },
        { type: "h", text: "Discriminated unions" },
        { type: "p", text: "Give every member of a union a **literal property with the same name** (the *discriminant*, conventionally `kind` or `type`) and a `switch` on it narrows the whole object. This is the idiomatic way to model results, events, actions and states, and the TypeScript answer to Go's tagged-struct or Rust's enum." },
        { type: "code", label: "discriminated union + exhaustiveness", code: "type Shape =\n  | { kind: \"circle\"; radius: number }\n  | { kind: \"rect\"; width: number; height: number };\n\nfunction area(shape: Shape): number {\n  switch (shape.kind) {\n    case \"circle\": return Math.PI * shape.radius ** 2;   // shape is the circle member\n    case \"rect\":   return shape.width * shape.height;\n    default: {\n      const unreachable: never = shape;   // errors if a new kind is added and not handled\n      return unreachable;\n    }\n  }\n}" },
        { type: "tip", text: "The `never` assignment in `default` is an **exhaustiveness check**: if someone adds `{ kind: \"triangle\" }` to `Shape`, this line stops compiling and points at every `switch` that needs updating. The next lessons cover `never` and the helper functions that make this tidy." },
        { type: "h", text: "Removing null from arrays" },
        { type: "p", text: "`items.filter(Boolean)` is the classic JavaScript way to drop empty entries, but the compiler does not understand it: the result is still `(string | null | undefined)[]`. Since TypeScript 5.5 a filter callback like `(x) => x !== null && x !== undefined` **infers a type predicate**, so the result is `string[]`. Note that the two are different at runtime too: `filter(Boolean)` also drops `\"\"` and `0`." },
      ],
      example: {
        title: "typeof, in, discriminated unions and exhaustiveness",
        code: `type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "rect"; width: number; height: number };

function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle":
      return Math.round(Math.PI * shape.radius ** 2);
    case "rect":
      return shape.width * shape.height;
    default: {
      const unreachable: never = shape;
      return unreachable;
    }
  }
}

function label(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "empty";
  if (typeof value === "number") return "n" + value.toFixed(1);
  return "s" + value.trim();
}

type Cat = { meow: () => string };
type Dog = { bark: () => string };
function speak(pet: Cat | Dog): string {
  return "meow" in pet ? pet.meow() : pet.bark();
}

console.log(area({ kind: "circle", radius: 2 }), area({ kind: "rect", width: 3, height: 4 }));
console.log(label(0), label("  go "), label(null));
console.log(speak({ bark: () => "woof" }));

const raw: (string | null)[] = ["a", null, "b"];
const clean: string[] = raw.filter((item) => item !== null);
console.log(clean.length);`,
        output: `13 12
n0.0 sgo empty
woof
2`,
        notes: [
          "`label(0)` prints `n0.0`: it tests `=== null || === undefined` rather than truthiness, so a legitimate `0` is not treated as missing.",
          "The `filter` callback is inferred as a type predicate (TypeScript 5.5+), which is why `clean` can be assigned to `string[]` without a cast.",
        ],
      },
      challenges: [
        {
          id: "narrow-it",
          title: "Narrow before you use it",
          task: "Three functions use a member that does not exist on every part of their union. Fix each body by narrowing (do not change the signatures): `typeof` for `pad`, an explicit `undefined` check for `firstChar` (return `\"\"` when missing), and `in` for `areaOf`.",
          check: "types",
          starterErrors: ["TS2339","TS18048"],
          starter: `function pad(value: string | number): string {
  return value.padStart(5, "0");
}

function firstChar(text: string | undefined): string {
  return text[0];
}

function areaOf(shape: { radius: number } | { side: number }): number {
  return shape.side * shape.side;
}`,
          hints: [
            "`if (typeof value === \"number\") { value = String(value); }` or branch on `typeof value === \"string\"`.",
            "`if (text === undefined) return \"\";` then `text` is a `string` for the rest of the function.",
            "`\"side\" in shape` narrows to the member that has `side`; the other branch has `radius`.",
          ],
          solution: `function pad(value: string | number): string {
  if (typeof value === "number") {
    return String(value).padStart(5, "0");
  }
  return value.padStart(5, "0");
}

function firstChar(text: string | undefined): string {
  if (text === undefined) return "";
  return text[0];
}

function areaOf(shape: { radius: number } | { side: number }): number {
  if ("side" in shape) {
    return shape.side * shape.side;
  }
  return Math.PI * shape.radius ** 2;
}`,
          explain: "Each error is the same message in disguise: a property that only some members of the union have (`TS2339`, `TS18048` for a possibly-undefined value). The fix is never a cast; it is a check the compiler understands. After `if (text === undefined) return`, the rest of the function sees `string`: that is control-flow analysis.",
        },
        {
          id: "summarize-input",
          title: "Narrow four ways",
          task: "Implement `summarize(input)`: `null` gives `nothing`; a string gives `text:` plus the length of the **trimmed** string; an array gives `list of N`; a number gives `number ` plus the value with one decimal (`toFixed(1)`). `0` and `\"\"` are valid inputs, not \"missing\". Then run it.",
          starter: `function summarize(input: string | string[] | number | null): string {
  return "?"; // TODO
}

const inputs: (string | string[] | number | null)[] = ["  hi ", ["a", "b", "c"], 2.25, 0, "", null];
for (const input of inputs) {
  console.log(summarize(input));
}`,
          expected: `text:2
list of 3
number 2.3
number 0.0
text:0
nothing`,
          hints: [
            "Handle `null` with `=== null` first, not with `if (!input)`: that would also catch `0` and `\"\"`.",
            "`Array.isArray(input)`, then `typeof input === \"string\"`; what is left is a `number`.",
          ],
          solution: `function summarize(input: string | string[] | number | null): string {
  if (input === null) return "nothing";
  if (Array.isArray(input)) return "list of " + input.length;
  if (typeof input === "string") return "text:" + input.trim().length;
  return "number " + input.toFixed(1);
}

const inputs: (string | string[] | number | null)[] = ["  hi ", ["a", "b", "c"], 2.25, 0, "", null];
for (const input of inputs) {
  console.log(summarize(input));
}`,
          explain: "Each `if` removes a member from the union, so after the three checks only `number` is left and `toFixed` is available without a cast. Using truthiness (`if (!input)`) would print `nothing` for `0` and `\"\"`, which is the classic narrowing bug.",
        },
        {
          id: "payment-union",
          title: "Design a discriminated union",
          task: "Define `Payment` as a discriminated union on `kind`: `\"card\"` carries `last4: string`, `\"upi\"` carries `vpa: string`, `\"cash\"` carries nothing. The `describe` function and the checks must compile unchanged, including the exhaustive `never` check.",
          check: "types",
          starterErrors: ["TS2339","TS2322","TS2353","TS2578"],
          starter: `type Payment = { kind: string }; // TODO

// ---- checks: do not edit ----
function describe(payment: Payment): string {
  switch (payment.kind) {
    case "card":
      return "card ending " + payment.last4;
    case "upi":
      return "upi " + payment.vpa;
    case "cash":
      return "cash";
    default: {
      const unreachable: never = payment;
      return unreachable;
    }
  }
}

const ok: Payment[] = [{ kind: "card", last4: "4242" }, { kind: "upi", vpa: "asha@bank" }, { kind: "cash" }];
// @ts-expect-error unknown kind
const unknownKind: Payment = { kind: "cheque" };
// @ts-expect-error a card needs last4
const noLast4: Payment = { kind: "card" };
// @ts-expect-error cash has no vpa
const cashWithVpa: Payment = { kind: "cash", vpa: "x@y" };`,
          hints: [
            "Each member is an object type whose `kind` is a **string literal**, not `string`.",
            "`{ kind: \"card\"; last4: string } | { kind: \"upi\"; vpa: string } | { kind: \"cash\" }`.",
          ],
          solution: `type Payment =
  | { kind: "card"; last4: string }
  | { kind: "upi"; vpa: string }
  | { kind: "cash" };

// ---- checks: do not edit ----
function describe(payment: Payment): string {
  switch (payment.kind) {
    case "card":
      return "card ending " + payment.last4;
    case "upi":
      return "upi " + payment.vpa;
    case "cash":
      return "cash";
    default: {
      const unreachable: never = payment;
      return unreachable;
    }
  }
}

const ok: Payment[] = [{ kind: "card", last4: "4242" }, { kind: "upi", vpa: "asha@bank" }, { kind: "cash" }];
// @ts-expect-error unknown kind
const unknownKind: Payment = { kind: "cheque" };
// @ts-expect-error a card needs last4
const noLast4: Payment = { kind: "card" };
// @ts-expect-error cash has no vpa
const cashWithVpa: Payment = { kind: "cash", vpa: "x@y" };`,
          explain: "With `kind: string` the compiler cannot tell the members apart, so `payment.last4` does not exist and nothing narrows to `never`. Literal `kind` types make every case a distinct member: inside `case \"card\"` the type is exactly the card shape, and in `default` nothing remains, so the `never` assignment compiles. Add a fourth payment kind to the union and the `default` line fails until `describe` handles it.",
        },
        {
          id: "request-state",
          title: "Render a request state",
          task: "Export `FetchState` as a discriminated union on `status`: `loading`; `success` with `items: string[]`; `error` with `message: string`. Implement `render` (`Loading...`, `No items` for an empty list, `2 items: a, b`, `Error: <message>`) and `compact`, which removes only `null` and `undefined` from a list (empty strings stay) and returns `string[]`.",
          check: "test",
          starterErrors: ["TS2353","TS2578","TS2322"],
          starter: `export type FetchState = { status: string }; // TODO: discriminated union

export function render(state: FetchState): string {
  return ""; // TODO
}

export function compact(items: (string | null | undefined)[]): string[] {
  return items.filter(Boolean);
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { render, compact } from "./main.ts";

test("render covers every status", () => {
  assert.equal(render({ status: "loading" }), "Loading...");
  assert.equal(render({ status: "success", items: ["a", "b"] }), "2 items: a, b");
  assert.equal(render({ status: "success", items: [] }), "No items");
  assert.equal(render({ status: "error", message: "timeout" }), "Error: timeout");
});

test("compact removes only null and undefined", () => {
  const cleaned: string[] = compact(["a", null, "", "b", undefined]);
  assert.deepEqual(cleaned, ["a", "", "b"]);
});

test("invalid states are compile errors", () => {
  // @ts-expect-error an error state needs a message
  render({ status: "error" });
  // @ts-expect-error "idle" is not a status
  render({ status: "idle" });
});`,
          hints: [
            "Three object types joined by `|`, each with `status` as a string literal.",
            "`switch (state.status)` gives each case its own members; return a string from every branch.",
            "`filter(Boolean)` is untyped and also drops `\"\"`. Use `items.filter((item) => item !== null && item !== undefined)`; TypeScript 5.5+ infers the predicate.",
          ],
          solution: `export type FetchState =
  | { status: "loading" }
  | { status: "success"; items: string[] }
  | { status: "error"; message: string };

export function render(state: FetchState): string {
  switch (state.status) {
    case "loading":
      return "Loading...";
    case "success":
      return state.items.length === 0 ? "No items" : state.items.length + " items: " + state.items.join(", ");
    case "error":
      return "Error: " + state.message;
  }
}

export function compact(items: (string | null | undefined)[]): string[] {
  return items.filter((item) => item !== null && item !== undefined);
}`,
          explain: "The union turns \"success without items\" and \"error without a message\" into compile errors, so the UI can never read data that is not there. `render` has no `default` and no return after the `switch`, and still compiles under strict: the compiler sees all three cases are handled, so the end is unreachable. `filter(Boolean)` loses the type *and* changes behaviour (it drops empty strings); the explicit null check keeps both right.",
        },
      ],
      interview: [
        { q: "What is a discriminated union and why use one?", a: "A union whose members share a property with a distinct literal type (the tag, such as `kind`). Checking the tag narrows the object to exactly one member, so each branch sees only the fields that exist for it. It makes illegal states unrepresentable (a `success` without data) and, with a `never` check, makes a `switch` exhaustive so adding a variant is a compile error everywhere it matters." },
        { q: "Why can `.filter(Boolean)` leave `null` in the type?", a: "`filter` only narrows when the callback is a type predicate (`x is T`), and `Boolean` is not one. TypeScript 5.5 infers predicates from simple callbacks like `x => x !== null`, but not from `Boolean`. It also differs at runtime: `Boolean` drops `0` and `\"\"` as well as `null`." },
        { q: "What does the compiler narrow on, and what can defeat it?", a: "`typeof`, truthiness, equality, `in`, `instanceof`, `Array.isArray`, assignments and discriminant properties. Narrowing is lost across function boundaries for mutable variables (inside a callback a `let` is back to its declared type) and when you reassign the variable or mutate the property you tested." },
      ],
    },
    {
      id: "any-unknown-never",
      title: "any, unknown & never",
      summary: "The top and bottom types: why `any` is a trap, how `unknown` forces safe checks, and what `never` is for.",
      minutes: 30,
      theory: [
        { type: "p", text: "Every type is a set of values. TypeScript has one type that contains **all** values (the *top* type), one that contains **none** (the *bottom* type), and one escape hatch that is neither. Knowing which is which is the difference between \"I use TypeScript\" and \"I understand it\"." },
        { type: "h", text: "any: the escape hatch" },
        { type: "p", text: "`any` switches the checker off for a value: you can call it, index it, assign it to anything, and nothing is verified. Worse, it **spreads**: a property read from an `any` is `any`, the result of calling an `any` is `any`, and assigning it to a typed variable makes that variable's *value* untrustworthy while its *type* still looks safe." },
        { type: "code", label: "how any spreads", code: "const payload = JSON.parse('{\"age\":\"41\"}');   // any: JSON.parse returns any!\nconst age: number = payload.age;              // compiles, but the value is the string \"41\"\nconsole.log(age + 1);                         // \"411\"  (a bug the compiler could not see)\n\nfunction legacy(x) {}          // implicit any: error under noImplicitAny (part of strict)\nconst anything: any = 5;\nanything.toFixed().nope.nothing();   // no compile error, throws at runtime" },
        { type: "h", text: "unknown: the safe top type" },
        { type: "p", text: "`unknown` also accepts every value, but it lets you do **nothing** with it until you narrow it. It is what `any` should have been: use it for data you do not control (parsed JSON, `catch` variables, message payloads, function arguments that really can be anything)." },
        { type: "code", label: "unknown must be narrowed", code: "function readAge(input: unknown): number {\n  if (\n    typeof input === \"object\" && input !== null &&\n    \"age\" in input && typeof input.age === \"number\"\n  ) {\n    return input.age;                 // input is { age: number } here\n  }\n  throw new Error(\"invalid payload\");\n}\n\ntry { readAge(JSON.parse(\"{}\")); } catch (e) {   // e is unknown under strict\n  console.log(e instanceof Error ? e.message : String(e));\n}" },
        { type: "tip", text: "Annotate parse results instead of trusting them: `const data: unknown = JSON.parse(text)`. Validate it with narrowing, a custom type guard (next level) or a schema library such as Zod, and only then use it as a real type. A cast like `JSON.parse(text) as User` is a *promise*, not a check." },
        { type: "h", text: "never: the empty type" },
        { type: "p", text: "`never` is the type with no values. It appears when narrowing has eliminated every possibility, and it is the return type of a function that **never returns** (it always throws or loops forever). Because nothing can be assigned to `never`, it powers exhaustiveness checks." },
        { type: "code", label: "never", code: "function fail(message: string): never {\n  throw new Error(message);\n}\n\nfunction assertNever(value: never): never {\n  throw new Error(\"Unhandled case: \" + JSON.stringify(value));\n}\n\ntype Light = \"red\" | \"green\";\nfunction next(light: Light): string {\n  switch (light) {\n    case \"red\": return \"go\";\n    case \"green\": return \"stop\";\n    default: return assertNever(light);   // light is never here; adding \"amber\" breaks this line\n  }\n}" },
        { type: "h", text: "void, undefined and the object types" },
        { type: "list", items: [
          "`void` is the return type of a function whose result you ignore. A callback typed `() => void` may legally return a value (`[1, 2].forEach((n) => n * 2)` is fine), because the caller discards it. A function **declared** to return `void` cannot return a value itself.",
          "`undefined` is a real value. A function typed `(): undefined` must `return undefined` explicitly.",
          "`object` means any non-primitive (object, array, function). `Object` and `{}` both mean \"any non-null value\" (so `5` and `\"x\"` fit): avoid them. For \"a bag of string keys\" write `Record<string, unknown>`.",
          "`Function` is the unsafe type of all functions; prefer a signature like `(...args: unknown[]) => unknown`.",
        ] },
        { type: "warn", text: "Reaching for `any` to \"just make the error go away\" is how type safety leaks out of a codebase. Prefer `unknown` and narrow; if you really must opt out for one line, use a specific `// @ts-expect-error` with a reason, which at least fails loudly when the problem is fixed." },
      ],
      example: {
        title: "Parsing JSON with unknown, and never for failure",
        code: `function fail(message: string): never {
  throw new Error(message);
}

function readAge(text: string): number {
  const data: unknown = JSON.parse(text);
  if (typeof data === "object" && data !== null && "age" in data && typeof data.age === "number") {
    return data.age;
  }
  return fail("no numeric age");
}

function describeError(e: unknown): string {
  return e instanceof Error ? e.message : "unknown error: " + String(e);
}

console.log(readAge('{"age": 41}') + 1);
for (const text of ['{"age": "41"}', "not json"]) {
  try {
    readAge(text);
  } catch (e) {
    console.log(describeError(e).slice(0, 30));
  }
}

const loose: any = JSON.parse('{"age": "41"}');
const age: number = loose.age;
console.log(age + 1);`,
        output: `42
no numeric age
Unexpected token 'o', "not jso
411`,
        notes: [
          "`readAge` returns `number` on its only successful path, and `return fail(...)` type-checks because `never` is assignable to everything. A string age is rejected by the `typeof` check, so the bad value never escapes.",
          "The last three lines are the trap: `loose` is `any`, so `age` is *typed* `number` but holds the string `\"41\"`, and `age + 1` is `411`. The compiler could not warn, because `any` switches checking off.",
        ],
      },
      challenges: [
        {
          id: "narrow-unknown",
          title: "Make unknown safe to use",
          task: "Each function receives `unknown` and uses it as if it had a type. Fix the bodies by narrowing (keep the signatures): `shout` upper-cases a string and returns `\"\"` for anything else; `total` sums the numeric items of an array and returns `0` if the input is not an array; `messageOf` returns `e.message` for an `Error` and `String(e)` for anything else.",
          check: "types",
          starterErrors: ["TS18046"],
          starter: `function shout(input: unknown): string {
  return input.toUpperCase();
}

function total(input: unknown): number {
  let sum = 0;
  for (const item of input) {
    sum += item;
  }
  return sum;
}

function messageOf(e: unknown): string {
  return e.message;
}`,
          hints: [
            "`if (typeof input === \"string\") return input.toUpperCase();` then `return \"\"`.",
            "`Array.isArray(input)` narrows `unknown` to `any[]`; check `typeof item === \"number\"` for each element before adding.",
            "`e instanceof Error ? e.message : String(e)`.",
          ],
          solution: `function shout(input: unknown): string {
  if (typeof input === "string") return input.toUpperCase();
  return "";
}

function total(input: unknown): number {
  if (!Array.isArray(input)) return 0;
  let sum = 0;
  for (const item of input) {
    if (typeof item === "number") sum += item;
  }
  return sum;
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}`,
          explain: "`unknown` rejects every operation (`TS18046`: the value \"is of type 'unknown'\") until a check proves what it is. That is the whole point: the check *is* the validation. `Array.isArray` gives you `any[]`, so the per-element `typeof` check matters; without it an array of strings would be added as text.",
        },
        {
          id: "safe-parse-user",
          title: "Parse JSON without trusting it",
          task: "`parseUser` returns whatever `JSON.parse` gives (an `any`), so bad data slips through and invalid JSON throws. Rewrite it: parse into `unknown`, return the user only when `name` is a string and `age` is a number, and return `null` for invalid JSON or the wrong shape. Then run it.",
          starter: `type User = { name: string; age: number };

function parseUser(text: string): User | null {
  return JSON.parse(text);
}

const inputs = ['{"name":"Asha","age":31}', '{"name":"Ravi"}', '{"name":"Meera","age":"29"}', "oops", "null"];
for (const text of inputs) {
  console.log(JSON.stringify(parseUser(text)));
}`,
          expected: `{"name":"Asha","age":31}
null
null
null
null`,
          hints: [
            "Wrap `JSON.parse` in `try { ... } catch { return null; }`, and store the result in a variable typed `unknown`.",
            "Check `typeof data === \"object\" && data !== null`, then `\"name\" in data && typeof data.name === \"string\"`, and the same for `age`.",
          ],
          solution: `type User = { name: string; age: number };

function parseUser(text: string): User | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  if (!("name" in data) || typeof data.name !== "string") return null;
  if (!("age" in data) || typeof data.age !== "number") return null;
  return { name: data.name, age: data.age };
}

const inputs = ['{"name":"Asha","age":31}', '{"name":"Ravi"}', '{"name":"Meera","age":"29"}', "oops", "null"];
for (const text of inputs) {
  console.log(JSON.stringify(parseUser(text)));
}`,
          explain: "The starter compiles, which is exactly the problem: `any` is assignable to `User`, so the compiler vouches for data nobody checked. Declaring the parse result `unknown` forces the validation, and returning a freshly built `{ name, age }` guarantees the result has only the fields you verified. Each early `return null` removes a failure mode, so the happy path reads straight down.",
        },
        {
          id: "never-helpers",
          title: "Write fail and assertNever",
          task: "Fix the two helpers above the marker: `fail` must be typed to **never return** (so the compiler treats the code after it as unreachable and narrows `raw` to a string), and `assertNever` must accept only a value of type `never` (so passing a leftover union member is an error). The checks below the marker must compile unchanged.",
          check: "types",
          starterErrors: ["TS2344","TS2345","TS2578"],
          starter: `function fail(message: string): void {
  throw new Error(message);
}

function assertNever(value: unknown): never {
  throw new Error("Unhandled case: " + JSON.stringify(value));
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type FailReturnsNever = Expect<Equal<ReturnType<typeof fail>, never>>;

type Light = "red" | "green";
function next(light: Light): string {
  switch (light) {
    case "red":
      return "go";
    case "green":
      return "stop";
    default:
      return assertNever(light);
  }
}

function port(raw: string | undefined): number {
  if (raw === undefined) fail("PORT is required");
  return parseInt(raw, 10);
}

// @ts-expect-error only never is accepted
assertNever("red");

const callback: () => void = () => 42; // a void callback may return a value
function returnsValue(): void {
  // @ts-expect-error a function declared to return void cannot return one
  return 42;
}`,
          hints: [
            "The return type of a function that only throws is `never`: `function fail(message: string): never`.",
            "The parameter of `assertNever` must be `value: never`.",
          ],
          solution: `function fail(message: string): never {
  throw new Error(message);
}

function assertNever(value: never): never {
  throw new Error("Unhandled case: " + JSON.stringify(value));
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type FailReturnsNever = Expect<Equal<ReturnType<typeof fail>, never>>;

type Light = "red" | "green";
function next(light: Light): string {
  switch (light) {
    case "red":
      return "go";
    case "green":
      return "stop";
    default:
      return assertNever(light);
  }
}

function port(raw: string | undefined): number {
  if (raw === undefined) fail("PORT is required");
  return parseInt(raw, 10);
}

// @ts-expect-error only never is accepted
assertNever("red");

const callback: () => void = () => 42; // a void callback may return a value
function returnsValue(): void {
  // @ts-expect-error a function declared to return void cannot return one
  return 42;
}`,
          explain: "A call to a function declared as returning `never` (with an explicit annotation) ends the control-flow path, so after `fail(...)` the compiler knows `raw` cannot be `undefined`. If `fail` is typed `void` the path continues and `parseInt(raw)` is rejected. `assertNever(value: never)` is the exhaustiveness trick: a leftover union member is not assignable to `never`, so adding `\"amber\"` to `Light` fails exactly at the `switch` that forgot it.",
        },
        {
          id: "parse-config",
          title: "A validated config loader",
          task: "Export `parseJson(text): unknown` and `parseConfig(text): Config`. `parseConfig` must accept an object with a string `host`, a number `port` and an optional boolean `debug`, and throw an `Error` whose message is `invalid config: not an object`, `invalid config: host`, `invalid config: port` or `invalid config: debug` otherwise. The tests also prove that using the `parseJson` result without narrowing is a compile error.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export interface Config {
  host: string;
  port: number;
  debug?: boolean;
}

export function parseJson(text: string) {
  return JSON.parse(text);
}

export function parseConfig(text: string): Config {
  return parseJson(text);
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { parseJson, parseConfig } from "./main.ts";

test("accepts a valid config", () => {
  assert.deepEqual(parseConfig('{"host":"db","port":5432}'), { host: "db", port: 5432 });
  assert.deepEqual(parseConfig('{"host":"db","port":5432,"debug":true}'), { host: "db", port: 5432, debug: true });
});

test("rejects bad shapes with a specific message", () => {
  assert.throws(() => parseConfig("[1,2]"), /invalid config: not an object/);
  assert.throws(() => parseConfig("null"), /invalid config: not an object/);
  assert.throws(() => parseConfig('{"port":1}'), /invalid config: host/);
  assert.throws(() => parseConfig('{"host":"db","port":"1"}'), /invalid config: port/);
  assert.throws(() => parseConfig('{"host":"db","port":1,"debug":"yes"}'), /invalid config: debug/);
});

test("invalid JSON still throws", () => {
  assert.throws(() => parseConfig("{oops"), SyntaxError);
});

test("parseJson returns unknown, not any", () => {
  const raw = parseJson("{}");
  // @ts-expect-error unknown cannot be used before narrowing
  raw.port;
  assert.deepEqual(raw, {});
});`,
          hints: [
            "Give `parseJson` an explicit `: unknown` return type, so callers must narrow.",
            "Arrays are objects too, so `[1,2]` passes `typeof data === \"object\"`. Reject it explicitly with `Array.isArray(data)` to get the \"not an object\" message.",
            "Narrow with `\"host\" in data && typeof data.host === \"string\"`, and read `debug` with `\"debug\" in data ? data.debug : undefined`.",
          ],
          solution: `export interface Config {
  host: string;
  port: number;
  debug?: boolean;
}

export function parseJson(text: string): unknown {
  return JSON.parse(text);
}

export function parseConfig(text: string): Config {
  const data = parseJson(text);
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("invalid config: not an object");
  }
  if (!("host" in data) || typeof data.host !== "string") throw new Error("invalid config: host");
  if (!("port" in data) || typeof data.port !== "number") throw new Error("invalid config: port");
  const debug = "debug" in data ? data.debug : undefined;
  if (debug !== undefined && typeof debug !== "boolean") throw new Error("invalid config: debug");
  return debug === undefined ? { host: data.host, port: data.port } : { host: data.host, port: data.port, debug };
}`,
          explain: "`unknown` pushes validation to the boundary where untrusted data enters, and everything after that point works with a real `Config`. Each failed check throws immediately (a *guard clause*), so after the last check TypeScript has narrowed `data` to an object with `host: string` and `port: number`. The `debug` field is optional, so the result only contains it when present, which keeps `deepEqual` comparisons honest. Hand-written checks like these are what a schema library generates for you.",
        },
      ],
      interview: [
        { q: "What is the difference between `any` and `unknown`?", a: "Both accept every value. `any` also lets you do anything with it, with no checks, and it infects whatever it touches. `unknown` is the type-safe version: you must narrow it (typeof, instanceof, `in`, a type guard) before using it. Use `unknown` for anything untrusted such as parsed JSON, `catch` variables and external input." },
        { q: "What is `never` used for?", a: "It is the empty type. It is the return type of functions that never return (throw, infinite loop), the result when narrowing eliminates every case, and the tool for exhaustiveness checks: assigning the leftover value to a `never` variable or passing it to `assertNever(x: never)` fails to compile if a union member is unhandled." },
        { q: "Why is `JSON.parse` dangerous in TypeScript, and what do you do about it?", a: "It returns `any`, so its result is assignable to any type without a check; the annotation becomes a claim, not a guarantee. Treat the result as `unknown` and validate it with narrowing, a custom type guard or a schema validator (Zod, Valibot, io-ts) at the boundary, then use the validated type." },
        { q: "What is the difference between `void` and `undefined`?", a: "`undefined` is a value type; a function typed to return it must return `undefined`. `void` means the return value is not meant to be used: a callback typed `() => void` may return anything, which is why `arr.forEach(x => results.push(x))` compiles even though `push` returns a number." },
      ],
    },
    {
      id: "assertions-satisfies",
      title: "Assertions, as const & satisfies",
      summary: "Tell the compiler what you know (`as`, `!`, `as const`), validate without widening (`satisfies`), and know when not to.",
      minutes: 30,
      theory: [
        { type: "p", text: "Sometimes you know more than the compiler. TypeScript gives you tools to say so, and each one is a small lie detector turned off: use them deliberately, keep them narrow, and prefer a real check whenever one exists." },
        { type: "h", text: "Type assertions: as" },
        { type: "p", text: "`value as T` tells the compiler to treat `value` as `T`. It produces **no runtime code and performs no check**. TypeScript only allows it when the two types sufficiently overlap (a downcast from `Animal` to `Dog`, or from `unknown` to anything). When they do not overlap, the compiler stops you." },
        { type: "code", label: "assertions", code: "interface Animal { name: string }\ninterface Dog extends Animal { bark(): string }\n\ndeclare const pet: Animal;\nconst dog = pet as Dog;            // downcast: allowed, and now yours to guarantee\nconst n = \"5\" as number;           // error TS2352: string and number do not overlap\nconst m = \"5\" as unknown as number; // compiles, and is a lie: m is still the string \"5\"\n\nconst el = document.getElementById(\"email\") as HTMLInputElement;   // legitimate: only you know the markup\nconst user = {} as User;           // compiles; user.name is undefined at runtime" },
        { type: "warn", text: "`as unknown as T` (a *double assertion*) means \"I override the compiler completely\". It is almost always a smell: it hides a mismatch you should fix with a conversion (`Number(x)`), a narrowing check, or a better type. Legitimate uses are rare: test doubles, and bridging a library with wrong types." },
        { type: "h", text: "Non-null and definite assignment" },
        { type: "list", items: [
          "`x!` (non-null assertion) removes `null` and `undefined` from the type: `map.get(key)!`. Use it only when an earlier line proves the key exists; otherwise a missing value crashes later, far from the cause. Prefer `?.`, `??` or an explicit check.",
          "`let x!: T;` or `field!: T;` (definite assignment assertion) says \"this is assigned before use, trust me\", for values set in an `init()` or by a framework (dependency injection, ORM entities). Initialising the value is better when you can.",
        ] },
        { type: "h", text: "as const: freeze the literal types" },
        { type: "p", text: "Without help, TypeScript **widens** literals: `{ mode: \"dark\" }` becomes `{ mode: string }`. Appending `as const` keeps the literal types, turns arrays into readonly tuples and makes every property readonly, recursively. It is a const-context, not an assertion that can lie." },
        { type: "code", label: "as const and typeof", code: "const a = { mode: \"dark\", sizes: [1, 2] };              // { mode: string; sizes: number[] }\nconst b = { mode: \"dark\", sizes: [1, 2] } as const;    // { readonly mode: \"dark\"; readonly sizes: readonly [1, 2] }\n\ntype Mode = typeof b.mode;                  // \"dark\"   (typeof in a *type* position reads a value's type)\ntype Config = typeof b;\nfunction load() { return { ok: true, items: [] as string[] }; }\ntype Loaded = ReturnType<typeof load>;      // derive a type from a function" },
        { type: "h", text: "satisfies: check without widening" },
        { type: "p", text: "A type **annotation** (`const x: T = ...`) checks the value but then *forgets* the precise type: you only see `T`. `satisfies T` (TypeScript 4.9+) checks the value against `T` **and keeps** the precise inferred type. Reach for it for configuration objects, route tables and lookup maps that should be validated but stay specific." },
        { type: "code", label: "satisfies vs annotation", code: "type Palette = Record<\"primary\" | \"accent\", string | number[]>;\n\nconst a: Palette = { primary: [0, 0, 255], accent: \"#f80\" };\na.accent.toUpperCase();         // error: string | number[] has no toUpperCase\n\nconst b = { primary: [0, 0, 255], accent: \"#f80\" } satisfies Palette;\nb.accent.toUpperCase();         // fine: accent is a string here\nb.primary.map((c) => c / 255);  // fine: primary is a number[]\n// { primary: [0, 0, 255] } satisfies Palette   // still an error: accent is missing" },
        { type: "tip", text: "The decision order for \"the compiler disagrees with me\": (1) fix the type, (2) narrow with a check, (3) use `satisfies` or `as const`, (4) only then assert with `as` or `!`, and keep the assertion next to the evidence that justifies it. Assertions are the only one of the four that can make your program wrong without the compiler noticing." },
      ],
      example: {
        title: "satisfies and as const on a routing table",
        code: `type Palette = Record<"primary" | "accent", string | number[]>;

const annotated: Palette = { primary: [0, 0, 255], accent: "#f80" };
// @ts-expect-error an annotation widened accent to string | number[]
console.log(annotated.accent.toUpperCase());

const palette = { primary: [0, 0, 255], accent: "#f80" } satisfies Palette;
console.log(palette.accent.toUpperCase(), palette.primary.map((c) => c / 255).join(","));

const ROUTES = { home: "/", user: "/users/:id", post: "/posts/:id" } as const satisfies Record<string, string>;
type RouteName = keyof typeof ROUTES;

function pathFor(name: RouteName, id?: number): string {
  return ROUTES[name].replace(":id", String(id));
}

const home: "/" = ROUTES.home;
console.log(home, pathFor("user", 42), pathFor("post", 7));`,
        output: `#F80
#F80 0,0,1
/ /users/42 /posts/7`,
        notes: [
          "The first `toUpperCase` is rejected at compile time but still runs (the value *is* a string), so it prints `#F80` first. The annotation is what widened the type, not the value.",
          "`as const satisfies Record<string, string>` does both jobs: the table is validated as strings **and** keeps the literal types, so `ROUTES.home` is `\"/\"` and `RouteName` is `\"home\" | \"user\" | \"post\"`.",
        ],
      },
      challenges: [
        {
          id: "use-satisfies",
          title: "Validate without losing precision",
          task: "`theme` is annotated, so its properties lost their precise types. Switch to `satisfies Theme` so the checks compile: `theme.color` stays a string and `theme.size` a number. The last two lines already prove that `satisfies` still rejects a missing and an unknown key.",
          check: "types",
          starterErrors: ["TS2339","TS2362"],
          starter: `type Theme = Record<"color" | "size", string | number>;

const theme: Theme = { color: "teal", size: 12 }; // TODO

const upper: string = theme.color.toUpperCase();
const doubled: number = theme.size * 2;

// @ts-expect-error size is missing
const missing = { color: "red" } satisfies Theme;
// @ts-expect-error weight is not part of Theme
const extra = { color: "red", size: 1, weight: 2 } satisfies Theme;`,
          hints: [
            "Replace `const theme: Theme = {...}` with `const theme = {...} satisfies Theme;`.",
          ],
          solution: `type Theme = Record<"color" | "size", string | number>;

const theme = { color: "teal", size: 12 } satisfies Theme;

const upper: string = theme.color.toUpperCase();
const doubled: number = theme.size * 2;

// @ts-expect-error size is missing
const missing = { color: "red" } satisfies Theme;
// @ts-expect-error weight is not part of Theme
const extra = { color: "red", size: 1, weight: 2 } satisfies Theme;`,
          explain: "With the annotation the compiler remembers only `Theme`, so `theme.color` is `string | number` (`TS2339`: `toUpperCase` is missing on `number`). `satisfies` validates the same shape but keeps the inferred `{ color: string; size: number }`. It still runs the excess and missing property checks, which is why it beats a cast: a cast (`as Theme`) would have accepted both bad objects.",
        },
        {
          id: "workflow-steps",
          title: "One list, one type with as const",
          task: "`STEPS` is a plain `string[]`, so `Step` is just `string` and the `@ts-expect-error` below it is unused. Freeze the list with `as const` so `Step` is the union `\"draft\" | \"review\" | \"published\"`, then run it.",
          starterErrors: ["TS2578"],
          starter: `const STEPS = ["draft", "review", "published"];
type Step = (typeof STEPS)[number];

function nextStep(step: Step): Step | null {
  return STEPS[STEPS.indexOf(step) + 1] ?? null;
}

// @ts-expect-error "archived" is not a step
const bad: Step = "archived";

let current: Step | null = "draft";
while (current !== null) {
  console.log(current);
  current = nextStep(current);
}
console.log(current);`,
          expected: `draft
review
published
null`,
          hints: [
            "Add `as const` right after the array literal.",
            "`typeof STEPS` becomes `readonly [\"draft\", \"review\", \"published\"]`, and `[number]` indexes it to the union of its elements.",
          ],
          solution: `const STEPS = ["draft", "review", "published"] as const;
type Step = (typeof STEPS)[number];

function nextStep(step: Step): Step | null {
  return STEPS[STEPS.indexOf(step) + 1] ?? null;
}

// @ts-expect-error "archived" is not a step
const bad: Step = "archived";

let current: Step | null = "draft";
while (current !== null) {
  console.log(current);
  current = nextStep(current);
}
console.log(current);`,
          explain: "`as const` stops the widening of `\"draft\"` to `string`, and makes the tuple readonly. `(typeof STEPS)[number]` then derives the union from the one list, so the data and its type cannot disagree. The `@ts-expect-error` line is the proof: it fails (`TS2578`) when `Step` is too loose. The rejected assignment is harmless at runtime because types are erased.",
        },
        {
          id: "assertion-triage",
          title: "Pick the right tool for each error",
          task: "Four lines fail for four different reasons. Fix each with the tool that fits (see the comments), without `as unknown as` and without deleting a line: (1) a downcast with `as`, (2) a real conversion, not an assertion, (3) the non-null assertion, because the line above proves the key exists, (4) a definite assignment assertion.",
          check: "types",
          starterErrors: ["TS2741","TS2352","TS2322","TS2454"],
          starter: `interface Animal { name: string }
interface Dog extends Animal { bark(): string }
declare const pet: Animal;

// (1) you know this pet is a Dog
const dog: Dog = pet;

// (2) "8080" is a string; port must be a number
const port: number = "8080" as number;

// (3) has() proved the key exists
const prices = new Map<string, number>([["tea", 10]]);
if (prices.has("tea")) {
  const price: number = prices.get("tea");
}

// (4) init() runs before cache is used
let cache: Map<string, number>;
function init() {
  cache = new Map();
}
init();
cache.set("a", 1);`,
          hints: [
            "(1) `pet as Dog`. (2) `Number(\"8080\")`: a conversion changes the value; an assertion only changes what the compiler believes.",
            "(3) `prices.get(\"tea\")!` removes `undefined` from the type.",
            "(4) `let cache!: Map<string, number>;` declares that it will be assigned before use.",
          ],
          solution: `interface Animal { name: string }
interface Dog extends Animal { bark(): string }
declare const pet: Animal;

// (1) you know this pet is a Dog
const dog: Dog = pet as Dog;

// (2) "8080" is a string; port must be a number
const port: number = Number("8080");

// (3) has() proved the key exists
const prices = new Map<string, number>([["tea", 10]]);
if (prices.has("tea")) {
  const price: number = prices.get("tea")!;
}

// (4) init() runs before cache is used
let cache!: Map<string, number>;
function init() {
  cache = new Map();
}
init();
cache.set("a", 1);`,
          explain: "The four errors are `TS2741` (a downcast needs `as`), `TS2352` (string and number do not overlap, so the cast is rejected: convert instead), `TS2322` (`Map.get` returns `T | undefined`) and `TS2454` (used before assigned). Each fix tells the compiler something *you* must keep true; only the conversion is checked at runtime. If `init()` were skipped, `cache.set` would crash with no help from the types.",
        },
        {
          id: "plan-limits",
          title: "A validated table with a legitimate cast",
          task: "Export `LIMITS` (free 3, pro 10, team 50) so it is validated as `Record<string, number>` yet keeps its literal values, derive `PlanName` from its keys, and implement `limitFor(plan)` and `parsePlan(input)` (the plan name or `undefined`). `Object.keys` returns `string[]`: that is the one place a justified assertion belongs.",
          check: "test",
          starterErrors: ["TS2322","TS2578"],
          starter: `export const LIMITS: Record<string, number> = { free: 3, pro: 10, team: 50 };
export type PlanName = string; // TODO: derive from LIMITS

export function limitFor(plan: PlanName): number {
  return 0; // TODO
}

export function parsePlan(input: string): PlanName | undefined {
  return undefined; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITS, limitFor, parsePlan } from "./main.ts";

test("limits per plan", () => {
  assert.equal(limitFor("free"), 3);
  assert.equal(limitFor("pro"), 10);
  assert.equal(limitFor("team"), 50);
});

test("parsePlan", () => {
  assert.equal(parsePlan("pro"), "pro");
  assert.equal(parsePlan("enterprise"), undefined);
  assert.equal(parsePlan(""), undefined);
});

test("the table keeps literal types and rejects unknown plans", () => {
  const three: 3 = LIMITS.free;
  assert.equal(three, 3);
  // @ts-expect-error "enterprise" is not a plan
  limitFor("enterprise");
});`,
          hints: [
            "`{ ... } as const satisfies Record<string, number>`: validate and keep the literals.",
            "`type PlanName = keyof typeof LIMITS;`",
            "`const names = Object.keys(LIMITS) as PlanName[];` is safe because you wrote the object; then `names.find((name) => name === input)`.",
          ],
          solution: `export const LIMITS = { free: 3, pro: 10, team: 50 } as const satisfies Record<string, number>;
export type PlanName = keyof typeof LIMITS;

export function limitFor(plan: PlanName): number {
  return LIMITS[plan];
}

export function parsePlan(input: string): PlanName | undefined {
  const names = Object.keys(LIMITS) as PlanName[];
  return names.find((name) => name === input);
}`,
          explain: "`as const satisfies` is the modern recipe for a config table: `satisfies` checks every value is a number, `as const` keeps `3`, `10`, `50` and the key names, so `keyof typeof LIMITS` is exactly the three plans. The single assertion on `Object.keys` is justified: the table is a literal object defined a few lines above, so its keys *are* the plan names. The `find` then compares against the untrusted input, so no `string` is ever claimed to be a `PlanName` without proof.",
        },
      ],
      interview: [
        { q: "What does `as` do, and when is it acceptable?", a: "It changes the compiler's view of a value's type, with no runtime effect and no check. It is acceptable when you hold information the compiler cannot see and the claim is justified nearby: downcasting after validation, a DOM lookup of an element you know exists, `Object.keys` on an object literal you control, a test double. It is a smell when it replaces a check, and `as unknown as T` almost always means a type is wrong." },
        { q: "What is the difference between a type annotation and `satisfies`?", a: "Both validate the value against a type. An annotation then *replaces* the inferred type with the annotated one, so precise information (a literal, a specific property type) is lost. `satisfies` keeps the narrower inferred type while still checking the shape, including excess and missing properties. Use it for config objects and lookup tables." },
        { q: "What does `as const` do?", a: "It makes the expression a const-context: literals keep their literal types instead of widening, arrays become readonly tuples, and object properties become readonly, recursively. It is how you derive a union from a runtime array or object (`(typeof ARR)[number]`) so values and types share one source of truth." },
        { q: "When is the non-null assertion `!` a problem?", a: "When nothing proves the value exists: you replace a compile-time error with a possible runtime `Cannot read properties of undefined`, far from the cause. Fine after an explicit check or invariant (`has()` before `get()`); otherwise prefer narrowing, `?.` with `??`, or throwing a clear error." },
      ],
    },
  ],
};

export default level;
