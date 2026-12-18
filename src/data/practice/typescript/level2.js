// TypeScript · Level 2 — Core. Schema: see src/data/practice/index.js.
// Code is type-checked with `tsc --noEmit` (strict) and run with `node main.ts` (types are stripped).
const level = {
  id: "ts-core",
  title: "Core",
  summary: "Functions and overloads, narrowing, generics and constraints, classes, and modules and declarations.",
  lessons: [
    {
      id: "functions-overloads",
      title: "Functions, signatures & overloads",
      summary: "Typing parameters and returns, function types and call signatures, `this`, contextual typing, and when overloads earn their keep.",
      minutes: 35,
      theory: [
        { type: "p", text: "A function type is its parameter list plus its return type. Parameters are always annotated; the return type is inferred from the body, but annotating it on exported functions documents the contract and stops an accidental change from leaking out." },
        { type: "code", label: "parameters", code: "function area(width: number, height?: number): number {   // height: number | undefined\n  return width * (height ?? width);\n}\nfunction greet(name: string, greeting = \"Hello\"): string {   // default => optional, type inferred\n  return greeting + \", \" + name;\n}\nfunction sum(first: number, ...rest: number[]): number {      // rest parameter is an array\n  return rest.reduce((a, b) => a + b, first);\n}\n// optional parameters must come after required ones; defaults may come anywhere" },
        { type: "h", text: "Function types, call signatures, contextual typing" },
        { type: "p", text: "A **function type expression** is an arrow-like type: `(a: number, b: number) => number`. When an object is both callable and has properties, use a **call signature** inside an interface. When a function expression is passed where a function type is expected, its parameters are typed **from context**, so you rarely annotate callback parameters." },
        { type: "code", label: "function types", code: "type Compare = (a: number, b: number) => number;\nconst byPrice: Compare = (a, b) => a - b;          // a and b are contextually typed number\n\ninterface Logger {\n  (message: string): void;                         // call signature\n  level: \"info\" | \"warn\";                          // plus a property\n}\n\n[3, 1, 2].sort((a, b) => a - b);                    // a, b inferred from sort's signature\n\ninterface Ctor { new (name: string): { name: string } }   // construct signature" },
        { type: "h", text: "void callbacks and this" },
        { type: "p", text: "A callback typed `() => void` accepts a function that returns something: the caller just ignores the result. That is why `items.forEach((x) => total += x)` compiles. A function **declared** `: void` cannot return a value itself." },
        { type: "p", text: "In a function, `this` depends on how it is called. TypeScript lets you declare it as a fake first parameter named `this`, which is erased at runtime. With `strict` (`noImplicitThis`) a function that uses `this` without declaring it is an error." },
        { type: "code", label: "this parameter", code: "function area(this: { width: number; height: number }): number {\n  return this.width * this.height;\n}\nconst rect = { width: 2, height: 3, area };\nrect.area();      // 6\narea();           // error: the 'this' context of type 'void' is not assignable" },
        { type: "h", text: "Overloads" },
        { type: "p", text: "An **overloaded** function has several call signatures (the ones callers see) and one implementation signature (which they do not). The implementation must accept every overload and return something each overload can assign from. TypeScript tries the overloads top to bottom and takes the first match, so put the most specific first." },
        { type: "code", label: "overloads", code: "function parse(input: string): number;           // overload 1\nfunction parse(input: string[]): number[];       // overload 2\nfunction parse(input: string | string[]): number | number[] {   // implementation (not callable)\n  return Array.isArray(input) ? input.map(Number) : Number(input);\n}\nconst one = parse(\"5\");            // number\nconst many = parse([\"1\", \"2\"]);    // number[]\n// parse(Math.random() > 0.5 ? \"5\" : [\"1\"]);   // error: no overload accepts the union" },
        { type: "warn", text: "Overloads cannot be called with a union of their argument types, as the last line shows. If the return type does not depend on *which* input type you got, use a union parameter. If it depends on the input in a way a type variable can express, use a **generic**. Reach for overloads only when different argument shapes really produce different return types or different required arguments." },
        { type: "tip", text: "The `?` and `= default` forms are not the same as `| undefined`: with `(x?: number)` the caller may omit the argument, while `(x: number | undefined)` forces them to pass `undefined` explicitly." },
      ],
      example: {
        title: "Defaults, rest, callbacks, this and overloads",
        code: `function greet(name: string, greeting = "Hello", ...extras: string[]): string {
  return [greeting + ", " + name, ...extras].join(" ");
}

type Compare = (a: number, b: number) => number;
const descending: Compare = (a, b) => b - a;

function parse(input: string): number;
function parse(input: string[]): number[];
function parse(input: string | string[]): number | number[] {
  return Array.isArray(input) ? input.map(Number) : Number(input);
}

function area(this: { width: number; height: number }): number {
  return this.width * this.height;
}
const rect = { width: 4, height: 5, area };

let total = 0;
[1, 2, 3].forEach((n) => (total += n));

console.log(greet("Asha"), "|", greet("Ravi", "Hi", "welcome", "aboard"));
console.log([3, 10, 7].sort(descending).join(","));
console.log(parse("40") + 2, parse(["1", "2"]).length);
console.log(rect.area(), total);`,
        output: `Hello, Asha | Hi, Ravi welcome aboard
10,7,3
42 2
20 6`,
        notes: [
          "`parse(\"40\") + 2` is arithmetic because the first overload returns `number`. With only the union signature the result would be `number | number[]` and `+ 2` would not compile.",
          "The `forEach` callback returns the new `total` (an assignment expression) but is accepted, because its context is a `void` callback.",
        ],
      },
      challenges: [
        {
          id: "fix-signatures",
          title: "Make the compiler happy",
          task: "Three declarations and calls break their signatures. Fix them without changing the parameter lists: call `join` correctly, give `scale` a safe default for `factor`, and make `handler` return a string.",
          check: "types",
          starterErrors: ["TS2555","TS18048","TS2322"],
          starter: `function join(sep: string, ...parts: string[]): string {
  return parts.join(sep);
}
const line = join();

function scale(value: number, factor?: number): number {
  return value * factor;
}

const handler: (n: number) => string = (n) => n * 2;`,
          hints: [
            "`join` needs at least the separator: `join(\",\", \"a\", \"b\")`.",
            "`factor` may be `undefined`: use a default (`factor = 1` in the signature) or `factor ?? 1`.",
            "`n * 2` is a number; the function type says it must return a `string`.",
          ],
          solution: `function join(sep: string, ...parts: string[]): string {
  return parts.join(sep);
}
const line = join(",", "a", "b");

function scale(value: number, factor = 1): number {
  return value * factor;
}

const handler: (n: number) => string = (n) => String(n * 2);`,
          explain: "`TS2555` is an argument-count error (the rest parameter still requires the fixed ones before it), `TS18048` is a possibly-undefined optional parameter, and `TS2322` is a return type that does not match the declared function type. A default value is usually nicer than `?`: the parameter stays optional for callers but is a plain `number` inside the body.",
        },
        {
          id: "add-overloads",
          title: "Give parse its overloads",
          task: "`parse` accepts a string or an array of strings, but its union return type forces callers to narrow. Add two overload signatures above the implementation (`string` gives `number`, `string[]` gives `number[]`) so both assignments compile. Then run it.",
          starterErrors: ["TS2322"],
          starter: `function parse(input: string | string[]): number | number[] {
  return Array.isArray(input) ? input.map(Number) : Number(input);
}

const one: number = parse("42");
const many: number[] = parse(["1", "2", "3"]);
console.log(one + 1, many.length);`,
          expected: `43 3`,
          hints: [
            "Write signatures without bodies: `function parse(input: string): number;`.",
            "Add `function parse(input: string[]): number[];` and keep the implementation signature as the last declaration.",
          ],
          solution: `function parse(input: string): number;
function parse(input: string[]): number[];
function parse(input: string | string[]): number | number[] {
  return Array.isArray(input) ? input.map(Number) : Number(input);
}

const one: number = parse("42");
const many: number[] = parse(["1", "2", "3"]);
console.log(one + 1, many.length);`,
          explain: "Callers see only the overload signatures, so each call resolves to a precise return type; the implementation signature is hidden and only has to be compatible with all of them. The cost is that a value of type `string | string[]` can no longer be passed in. If you need that, add a third overload for the union, or switch to a generic.",
        },
        {
          id: "call-signatures-this",
          title: "Callable types and this",
          task: "Declare `Predicate` (a function taking a `number` and returning a `boolean`), `Logger` (an interface that is callable with a `string` message, returns nothing, and has a `level` of `\"info\"` or `\"warn\"`), and give `area` a `this` parameter describing a rectangle. The checks below the marker must compile unchanged.",
          check: "types",
          starterErrors: ["TS2683","TS7006","TS2344","TS2349","TS2339","TS2578"],
          starter: `type Predicate = unknown; // TODO

interface Logger {
  // TODO
}

function area(): number {
  return this.width * this.height; // TODO: declare this
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const isEven: Predicate = (n) => n % 2 === 0;
type PredicateShape = Expect<Equal<Predicate, (value: number) => boolean>>;

const log: Logger = Object.assign((message: string): void => {}, { level: "info" as const });
log("started");
const level: "info" | "warn" = log.level;
// @ts-expect-error a message must be a string
log(42);

const rect = { width: 2, height: 3, area };
const size: number = rect.area();
// @ts-expect-error this is not a rectangle
area();`,
          hints: [
            "`type Predicate = (value: number) => boolean;`",
            "A call signature inside an interface is written like a method without a name: `(message: string): void;`, followed by `level: \"info\" | \"warn\";`.",
            "`function area(this: { width: number; height: number }): number`.",
          ],
          solution: `type Predicate = (value: number) => boolean;

interface Logger {
  (message: string): void;
  level: "info" | "warn";
}

function area(this: { width: number; height: number }): number {
  return this.width * this.height;
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const isEven: Predicate = (n) => n % 2 === 0;
type PredicateShape = Expect<Equal<Predicate, (value: number) => boolean>>;

const log: Logger = Object.assign((message: string): void => {}, { level: "info" as const });
log("started");
const level: "info" | "warn" = log.level;
// @ts-expect-error a message must be a string
log(42);

const rect = { width: 2, height: 3, area };
const size: number = rect.area();
// @ts-expect-error this is not a rectangle
area();`,
          explain: "A function type expression is enough for a plain callback; the interface form with a call signature is for functions that also carry data (a logger with a level, a function with a `cache` property). The `this` parameter is erased at runtime but makes the calling context part of the contract: `rect.area()` compiles because `rect` has the right shape, while the bare `area()` call has no `this` at all (`TS2684`). Without the declaration, `this` is implicitly `any` and strict mode rejects it (`TS2683`).",
        },
        {
          id: "retry-helper",
          title: "A typed retry helper",
          task: "Type and implement `retry(attempts, task, options?)`. It calls `task(attempt)` (attempt starts at 1) and returns its string, retrying when it throws. `options.onError` is called with each failure as an `Error` (wrap a non-Error that was thrown). After the last failed attempt it throws the last error. The tests also prove wrong argument types are rejected.",
          check: "test",
          starterErrors: ["TS2554","TS7006"],
          starter: `export function retry(attempts, task, options) {
  return ""; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { retry } from "./main.ts";

test("returns the first success", () => {
  assert.equal(retry(3, () => "ok"), "ok");
});

test("retries until it works", () => {
  const seen: number[] = [];
  const result = retry(3, (attempt) => {
    seen.push(attempt);
    if (attempt < 3) throw new Error("boom " + attempt);
    return "done";
  });
  assert.equal(result, "done");
  assert.deepEqual(seen, [1, 2, 3]);
});

test("reports every failure and throws the last", () => {
  const messages: string[] = [];
  assert.throws(
    () =>
      retry(
        2,
        (attempt) => {
          throw new Error("fail " + attempt);
        },
        { onError: (error) => messages.push(error.message) },
      ),
    /fail 2/,
  );
  assert.deepEqual(messages, ["fail 1", "fail 2"]);
});

test("non-Error throws are wrapped", () => {
  assert.throws(
    () => retry(1, () => { throw "plain string"; }),
    (error: unknown) => error instanceof Error && error.message === "plain string",
  );
});

test("argument types are enforced", () => {
  // @ts-expect-error attempts must be a number
  retry("3", () => "x");
  // @ts-expect-error task must return a string
  retry(1, () => 5);
});`,
          hints: [
            "Signature: `retry(attempts: number, task: (attempt: number) => string, options: RetryOptions = {}): string` with `interface RetryOptions { onError?: (error: Error) => void }`.",
            "Loop `for (let attempt = 1; attempt <= attempts; attempt++)`, `try { return task(attempt); } catch (error) { ... }`.",
            "`catch (error)` is `unknown`: `const failure = error instanceof Error ? error : new Error(String(error));`. Remember the last one, call `options.onError?.(failure)`, and `throw` it after the loop.",
          ],
          solution: `export interface RetryOptions {
  onError?: (error: Error) => void;
}

export function retry(attempts: number, task: (attempt: number) => string, options: RetryOptions = {}): string {
  let lastError = new Error("no attempts were made");
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return task(attempt);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      options.onError?.(lastError);
    }
  }
  throw lastError;
}`,
          explain: "The signature is the whole API: the callback type tells task authors what they receive and must return, the options object has one optional member with a default `{}` so the body never checks for `undefined`, and the compiler rejects `retry(\"3\", ...)` and a task that returns a number. In the `catch` block the variable is `unknown` under strict, so it is narrowed with `instanceof Error` before it is used. Unannotated parameters (the starter) are `TS7006` errors.",
        },
      ],
      interview: [
        { q: "When would you use function overloads instead of a union or a generic?", a: "When the argument shapes map to different return types or different required parameters and a union would force every caller to narrow the result (`parse(string): number` vs `parse(string[]): number[]`). If the return type is the same regardless, take a union parameter; if it follows the input type (`identity`, `first`), use a generic. Overloads also cannot accept a union of their parameter types unless you add an overload for it." },
        { q: "Why does `[1, 2].forEach(n => total += n)` compile when the callback returns a number?", a: "A function type returning `void` means the return value is ignored, so any function is assignable to it. A function declared with a `void` return type cannot itself return a value, but a value of type `() => void` can be a function that does." },
        { q: "What is a `this` parameter?", a: "A fake first parameter named `this` that types the calling context. It is erased at emit, so it does not change arity, but it makes `noImplicitThis` happy and rejects calls with the wrong receiver. Arrow functions have no `this` of their own, so they cannot declare one." },
        { q: "How does contextual typing work?", a: "When a function expression is passed or assigned where a function type is expected, its unannotated parameters take their types from that expected type (`arr.map(x => x.id)` knows `x`). It is why callbacks rarely need annotations, and why a callback declared separately *does* (there is no context)." },
      ],
    },
    {
      id: "narrowing-guards",
      title: "Narrowing, type guards & assertion functions",
      summary: "Write your own narrowing: `instanceof`, `x is T` guards, `asserts` functions, exhaustive switches, and where narrowing stops.",
      minutes: 35,
      theory: [
        { type: "p", text: "Level 1 used the checks the compiler already knows (`typeof`, `in`, equality). Real code needs more: validating data from outside, recognising your own classes, rejecting bad input early. You teach the compiler new checks with **type predicates** and **assertion functions**." },
        { type: "h", text: "instanceof" },
        { type: "p", text: "`x instanceof C` narrows `x` to the class instance type in the true branch. It works for built-ins (`Error`, `Date`, `Map`, `RegExp`) and your own classes. It checks the **prototype chain at runtime**, so it cannot see interfaces or plain object literals, and it can fail across realms (an `Error` from another iframe or VM context)." },
        { type: "code", label: "instanceof", code: "function describe(e: unknown): string {\n  if (e instanceof RangeError) return \"range: \" + e.message;\n  if (e instanceof Error) return \"error: \" + e.message;   // check subclasses first\n  return \"unknown: \" + String(e);\n}" },
        { type: "h", text: "User-defined type guards: x is T" },
        { type: "p", text: "A function whose return type is `param is Type` tells the compiler that when it returns `true`, the argument has that type (and in the `false` branch it does not). The compiler **trusts** the body completely: nothing stops you writing a guard that lies." },
        { type: "code", label: "type predicates", code: "interface Cat { meow(): string }\ninterface Dog { bark(): string }\n\nfunction isCat(pet: Cat | Dog): pet is Cat {\n  return \"meow\" in pet;\n}\n\nfunction isStringArray(value: unknown): value is string[] {\n  return Array.isArray(value) && value.every((item) => typeof item === \"string\");\n}\n\nconst pets: (Cat | Dog)[] = [];\nconst cats: Cat[] = pets.filter(isCat);            // filter uses the predicate to narrow the result" },
        { type: "warn", text: "A wrong guard is the most dangerous kind of bug: `function isUser(x: unknown): x is User { return typeof x === \"object\" }` compiles, and every caller then treats any object as a `User`. Check **every** property the type promises, test the guard with good and bad data, and consider a schema library for large shapes." },
        { type: "h", text: "Assertion functions: asserts" },
        { type: "p", text: "A guard returns a boolean you branch on. An **assertion function** throws if the condition fails and narrows for **the rest of the scope** if it returns. There are two forms: `asserts condition` and `asserts value is Type`." },
        { type: "code", label: "assertion functions", code: "function assert(condition: unknown, message: string): asserts condition {\n  if (!condition) throw new Error(message);\n}\nfunction assertString(value: unknown): asserts value is string {\n  if (typeof value !== \"string\") throw new TypeError(\"expected a string\");\n}\n\nfunction lengthOf(input: string | undefined, other: unknown): number {\n  assert(input !== undefined, \"input is required\");   // after this line: input is string\n  assertString(other);                                // after this line: other is string\n  return input.length + other.length;\n}" },
        { type: "tip", text: "For control-flow analysis to use an assertion function (or a `never`-returning function) the call must be a statement and the function needs an **explicit type annotation**: a `function` declaration works, but `const assert = (...) => {...}` without an annotation on the variable does not." },
        { type: "h", text: "Exhaustive switches" },
        { type: "p", text: "With a discriminated union, a `switch` whose `default` passes the leftover value to `assertNever(x: never)` fails to compile as soon as a new member is added and not handled. TypeScript also lets a function with a complete `switch` skip the `default` and the final `return` when every case returns." },
        { type: "h", text: "Where narrowing stops" },
        { type: "list", items: [
          "**Closures and `let`**: a callback (or `setTimeout`, `map`) sees the declared type again if the variable is assigned to *after the callback is created* (TypeScript 5.4+ keeps the narrowing otherwise; older versions lost it for every `let`). Copy the value into a `const` after the check.",
          "**Aliased conditions** work: `const isOk = r.ok; if (isOk) ...` narrows `r` (for `const`, readonly properties and unmodified parameters), but not through a reassigned variable.",
          "**Index access**: `if (items.length > 0) items[0].x` is not a narrowing check. Under `noUncheckedIndexedAccess`, read `const first = items[0]` and test `first`.",
          "**Mutation**: assigning to the variable or calling a function that mutates it does not always reset narrowing for properties (TypeScript is optimistic there), so do not rely on a narrowed property surviving an arbitrary call.",
        ] },
      ],
      example: {
        title: "instanceof, a guard, an assertion function and an exhaustive switch",
        code: `class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function explain(error: unknown): string {
  if (error instanceof HttpError) return "HTTP " + error.status + ": " + error.message;
  if (error instanceof Error) return "Error: " + error.message;
  return "unknown: " + String(error);
}

function isNumberList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => typeof item === "number");
}

function assertDefined<T>(value: T | undefined, name: string): asserts value is T {
  if (value === undefined) throw new Error(name + " is required");
}

type Shape = { kind: "square"; side: number } | { kind: "circle"; radius: number };
function area(shape: Shape): number {
  switch (shape.kind) {
    case "square":
      return shape.side ** 2;
    case "circle":
      return Math.round(Math.PI * shape.radius ** 2);
  }
}

console.log(explain(new HttpError("Not found", 404)), "|", explain(new Error("boom")), "|", explain("x"));

const raw: unknown = JSON.parse("[1, 2, 3]");
if (isNumberList(raw)) console.log(raw.reduce((a, b) => a + b, 0));

const maybe: string | undefined = process.argv[2] ?? "set";
assertDefined(maybe, "arg");
console.log(maybe.toUpperCase(), area({ kind: "square", side: 3 }), area({ kind: "circle", radius: 1 }));`,
        output: `HTTP 404: Not found | Error: boom | unknown: x
6
SET 9 3`,
        notes: [
          "`HttpError` is checked before `Error` because it is a subclass; the reverse order would make the first branch unreachable for it.",
          "`area` has no `default` and no trailing `return`, yet compiles under strict: both cases return, so the compiler knows the end of the function is unreachable. Add a third kind to `Shape` and it fails with `TS2366`.",
        ],
      },
      challenges: [
        {
          id: "write-guards",
          title: "Turn booleans into guards",
          task: "These three functions have the right bodies but the wrong return types, so the compiler learns nothing from them. Change only the **return types** (a type predicate for `isCat` and `isStringArray`, an assertion for `assert`) so the checks below the marker compile.",
          check: "types",
          starterErrors: ["TS2339","TS18046","TS7006","TS18048"],
          starter: `interface Cat { meow(): string }
interface Dog { bark(): string }

function isCat(pet: Cat | Dog): boolean {
  return "meow" in pet;
}

function isStringArray(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function assert(condition: unknown, message: string): void {
  if (!condition) throw new Error(message);
}

// ---- checks: do not edit ----
function speak(pet: Cat | Dog): string {
  return isCat(pet) ? pet.meow() : pet.bark();
}

function shout(value: unknown): string[] {
  if (isStringArray(value)) return value.map((item) => item.toUpperCase());
  return [];
}

function lengthOf(text: string | undefined): number {
  assert(text !== undefined, "text is required");
  return text.length;
}`,
          hints: [
            "A predicate is written in place of the return type: `pet is Cat`.",
            "`value is string[]` for the second.",
            "`asserts condition` for the third: the parameter is named `condition`.",
          ],
          solution: `interface Cat { meow(): string }
interface Dog { bark(): string }

function isCat(pet: Cat | Dog): pet is Cat {
  return "meow" in pet;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

// ---- checks: do not edit ----
function speak(pet: Cat | Dog): string {
  return isCat(pet) ? pet.meow() : pet.bark();
}

function shout(value: unknown): string[] {
  if (isStringArray(value)) return value.map((item) => item.toUpperCase());
  return [];
}

function lengthOf(text: string | undefined): number {
  assert(text !== undefined, "text is required");
  return text.length;
}`,
          explain: "A `boolean` result is invisible to the narrower: the compiler cannot connect `isCat(pet)` to what is inside the `if` (`TS2339`, `TS18046`, `TS18048`). The predicate return type makes that link, and `asserts condition` lets one `assert(...)` line narrow the rest of the function. Remember the compiler trusts the body: it will not check that `isCat` really tests what it claims.",
        },
        {
          id: "reducer-explain",
          title: "An exhaustive reducer and an error explainer",
          task: "`reduce` does not handle the `set` action, which the `assertNever` in `default` reports as a compile error. Add the case (`set` replaces the state with `value`). Then implement `explain(error)`: an `HttpError` gives `HTTP <status>: <message>`, another `Error` gives `Error: <message>`, a string gives `string thrown: <it>`, anything else `unknown failure`. Then run it.",
          starterErrors: ["TS2345"],
          starter: `type Action =
  | { type: "add"; amount: number }
  | { type: "set"; value: number }
  | { type: "reset" };

function assertNever(value: never): never {
  throw new Error("unhandled: " + JSON.stringify(value));
}

function reduce(state: number, action: Action): number {
  switch (action.type) {
    case "add":
      return state + action.amount;
    case "reset":
      return 0;
    default:
      return assertNever(action);
  }
}

class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function explain(error: unknown): string {
  return "?"; // TODO
}

const actions: Action[] = [{ type: "add", amount: 5 }, { type: "add", amount: 3 }, { type: "set", value: 10 }, { type: "reset" }];
let state = 0;
for (const action of actions) {
  state = reduce(state, action);
  console.log(action.type, state);
}

for (const failure of [new HttpError("Not found", 404), new Error("boom"), "oops", 42]) {
  console.log(explain(failure));
}`,
          expected: `add 5
add 8
set 10
reset 0
HTTP 404: Not found
Error: boom
string thrown: oops
unknown failure`,
          hints: [
            "Add `case \"set\": return action.value;` above the `default`.",
            "Test the subclass first: `error instanceof HttpError`, then `error instanceof Error`, then `typeof error === \"string\"`.",
          ],
          solution: `type Action =
  | { type: "add"; amount: number }
  | { type: "set"; value: number }
  | { type: "reset" };

function assertNever(value: never): never {
  throw new Error("unhandled: " + JSON.stringify(value));
}

function reduce(state: number, action: Action): number {
  switch (action.type) {
    case "add":
      return state + action.amount;
    case "set":
      return action.value;
    case "reset":
      return 0;
    default:
      return assertNever(action);
  }
}

class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function explain(error: unknown): string {
  if (error instanceof HttpError) return "HTTP " + error.status + ": " + error.message;
  if (error instanceof Error) return "Error: " + error.message;
  if (typeof error === "string") return "string thrown: " + error;
  return "unknown failure";
}

const actions: Action[] = [{ type: "add", amount: 5 }, { type: "add", amount: 3 }, { type: "set", value: 10 }, { type: "reset" }];
let state = 0;
for (const action of actions) {
  state = reduce(state, action);
  console.log(action.type, state);
}

for (const failure of [new HttpError("Not found", 404), new Error("boom"), "oops", 42]) {
  console.log(explain(failure));
}`,
          explain: "Before the fix the leftover `{ type: \"set\" }` is passed to `assertNever`, which only accepts `never` (`TS2345`): the compiler points at the missing case. After it, nothing is left in `default`, so the call type-checks, and at runtime it would throw if a bad action sneaked in from JSON. In `explain`, order matters: `HttpError` is a subclass of `Error`, so it must be tested first.",
        },
        {
          id: "narrowing-limits",
          title: "Narrowing that survives",
          task: "Two functions lose their narrowing: one indexes an array after checking its length (this challenge turns on `noUncheckedIndexedAccess`), the other captures a `let` in a closure and reassigns it afterwards. Restructure them (read into a `const`, then check it) so they compile, keeping their behaviour.",
          check: "types",
          starterErrors: ["TS2532","TS18047"],
          compilerOptions: {"noUncheckedIndexedAccess":true},
          starter: `function firstLength(words: string[]): number {
  if (words.length === 0) return 0;
  return words[0].length;
}

function lengthLater(input: string | null): () => number {
  let text = input;
  if (text === null) return () => 0;
  const read = () => text.length;
  text = text.trim();
  return read;
}`,
          hints: [
            "`const first = words[0];` then `if (first === undefined) return 0;`.",
            "Skip the reassignment: after the null check, `const trimmed = input.trim();` and use `trimmed` inside the arrow function.",
          ],
          solution: `function firstLength(words: string[]): number {
  const first = words[0];
  if (first === undefined) return 0;
  return first.length;
}

function lengthLater(input: string | null): () => number {
  if (input === null) return () => 0;
  const trimmed = input.trim();
  return () => trimmed.length;
}`,
          explain: "A length check does not prove `words[0]` exists as far as the compiler is concerned (`TS2532` under `noUncheckedIndexedAccess`), so read the element once and test the value you read. In the closure, `text` is reassigned after the arrow function was created, so inside the callback it is back to `string | null` (`TS18047`); a `const` is immutable, so its narrowing is safe to capture. The rule of thumb: narrow a `const`, then pass that along.",
        },
        {
          id: "order-validation",
          title: "Validate an Order from unknown data",
          task: "Export `isOrder(value): value is Order`, `assertOrder(value): asserts value is Order` (throw a `TypeError` with message `not a valid order`) and `parseOrders(json): Order[]` (parse a JSON array and keep only the valid orders; throw a `TypeError` `expected an array` otherwise). An `Order` has a numeric `id`, a `status` of `\"new\"`, `\"paid\"` or `\"shipped\"`, and `items`: each a `sku` string and a positive integer `qty`.",
          check: "test",
          starterErrors: ["TS18046"],
          starter: `export interface OrderItem {
  sku: string;
  qty: number;
}

export interface Order {
  id: number;
  status: "new" | "paid" | "shipped";
  items: OrderItem[];
}

export function isOrder(value: unknown): boolean {
  return false; // TODO
}

export function assertOrder(value: unknown): void {
  // TODO
}

export function parseOrders(json: string): Order[] {
  return []; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { isOrder, assertOrder, parseOrders } from "./main.ts";

const good = { id: 1, status: "paid", items: [{ sku: "tea", qty: 2 }] };

test("isOrder accepts a valid order", () => {
  assert.equal(isOrder(good), true);
  assert.equal(isOrder({ id: 2, status: "new", items: [] }), true);
});

test("isOrder rejects bad data", () => {
  assert.equal(isOrder(null), false);
  assert.equal(isOrder([good]), false);
  assert.equal(isOrder({ ...good, id: "1" }), false);
  assert.equal(isOrder({ ...good, status: "lost" }), false);
  assert.equal(isOrder({ ...good, items: "tea" }), false);
  assert.equal(isOrder({ ...good, items: [{ sku: "tea", qty: 0 }] }), false);
  assert.equal(isOrder({ ...good, items: [{ sku: "tea", qty: 1.5 }] }), false);
  assert.equal(isOrder({ ...good, items: [{ qty: 1 }] }), false);
});

test("assertOrder throws a TypeError", () => {
  assert.doesNotThrow(() => assertOrder(good));
  assert.throws(() => assertOrder({}), { name: "TypeError", message: "not a valid order" });
});

test("parseOrders keeps only valid orders", () => {
  const json = JSON.stringify([good, { id: "x" }, { id: 3, status: "new", items: [] }]);
  assert.deepEqual(parseOrders(json).map((order) => order.id), [1, 3]);
  assert.throws(() => parseOrders("{}"), { name: "TypeError", message: "expected an array" });
});

test("the guards narrow unknown", () => {
  const value: unknown = good;
  if (isOrder(value)) {
    const id: number = value.id;
    assert.equal(id, 1);
  }
  function viaAssertion(input: unknown): number {
    assertOrder(input);
    return input.items.length;
  }
  assert.equal(viaAssertion(good), 1);
});`,
          hints: [
            "Write small helpers: `isRecord(value): value is Record<string, unknown>` (object, not null, not an array) and `isItem(value): value is OrderItem`.",
            "`isOrder` = `isRecord(value) && typeof value.id === \"number\" && ... && Array.isArray(value.items) && value.items.every(isItem)`. For the status, `[\"new\", \"paid\", \"shipped\"].includes(...)` does not narrow, so compare with `===` or return it from a typed list with `.some`.",
            "`assertOrder` is `if (!isOrder(value)) throw new TypeError(\"not a valid order\");`; `parseOrders` parses to `unknown`, checks `Array.isArray`, then `data.filter(isOrder)`.",
          ],
          solution: `export interface OrderItem {
  sku: string;
  qty: number;
}

export interface Order {
  id: number;
  status: "new" | "paid" | "shipped";
  items: OrderItem[];
}

const STATUSES = ["new", "paid", "shipped"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isItem(value: unknown): value is OrderItem {
  return isRecord(value) && typeof value.sku === "string" && typeof value.qty === "number" && Number.isInteger(value.qty) && value.qty > 0;
}

export function isOrder(value: unknown): value is Order {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    STATUSES.some((status) => status === value.status) &&
    Array.isArray(value.items) &&
    value.items.every(isItem)
  );
}

export function assertOrder(value: unknown): asserts value is Order {
  if (!isOrder(value)) throw new TypeError("not a valid order");
}

export function parseOrders(json: string): Order[] {
  const data: unknown = JSON.parse(json);
  if (!Array.isArray(data)) throw new TypeError("expected an array");
  return data.filter(isOrder);
}`,
          explain: "Small composable guards (`isRecord`, `isItem`, `isOrder`) validate untrusted data without a single cast: each `&&` narrows the next operand, so by `value.items.every(isItem)` the compiler knows `items` is an array. `asserts value is Order` reuses the guard as a throwing check, which suits request handlers (validate once at the top, then work with a real `Order`). `data.filter(isOrder)` returns `Order[]` because `filter` has an overload for type predicates. The tests re-check the properties the guard promises; a guard is only as good as its body.",
        },
      ],
      interview: [
        { q: "What is a user-defined type guard and what is its risk?", a: "A function returning `x is T`. When it returns `true` the compiler narrows the argument to `T` (and excludes `T` in the false branch). The body is not verified against the claim, so a sloppy guard silently introduces unsound types. Keep guards small, check every field the type promises, and test them with bad data." },
        { q: "Type guard versus assertion function?", a: "A guard returns a boolean and narrows inside an `if`. An assertion function (`asserts x is T` or `asserts cond`) throws on failure and narrows the rest of the scope when it returns, which gives a flat validate-then-use style. Both need explicit annotations to take part in control-flow analysis." },
        { q: "Why can `instanceof` be the wrong check?", a: "It tests the runtime prototype chain, so it cannot narrow to an interface, fails for plain objects shaped like the class, and can fail across realms (iframes, vm contexts, duplicated packages). For data from JSON or the network use structural guards; use `instanceof` for your own classes and built-ins like `Error`." },
        { q: "How do you make a `switch` exhaustive, and what does it buy you?", a: "Handle every `kind` and in `default` call `assertNever(x: never)` (or assign to a `never` variable). If a union member is added later, the leftover type is no longer `never` and every incomplete `switch` becomes a compile error, which turns a missed case into a build failure instead of a production bug." },
      ],
    },
    {
      id: "generics-basics",
      title: "Generics basics",
      summary: "Write functions and types that work for many types while keeping each call precisely typed.",
      minutes: 35,
      theory: [
        { type: "p", text: "A **generic** is a function or type with a *type parameter*: a placeholder that is filled in at each use. The question it answers: \"this code does the same thing for any type, but the *result* should keep the type I put in\". Without generics you pick between duplicating code per type and using `any`, which throws the type away." },
        { type: "code", label: "from any to generic", code: "function firstAny(items: any[]): any { return items[0]; }     // loses the type\nconst x = firstAny([1, 2, 3]);                                     // any\n\nfunction first<T>(items: readonly T[]): T | undefined {            // T is a type parameter\n  return items[0];\n}\nconst a = first([1, 2, 3]);          // number | undefined   (T inferred as number)\nconst b = first([\"x\", \"y\"]);         // string | undefined   (T inferred as string)\nconst c = first<boolean>([]);        // explicit type argument, rarely needed" },
        { type: "h", text: "Inference" },
        { type: "p", text: "You almost never write the type argument: TypeScript infers `T` from the arguments. `const a = identity(\"a\")` is typed `\"a\"` (a literal), while `let b = identity(\"a\")` widens to `string`, just like a plain `let`. When two arguments pin the same `T` differently, the compiler picks a candidate and reports the other as an error." },
        { type: "code", label: "multiple type parameters", code: "function pair<A, B>(a: A, b: B): [A, B] {\n  return [a, b];\n}\nconst p = pair(\"age\", 42);               // [string, number]\n\nfunction mapArray<T, U>(items: T[], fn: (item: T) => U): U[] {   // U is inferred from the callback's return\n  return items.map(fn);\n}\nconst lengths = mapArray([\"a\", \"bb\"], (s) => s.length);          // number[]" },
        { type: "h", text: "Generic types, interfaces and defaults" },
        { type: "p", text: "Type aliases, interfaces and classes can take type parameters too, and a parameter can have a **default** so callers may omit it. The built-in collections are all generic: `Array<T>`, `ReadonlyArray<T>`, `Promise<T>`, `Map<K, V>`, `Set<T>`, `Record<K, V>`." },
        { type: "code", label: "generic types", code: "interface Box<T> { value: T }\ntype Result<T, E = Error> =                       // E defaults to Error\n  | { ok: true; value: T }\n  | { ok: false; error: E };\n\nconst r: Result<number> = { ok: true, value: 1 };          // E is Error\nconst s: Result<number, string> = { ok: false, error: \"bad\" };\n\nconst cache = new Map<string, number[]>();                  // explicit: no values to infer from\nconst done: Promise<string> = Promise.resolve(\"ok\");" },
        { type: "tip", text: "When there is nothing to infer from (an empty collection, a `new Map()` with no arguments), give the type argument yourself: `new Map<string, number>()`, `useState<User | null>(null)`. Otherwise you get `Map<any, any>` or `never[]`." },
        { type: "warn", text: "A type parameter that appears **once** in a signature does no work: `function log<T>(x: T): void` is just `function log(x: unknown): void`. A generic earns its place when it **relates** two positions (an input to an output, an array to its callback). Type parameters also do not exist at runtime, so you cannot `new T()`, test `x instanceof T`, or read `T` as a value." },
        { type: "tip", text: "Use short names (`T`, `K`, `V`, `E`) for one or two parameters; use descriptive ones (`TItem`, `TKey`) when there are several or the meaning is not obvious. In `.tsx` files write generic arrow functions as `<T,>(x: T) => x` so the parser does not read `<T>` as JSX." },
      ],
      example: {
        title: "identity, first, pair, groupBy and a generic Result",
        code: `function identity<T>(value: T): T {
  return value;
}

function first<T>(items: readonly T[]): T | undefined {
  return items[0];
}

function pair<A, B>(a: A, b: B): [A, B] {
  return [a, b];
}

function groupBy<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const bucket = groups.get(key);
    if (bucket) bucket.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };

function safeFirst<T>(items: readonly T[]): Result<T> {
  const head = first(items);
  return head === undefined ? { ok: false, error: "empty" } : { ok: true, value: head };
}

const n = first([10, 20]);
const [label, count] = pair("items", 3);
const byLength = groupBy(["go", "ts", "rust", "php", "java"], (word) => word.length);

console.log(identity("x"), n, label.toUpperCase(), count + 1);
console.log(JSON.stringify(Array.from(byLength.entries())));
console.log(JSON.stringify(safeFirst<number>([])), JSON.stringify(safeFirst(["a"])));`,
        output: `x 10 ITEMS 4
[[2,["go","ts"]],[4,["rust","java"]],[3,["php"]]]
{"ok":false,"error":"empty"} {"ok":true,"value":"a"}`,
        notes: [
          "Every call is inferred: `label` is a `string` (so `toUpperCase` works) and `count` is a `number` (so `count + 1` is arithmetic), because `pair` returns `[A, B]`, not an array of `any`.",
          "`groupBy` returns `Map<number, string[]>` here: `K` was inferred from the callback's return type. `safeFirst<number>([])` needs the explicit type argument, because an empty array gives nothing to infer `T` from.",
        ],
      },
      challenges: [
        {
          id: "make-it-generic",
          title: "Replace any with a type parameter",
          task: "`last` and `swap` use `any`, so their results lose the element types and the checks fail. Make both generic so the checks below the marker pass: `last` returns the last element or `undefined`, and `swap` returns the pair reversed.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `function last(items: readonly any[]): any {
  return items[items.length - 1];
}

function swap(pair: [any, any]): [any, any] {
  return [pair[1], pair[0]];
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const lastNumber = last([1, 2, 3]);
type LastNumber = Expect<Equal<typeof lastNumber, number | undefined>>;
const lastWord = last(["a", "b"]);
type LastWord = Expect<Equal<typeof lastWord, string | undefined>>;

const swapped = swap(["age", 42]);
type Swapped = Expect<Equal<typeof swapped, [number, string]>>;`,
          hints: [
            "`function last<T>(items: readonly T[]): T | undefined`.",
            "Swap needs two parameters, one per position: `function swap<A, B>(pair: [A, B]): [B, A]`.",
          ],
          solution: `function last<T>(items: readonly T[]): T | undefined {
  return items[items.length - 1];
}

function swap<A, B>(pair: [A, B]): [B, A] {
  return [pair[1], pair[0]];
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const lastNumber = last([1, 2, 3]);
type LastNumber = Expect<Equal<typeof lastNumber, number | undefined>>;
const lastWord = last(["a", "b"]);
type LastWord = Expect<Equal<typeof lastWord, string | undefined>>;

const swapped = swap(["age", 42]);
type Swapped = Expect<Equal<typeof swapped, [number, string]>>;`,
          explain: "The `any` versions compile everywhere, which is why the checks use `Equal`: it is strict enough to see that `any` is not `number | undefined` (`TS2344`). One type parameter relates the input array to the returned element; two are needed for `swap` because the two positions have independent types. TypeScript infers `[string, number]` for the array literal passed to a tuple-typed parameter, thanks to contextual typing.",
        },
        {
          id: "box-map",
          title: "A generic Box with map",
          task: "`Box<T>` only has a `value`, but the code calls `.map`. Add `map<U>(fn: (value: T) => U): Box<U>` to the interface and implement it in `box` so the chain compiles. Then run it.",
          starterErrors: ["TS2339","TS7006"],
          starter: `interface Box<T> {
  value: T;
  // TODO: map
}

function box<T>(value: T): Box<T> {
  return { value };
}

const result = box(5)
  .map((n) => n * 2)
  .map((n) => "v" + n)
  .map((text) => text.length);

console.log(result.value);
console.log(box("go").map((s) => s.toUpperCase()).value);`,
          expected: `3
GO`,
          hints: [
            "`map<U>(fn: (value: T) => U): Box<U>;` has its own type parameter `U`, separate from the interface's `T`.",
            "In `box`: `return { value, map: (fn) => box(fn(value)) };` (recursion builds the next box).",
          ],
          solution: `interface Box<T> {
  value: T;
  map<U>(fn: (value: T) => U): Box<U>;
}

function box<T>(value: T): Box<T> {
  return { value, map: (fn) => box(fn(value)) };
}

const result = box(5)
  .map((n) => n * 2)
  .map((n) => "v" + n)
  .map((text) => text.length);

console.log(result.value);
console.log(box("go").map((s) => s.toUpperCase()).value);`,
          explain: "The interface's `T` is fixed for each box, while `map` introduces a new type parameter `U` that is inferred from the callback's return value, so each link of the chain has a different type: `Box<number>`, `Box<number>`, `Box<string>`, `Box<number>`. `fn` in `box` gets its type contextually from `Box<T>['map']`, so it needs no annotation. This is the shape of `Array.prototype.map` and `Promise.then`.",
        },
        {
          id: "generic-types",
          title: "Generic aliases with defaults",
          task: "Declare `Result<T, E = Error>` (a discriminated union on `ok`) and `Page<T>` (`items: T[]`, `total: number`, `page: number`) so the checks compile, including the rejected ones.",
          check: "types",
          starterErrors: ["TS2315"],
          starter: `type Result = unknown; // TODO
type Page = unknown;   // TODO

// ---- checks: do not edit ----
const ok: Result<number> = { ok: true, value: 1 };
const failed: Result<number> = { ok: false, error: new Error("x") };
const custom: Result<number, string> = { ok: false, error: "bad" };
// @ts-expect-error the default error type is Error, not string
const wrong: Result<number> = { ok: false, error: "bad" };
// @ts-expect-error a successful result needs a value
const noValue: Result<number> = { ok: true };

const users: Page<{ name: string }> = { items: [{ name: "Asha" }], total: 1, page: 1 };
// @ts-expect-error items must be users
const bad: Page<{ name: string }> = { items: [1], total: 1, page: 1 };`,
          hints: [
            "`type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };`",
            "`type Page<T> = { items: T[]; total: number; page: number };`",
          ],
          solution: `type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };
type Page<T> = { items: T[]; total: number; page: number };

// ---- checks: do not edit ----
const ok: Result<number> = { ok: true, value: 1 };
const failed: Result<number> = { ok: false, error: new Error("x") };
const custom: Result<number, string> = { ok: false, error: "bad" };
// @ts-expect-error the default error type is Error, not string
const wrong: Result<number> = { ok: false, error: "bad" };
// @ts-expect-error a successful result needs a value
const noValue: Result<number> = { ok: true };

const users: Page<{ name: string }> = { items: [{ name: "Asha" }], total: 1, page: 1 };
// @ts-expect-error items must be users
const bad: Page<{ name: string }> = { items: [1], total: 1, page: 1 };`,
          explain: "A type alias with parameters is a *type-level function*: `Result<number>` substitutes `T = number` and the default `E = Error`. The starter's plain `Result` gives `TS2315` (type is not generic). Defaults make the common case short (`Result<User>`) while still allowing `Result<User, ApiError>`. `Result` and `Page` are the kind of reusable envelope you write once and use across a whole API layer.",
        },
        {
          id: "collection-helpers",
          title: "Typed collection helpers",
          task: "Implement and type three helpers: `groupBy(items, keyOf)` returning a `Map` of key to items (keys in first-seen order), `partition(items, predicate)` returning `[passing, failing]`, and `zip(a, b)` pairing elements up to the shorter length. The tests assert the exact inferred types, so `any` will not pass.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export function groupBy(items: readonly any[], keyOf: (item: any) => any): Map<any, any[]> {
  return new Map(); // TODO
}

export function partition(items: readonly any[], predicate: (item: any) => boolean): [any[], any[]] {
  return [[], []]; // TODO
}

export function zip(a: readonly any[], b: readonly any[]): [any, any][] {
  return []; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { groupBy, partition, zip } from "./main.ts";

test("groupBy keeps first-seen key order", () => {
  const byLength: Map<number, string[]> = groupBy(["go", "rust", "ts", "java"], (word) => word.length);
  assert.deepEqual(Array.from(byLength), [
    [2, ["go", "ts"]],
    [4, ["rust", "java"]],
  ]);
});

test("partition splits by predicate", () => {
  const [even, odd]: [number[], number[]] = partition([1, 2, 3, 4, 5], (n) => n % 2 === 0);
  assert.deepEqual(even, [2, 4]);
  assert.deepEqual(odd, [1, 3, 5]);
});

test("zip stops at the shorter list", () => {
  const pairs: [string, number][] = zip(["a", "b", "c"], [1, 2]);
  assert.deepEqual(pairs, [["a", 1], ["b", 2]]);
});

test("the inferred types are precise", () => {
  // @ts-expect-error keys are numbers, not strings
  const wrongKeys: Map<string, string[]> = groupBy(["a"], (word) => word.length);
  // @ts-expect-error the second element is a number
  const wrongPairs: [string, string][] = zip(["a"], [1]);
  void wrongKeys;
  void wrongPairs;
});`,
          hints: [
            "`groupBy<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]>`; `K` is inferred from what the callback returns.",
            "`partition<T>(items: readonly T[], predicate: (item: T) => boolean): [T[], T[]]` and `zip<A, B>(a: readonly A[], b: readonly B[]): [A, B][]`.",
            "In `groupBy`: `const bucket = groups.get(key);` then push into it, or `set` a new array. For `zip`, loop to `Math.min(a.length, b.length)`.",
          ],
          solution: `export function groupBy<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const bucket = groups.get(key);
    if (bucket) bucket.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export function partition<T>(items: readonly T[], predicate: (item: T) => boolean): [T[], T[]] {
  const passing: T[] = [];
  const failing: T[] = [];
  for (const item of items) {
    (predicate(item) ? passing : failing).push(item);
  }
  return [passing, failing];
}

export function zip<A, B>(a: readonly A[], b: readonly B[]): [A, B][] {
  const length = Math.min(a.length, b.length);
  const pairs: [A, B][] = [];
  for (let i = 0; i < length; i++) {
    pairs.push([a[i], b[i]]);
  }
  return pairs;
}`,
          explain: "The `any` starter compiles against every assertion except the `@ts-expect-error` ones, which is the point: with `any`, wrong code is accepted. Each helper uses the minimum number of type parameters that relate its inputs to its outputs. `zip` needs two because the lists have unrelated element types; `groupBy` needs `K` separately from `T` because the key type is whatever the callback returns. Note the `new Map<K, T[]>()` in the body: with no arguments there is nothing to infer from.",
        },
      ],
      interview: [
        { q: "What problem do generics solve?", a: "They let one implementation work across many types while preserving the relationship between input and output types. The alternatives are duplicating code per type, or `any`/`unknown`, which discard the type information. `first<T>(items: T[]): T | undefined` returns exactly the element type of whatever array you pass." },
        { q: "When do you pass a type argument explicitly rather than rely on inference?", a: "When there is nothing to infer from (`new Map<string, number>()`, an empty array, `useState<User | null>(null)`), when the inferred type is too narrow or too wide for your intent, or to document a call. Otherwise let inference work: explicit arguments are noise and go stale." },
        { q: "Is a type parameter that appears only once a problem?", a: "Usually yes. A generic is useful when it relates two or more positions (a parameter and the return, or a parameter and a callback). `function f<T>(x: T): void` is equivalent to taking `unknown`; the extra parameter adds complexity and no safety." },
        { q: "Can you instantiate or check a generic type at runtime?", a: "No. Types are erased, so `new T()`, `x instanceof T` and `typeof T` are not possible. If you need runtime behaviour, pass a value that carries it: a constructor (`new () => T`), a validator function, or a schema." },
      ],
    },
    {
      id: "generic-constraints",
      title: "Generic constraints, keyof & generic classes",
      summary: "Restrict what a type parameter may be, relate keys to values with `keyof`, and build typed containers.",
      minutes: 35,
      theory: [
        { type: "p", text: "An unconstrained `T` can be anything, so inside the function you can do almost nothing with it. A **constraint** (`T extends Something`) says \"any type, as long as it is at least a `Something`\". Inside the body you may use the members of `Something`; outside, callers still get their exact type back." },
        { type: "code", label: "constraints", code: "function longest<T extends { length: number }>(a: T, b: T): T {\n  return a.length >= b.length ? a : b;     // .length is allowed: T has at least that member\n}\nlongest(\"abc\", \"de\");          // string\nlongest([1, 2], [3]);          // number[]\n// longest(10, 20);            // error: number has no length\n\nfunction sumIds<T extends { id: number }>(items: readonly T[]): number {\n  return items.reduce((total, item) => total + item.id, 0);\n}" },
        { type: "warn", text: "Return **`T`**, not the constraint. `function f<T extends { id: number }>(x: T): T` hands the caller back the full type they passed (with every extra property), while `function f(x: { id: number }): { id: number }` forgets everything but `id`." },
        { type: "h", text: "keyof and indexed access" },
        { type: "p", text: "`keyof T` is the union of a type's property names; `T[K]` is the type of that property. Combined with a constraint they let you write functions that take an object and a key and know exactly what comes out. This is the foundation of most utility types." },
        { type: "code", label: "keyof T and T[K]", code: "interface User { id: number; name: string; active: boolean }\ntype UserKey = keyof User;                 // \"id\" | \"name\" | \"active\"\ntype NameType = User[\"name\"];              // string\ntype FieldTypes = User[keyof User];        // string | number | boolean\n\nfunction getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {\n  return obj[key];\n}\nconst user: User = { id: 1, name: \"Asha\", active: true };\nconst name = getProperty(user, \"name\");    // string\nconst id = getProperty(user, \"id\");        // number\n// getProperty(user, \"email\");             // error: \"email\" is not a key of User\n\nfunction pluck<T, K extends keyof T>(items: readonly T[], key: K): T[K][] {\n  return items.map((item) => item[key]);\n}" },
        { type: "p", text: "Constraints can refer to other type parameters (`K extends keyof T`), and a type parameter can have both a constraint and a default: `<T extends object = Record<string, unknown>>`." },
        { type: "h", text: "Generic classes" },
        { type: "p", text: "Classes take type parameters too, and every member can use them. A container like `Stack<T>` is the standard example; a `Repository<T extends { id: number }>` is the standard backend one." },
        { type: "code", label: "generic classes", code: "class Stack<T> {\n  private items: T[] = [];\n  push(item: T): void { this.items.push(item); }\n  pop(): T | undefined { return this.items.pop(); }\n  get size(): number { return this.items.length; }\n}\nconst numbers = new Stack<number>();\nnumbers.push(1);\n// numbers.push(\"two\");        // error\n\ninterface Entity { id: number }\nclass Repository<T extends Entity> {\n  private byId = new Map<number, T>();\n  save(entity: T): T { this.byId.set(entity.id, entity); return entity; }\n  find(id: number): T | undefined { return this.byId.get(id); }\n}" },
        { type: "h", text: "When not to use generics" },
        { type: "list", items: [
          "The type parameter appears once (it relates nothing): use the concrete type or `unknown`.",
          "You are writing `T extends string | number` and branching on `typeof` inside: a plain union parameter is simpler.",
          "You need to *return different types depending on the input value*: overloads or conditional types (a later level) fit better than casts inside a generic.",
          "Heavy generic signatures make errors unreadable. Prefer two simple functions over one clever one, especially in application code. Generic-heavy code belongs in libraries and shared utilities.",
        ] },
        { type: "tip", text: "Preview: a *conditional* type can compute a default or a result from a type parameter, as in `type Unwrap<T> = T extends Promise<infer U> ? U : T`. `Unwrap<Promise<number>>` is `number` and `Unwrap<string>` is `string`. Level 3 covers these in depth; for now know that constraints are the simple, always-readable tool." },
      ],
      example: {
        title: "A constrained function, getProperty, and two generic classes",
        code: `interface User {
  id: number;
  name: string;
  active: boolean;
}

function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}

function getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

class Stack<T> {
  private items: T[] = [];
  push(item: T): void {
    this.items.push(item);
  }
  pop(): T | undefined {
    return this.items.pop();
  }
  get size(): number {
    return this.items.length;
  }
}

class Repository<T extends { id: number }> {
  private byId = new Map<number, T>();
  save(entity: T): T {
    this.byId.set(entity.id, entity);
    return entity;
  }
  find(id: number): T | undefined {
    return this.byId.get(id);
  }
}

const user: User = { id: 1, name: "Asha", active: true };
console.log(longest("abc", "de"), longest([1], [2, 3]).length);
console.log(getProperty(user, "name").toUpperCase(), getProperty(user, "id") + 1);

const stack = new Stack<string>();
stack.push("a");
stack.push("b");
console.log(stack.pop(), stack.size);
// @ts-expect-error the stack holds strings
stack.push(3);

const users = new Repository<User>();
users.save(user);
console.log(users.find(1)?.name, users.find(2)?.name);`,
        output: `abc 2
ASHA 2
b 1
Asha undefined`,
        notes: [
          "`longest` returns `T`, not `{ length: number }`: `longest(\"abc\", \"de\")` is a `string`, so `toUpperCase` would work on it. The constraint is only what the body may assume.",
          "The rejected `stack.push(3)` still runs (types are erased) and silently puts a number on a stack of strings. Never ship such a line; it only proves the compiler complains.",
        ],
      },
      challenges: [
        {
          id: "add-constraints",
          title: "Constrain the type parameters",
          task: "Each function fails because `T` could be anything. Add the constraints (and `K extends keyof T`) so the bodies compile and the checks below the marker pass: `longest` needs a `length`, `getProperty` takes a real key of the object, `sumIds` needs items with a numeric `id`.",
          check: "types",
          starterErrors: ["TS2339","TS2536","TS2578"],
          starter: `function longest<T>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}

function getProperty<T, K>(obj: T, key: K) {
  return obj[key];
}

function sumIds<T>(items: readonly T[]): number {
  return items.reduce((total, item) => total + item.id, 0);
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const text = longest("ab", "abc");
type Text = Expect<Equal<typeof text, "ab" | "abc">>;
// @ts-expect-error numbers have no length
longest(1, 2);

const age = getProperty({ name: "Asha", age: 31 }, "age");
type Age = Expect<Equal<typeof age, number>>;
// @ts-expect-error "email" is not a key
getProperty({ name: "Asha" }, "email");

const total: number = sumIds([{ id: 1, label: "a" }, { id: 2, label: "b" }]);
// @ts-expect-error items need an id
sumIds([{ name: "x" }]);`,
          hints: [
            "`T extends { length: number }`.",
            "`K extends keyof T`; the return type `T[K]` is inferred, or write it out.",
            "`T extends { id: number }`.",
          ],
          solution: `function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}

function getProperty<T, K extends keyof T>(obj: T, key: K) {
  return obj[key];
}

function sumIds<T extends { id: number }>(items: readonly T[]): number {
  return items.reduce((total, item) => total + item.id, 0);
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const text = longest("ab", "abc");
type Text = Expect<Equal<typeof text, "ab" | "abc">>;
// @ts-expect-error numbers have no length
longest(1, 2);

const age = getProperty({ name: "Asha", age: 31 }, "age");
type Age = Expect<Equal<typeof age, number>>;
// @ts-expect-error "email" is not a key
getProperty({ name: "Asha" }, "email");

const total: number = sumIds([{ id: 1, label: "a" }, { id: 2, label: "b" }]);
// @ts-expect-error items need an id
sumIds([{ name: "x" }]);`,
          explain: "Without a constraint the body may not touch `.length` or `.id` (`TS2339`), and an unconstrained `K` cannot index `T` (`TS2536`). A constraint is a promise from the caller and a licence for the body. `T extends { length: number }` accepts strings, arrays and any object with a numeric `length`, while `longest(1, 2)` is rejected. Notice `longest(\"ab\", \"abc\")` returns the literal union, not `string`: `T` is inferred from both arguments.",
        },
        {
          id: "typed-stack",
          title: "Build a generic Stack",
          task: "Implement `Stack<T>` with `push(item)`, `pop()` (the top item or `undefined`), `peek()` (the top without removing it) and a `size` getter. Then run the demo. The `@ts-expect-error` proves a number cannot go on a `Stack<string>`.",
          starterErrors: ["TS2339"],
          starter: `class Stack<T> {
  private items: T[] = [];
  // TODO: push, pop, peek, size
}

const words = new Stack<string>();
words.push("go");
words.push("ts");
words.push("rust");
console.log(words.size, words.peek());
console.log(words.pop(), words.pop(), words.size);

// @ts-expect-error a Stack<string> only accepts strings
words.push(7);

const empty = new Stack<number>();
console.log(empty.pop(), empty.peek(), empty.size);`,
          expected: `3 rust
rust ts 1
undefined undefined 0`,
          hints: [
            "`push(item: T): void { this.items.push(item); }`",
            "`pop(): T | undefined { return this.items.pop(); }` and `peek(): T | undefined { return this.items[this.items.length - 1]; }`.",
            "`get size(): number { return this.items.length; }`: a getter is read as `stack.size`, with no parentheses.",
          ],
          solution: `class Stack<T> {
  private items: T[] = [];

  push(item: T): void {
    this.items.push(item);
  }

  pop(): T | undefined {
    return this.items.pop();
  }

  peek(): T | undefined {
    return this.items[this.items.length - 1];
  }

  get size(): number {
    return this.items.length;
  }
}

const words = new Stack<string>();
words.push("go");
words.push("ts");
words.push("rust");
console.log(words.size, words.peek());
console.log(words.pop(), words.pop(), words.size);

// @ts-expect-error a Stack<string> only accepts strings
words.push(7);

const empty = new Stack<number>();
console.log(empty.pop(), empty.peek(), empty.size);`,
          explain: "The class-level `T` is fixed per instance, so `Stack<string>` makes `push` and `pop` agree on the element type. `pop` and `peek` return `T | undefined`, because an empty stack has nothing to give: the type tells callers to handle that case. `private` is a compile-time-only modifier (erased), so this class runs under Node's type stripping. The rejected `push(7)` still executes at runtime, which is why compile errors must be fixed, not ignored.",
        },
        {
          id: "constrained-repository",
          title: "A Repository with constraints",
          task: "`Repository<T>` uses `entity.id` and a `findBy` that indexes with any string. Constrain `T` to entities with a numeric `id`, and type `findBy` so the key must be a real key of `T` and the value must match that key's type. The checks below the marker must compile unchanged.",
          check: "types",
          starterErrors: ["TS2339","TS7053","TS2578"],
          starter: `class Repository<T> {
  private byId = new Map<number, T>();

  save(entity: T): T {
    this.byId.set(entity.id, entity);
    return entity;
  }

  find(id: number): T | undefined {
    return this.byId.get(id);
  }

  all(): T[] {
    return Array.from(this.byId.values());
  }

  findBy(key: string, value: unknown): T[] {
    return this.all().filter((entity) => entity[key] === value);
  }
}

// ---- checks: do not edit ----
interface User {
  id: number;
  name: string;
  active: boolean;
}

const users = new Repository<User>();
users.save({ id: 1, name: "Asha", active: true });
const found: User | undefined = users.find(1);
const named: User[] = users.findBy("name", "Asha");
const active: User[] = users.findBy("active", true);

// @ts-expect-error entities need a numeric id
new Repository<{ name: string }>();
// @ts-expect-error "email" is not a key of User
users.findBy("email", "a@b.c");
// @ts-expect-error the value must match the key's type
users.findBy("id", "1");
// @ts-expect-error a User needs a name and active flag
users.save({ id: 2 });`,
          hints: [
            "`class Repository<T extends { id: number }>`.",
            "`findBy<K extends keyof T>(key: K, value: T[K]): T[]`: the second parameter's type depends on the first.",
          ],
          solution: `class Repository<T extends { id: number }> {
  private byId = new Map<number, T>();

  save(entity: T): T {
    this.byId.set(entity.id, entity);
    return entity;
  }

  find(id: number): T | undefined {
    return this.byId.get(id);
  }

  all(): T[] {
    return Array.from(this.byId.values());
  }

  findBy<K extends keyof T>(key: K, value: T[K]): T[] {
    return this.all().filter((entity) => entity[key] === value);
  }
}

// ---- checks: do not edit ----
interface User {
  id: number;
  name: string;
  active: boolean;
}

const users = new Repository<User>();
users.save({ id: 1, name: "Asha", active: true });
const found: User | undefined = users.find(1);
const named: User[] = users.findBy("name", "Asha");
const active: User[] = users.findBy("active", true);

// @ts-expect-error entities need a numeric id
new Repository<{ name: string }>();
// @ts-expect-error "email" is not a key of User
users.findBy("email", "a@b.c");
// @ts-expect-error the value must match the key's type
users.findBy("id", "1");
// @ts-expect-error a User needs a name and active flag
users.save({ id: 2 });`,
          explain: "Two constraints do the work. `T extends { id: number }` lets the class read `entity.id` and rejects `Repository<{ name: string }>`. On the method, a *method-level* type parameter `K extends keyof T` ties the value's type to the key: `findBy(\"id\", \"1\")` fails because `T[\"id\"]` is `number`. The unconstrained version indexes with a plain `string` (`TS7053`). Method generics are independent of class generics: the class one is fixed at construction, the method one is inferred per call.",
        },
        {
          id: "typed-collections",
          title: "pluck, indexBy and sortBy",
          task: "Implement three typed helpers: `pluck(items, key)` (the values of one property), `indexBy(items, key)` (a `Map` from each item's key value to the item) and `sortBy(items, key)` (a **new** array in ascending order; the property must be a string or number). The tests assert that bad keys, and `sortBy` on a non-sortable property, are compile errors.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export function pluck(items: readonly any[], key: string): any[] {
  return []; // TODO
}

export function indexBy(items: readonly any[], key: string): Map<any, any> {
  return new Map(); // TODO
}

export function sortBy(items: readonly any[], key: string): any[] {
  return []; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { pluck, indexBy, sortBy } from "./main.ts";

interface User {
  id: number;
  name: string;
  age: number;
  tags: string[];
}

const users: User[] = [
  { id: 3, name: "Meera", age: 29, tags: [] },
  { id: 1, name: "Asha", age: 31, tags: ["go"] },
  { id: 2, name: "Ravi", age: 24, tags: ["ts", "go"] },
];

test("pluck returns one property", () => {
  const names: string[] = pluck(users, "name");
  assert.deepEqual(names, ["Meera", "Asha", "Ravi"]);
});

test("indexBy builds a lookup", () => {
  const byId: Map<number, User> = indexBy(users, "id");
  assert.equal(byId.get(1)?.name, "Asha");
  assert.equal(byId.size, 3);
});

test("sortBy sorts ascending without mutating", () => {
  const byAge = sortBy(users, "age");
  assert.deepEqual(byAge.map((user) => user.age), [24, 29, 31]);
  const byName = sortBy(users, "name");
  assert.deepEqual(byName.map((user) => user.name), ["Asha", "Meera", "Ravi"]);
  assert.deepEqual(users.map((user) => user.id), [3, 1, 2]);
});

test("bad keys are compile errors", () => {
  // @ts-expect-error "email" is not a key of User
  pluck(users, "email");
  // @ts-expect-error tags is an array, not sortable
  sortBy(users, "tags");
  // @ts-expect-error the wrong key type
  const wrong: Map<string, User> = indexBy(users, "id");
  void wrong;
});`,
          hints: [
            "`pluck<T, K extends keyof T>(items: readonly T[], key: K): T[K][]` and `indexBy<T, K extends keyof T>(items: readonly T[], key: K): Map<T[K], T>`.",
            "For `sortBy`, constrain the item type by the key: `sortBy<K extends string, T extends Record<K, string | number>>(items: readonly T[], key: K): T[]`.",
            "Copy before sorting: `[...items].sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0))`.",
          ],
          solution: `export function pluck<T, K extends keyof T>(items: readonly T[], key: K): T[K][] {
  return items.map((item) => item[key]);
}

export function indexBy<T, K extends keyof T>(items: readonly T[], key: K): Map<T[K], T> {
  const index = new Map<T[K], T>();
  for (const item of items) {
    index.set(item[key], item);
  }
  return index;
}

export function sortBy<K extends string, T extends Record<K, string | number>>(items: readonly T[], key: K): T[] {
  return [...items].sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0));
}`,
          explain: "`pluck` and `indexBy` are the `keyof` pattern: the key parameter picks a property and `T[K]` is the type that property has, so `pluck(users, \"name\")` is `string[]`. `sortBy` needs more: it must be impossible to sort by `tags`, so instead of constraining `K` by `T`, the constraint goes the other way: `T extends Record<K, string | number>` says the items must have *that key* holding something comparable. Passing `\"tags\"` makes `T` fail that constraint. Spreading before `sort` avoids mutating the caller's array.",
        },
      ],
      interview: [
        { q: "What does `T extends { id: number }` mean, and what does the caller get back?", a: "`T` may be any type that is assignable to `{ id: number }`, so the body can use `.id`. The caller keeps their exact type: a function typed `<T extends { id: number }>(x: T): T` returns the full object type including extra properties, whereas `(x: { id: number }): { id: number }` would forget them." },
        { q: "Explain `getProperty<T, K extends keyof T>(obj: T, key: K): T[K]`.", a: "`keyof T` is the union of `T`'s property names, `K` is constrained to be one of them, and `T[K]` is the type of that property. Because `K` is inferred as the literal key, the return type is exactly that property's type, and an invalid key is a compile error. It is the building block for `pluck`, `Pick`, typed `get`/`set` APIs and event emitters." },
        { q: "How do class-level and method-level type parameters differ?", a: "A class type parameter is fixed when you construct the instance (`new Repository<User>()`) and shared by all members. A method type parameter is inferred separately at every call (`findBy<K extends keyof T>`), and may depend on the class's `T`. Static members cannot use the class's type parameters." },
        { q: "When is a generic the wrong tool?", a: "When the parameter appears only once, when a union parameter expresses the same thing more simply, or when the return type depends on the *value* of an argument (use overloads or a conditional type). Over-generic code makes error messages unreadable; keep application code concrete and put generic machinery in small, well-tested utilities." },
      ],
    },
    {
      id: "classes",
      title: "Classes",
      summary: "Typed fields, access modifiers vs real `#private`, abstract classes, `implements` vs `extends`, `override` and polymorphic `this`.",
      minutes: 35,
      theory: [
        { type: "p", text: "TypeScript classes are JavaScript classes plus types and a few compile-time modifiers. Every field is declared with a type, and with `strictPropertyInitialization` (part of `strict`) a field must be assigned in the constructor or have an initialiser, otherwise it is `TS2564`." },
        { type: "code", label: "fields, constructor, accessors", code: "class Account {\n  readonly id: number;              // assignable only in the constructor\n  balance = 0;                      // initialiser: type inferred as number\n  #pin: string;                     // runtime-private (a JavaScript feature)\n  static count = 0;                 // belongs to the class, not instances\n\n  constructor(id: number, pin: string) {\n    this.id = id;\n    this.#pin = pin;\n    Account.count++;\n  }\n\n  get label(): string { return \"acct-\" + this.id; }       // accessor: read as account.label\n  set deposit(amount: number) { this.balance += amount; } // setter: assign with account.deposit = 5\n  verify(pin: string): boolean { return pin === this.#pin; }\n}" },
        { type: "h", text: "private vs #private" },
        { type: "list", items: [
          "`public` (default), `protected` (class and subclasses) and `private` (class only) are **compile-time only**: the property exists on the object, and `account[\"balance\"]` or plain JavaScript can read it.",
          "`#field` is **true privacy** enforced by the JavaScript engine: it is not a property at all and cannot be reached from outside, even by JS callers or reflection. It costs nothing in TypeScript and is erasable.",
          "`readonly` is compile-time only too, but combined with `#` or an immutable design it is a solid contract. Use `private` for \"internal detail\", `#` when the secret must really stay secret.",
        ] },
        { type: "warn", text: "**Parameter properties** (`constructor(private readonly id: number) {}`), `enum` and `namespace` need the compiler to *generate* code. Node's type stripping cannot run them (`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`), and `erasableSyntaxOnly` forbids them. Assign fields explicitly in the constructor if you want your code to run with `node file.ts`. The runnable examples here do; the challenges that use parameter properties are check-only." },
        { type: "h", text: "abstract, extends, implements, override" },
        { type: "p", text: "`extends` inherits **implementation**: one base class, runtime prototype chain. `implements` only **checks** that a class has the members of an interface (or another class's shape); it generates no code and a class may implement many. An `abstract` class cannot be instantiated and may declare `abstract` members that subclasses must implement. `override` marks a member as replacing a base member and the compiler errors if there is none (turn on `noImplicitOverride` to require it)." },
        { type: "code", label: "abstract and implements", code: "interface Describable { describe(): string }\n\nabstract class Shape implements Describable {\n  abstract area(): number;                          // no body: subclasses must provide it\n  describe(): string { return \"area \" + this.area(); }   // shared behaviour\n}\n\nclass Square extends Shape {\n  constructor(private side: number) { super(); }    // parameter property (not erasable)\n  override area(): number { return this.side ** 2; }\n}\n// new Shape();                    // error: cannot create an instance of an abstract class" },
        { type: "h", text: "Structural typing of classes, and this types" },
        { type: "p", text: "Classes are compared by **shape**, like everything else: two unrelated classes with the same public members are interchangeable. The exception is classes with `private` or `protected` members, which become *nominal*: only the declaring class (and subclasses) match. The special type `this` refers to the type of the current instance, so a method returning `this` keeps working for subclasses: that is what makes fluent chains like a query builder type-check." },
        { type: "code", label: "polymorphic this", code: "class Query {\n  protected parts: string[] = [];\n  where(condition: string): this {          // returns the *subclass* type when called on one\n    this.parts.push(condition);\n    return this;\n  }\n}\nclass UserQuery extends Query {\n  active(): this { return this.where(\"active = true\"); }\n}\nnew UserQuery().where(\"age > 18\").active();   // still a UserQuery, so .active() exists" },
        { type: "tip", text: "Prefer composition and interfaces over deep inheritance. In application code, a small interface plus a few classes that implement it is easier to test (swap in a fake) than a hierarchy. Keep `abstract` classes for genuine template-method designs where shared behaviour calls abstract steps." },
      ],
      example: {
        title: "Abstract class, override, #private, static and polymorphic this",
        code: `interface Describable {
  describe(): string;
}

abstract class Employee implements Describable {
  static headcount = 0;
  readonly name: string;

  constructor(name: string) {
    this.name = name;
    Employee.headcount++;
  }

  abstract pay(): number;

  describe(): string {
    return this.name + " earns " + this.pay();
  }
}

class Salaried extends Employee {
  #annual: number;

  constructor(name: string, annual: number) {
    super(name);
    this.#annual = annual;
  }

  override pay(): number {
    return this.#annual / 12;
  }
}

class Hourly extends Employee {
  hours = 0;
  rate: number;

  constructor(name: string, rate: number) {
    super(name);
    this.rate = rate;
  }

  override pay(): number {
    return this.hours * this.rate;
  }

  log(hours: number): this {
    this.hours += hours;
    return this;
  }
}

class Query {
  protected parts: string[] = [];
  where(condition: string): this {
    this.parts.push(condition);
    return this;
  }
  build(): string {
    return this.parts.join(" AND ");
  }
}
class UserQuery extends Query {
  active(): this {
    return this.where("active");
  }
}

const staff: Employee[] = [new Salaried("Asha", 120000), new Hourly("Ravi", 50).log(8).log(4)];
for (const person of staff) console.log(person.describe());
console.log(Employee.headcount, "staff");
console.log(new UserQuery().where("age > 18").active().build());
// @ts-expect-error Employee is abstract
new Employee("x");`,
        output: `Asha earns 10000
Ravi earns 600
2 staff
age > 18 AND active`,
        notes: [
          "The rejected `new Employee(\"x\")` still runs: `abstract` is a compile-time rule, so a JavaScript caller could instantiate it. The `Employee.headcount` printed before it shows 2, because that line comes first.",
          "`.log(8).log(4)` chains because `log` returns `this`; `new UserQuery().where(...)` returns a `UserQuery`, so `.active()` is available. If `where` returned `Query`, the chain would fail to compile.",
        ],
      },
      challenges: [
        {
          id: "fix-account-class",
          title: "Make the class compile",
          task: "`Account` has three problems: `balance` is never initialised, `reset` assigns to a `readonly` field, and the caller reads a `private` member. Fix them: start `balance` at 0, make `reset` set `balance` back to 0 instead of touching `id`, and add a `verify(pin)` method that the caller uses instead of `account.pin`.",
          check: "types",
          starterErrors: ["TS2564","TS2540","TS2341"],
          starter: `class Account {
  readonly id: number;
  balance: number;
  private pin: string;

  constructor(id: number, pin: string) {
    this.id = id;
    this.pin = pin;
  }

  deposit(amount: number): void {
    this.balance += amount;
  }

  reset(): void {
    this.id = 0;
  }
}

const account = new Account(1, "1234");
console.log(account.pin === "1234");`,
          hints: [
            "A field initialiser (`balance = 0;`) satisfies `strictPropertyInitialization`.",
            "`reset(): void { this.balance = 0; }`.",
            "Inside the class `this.pin` is fine: `verify(pin: string): boolean { return pin === this.pin; }`, and the caller prints `account.verify(\"1234\")`.",
          ],
          solution: `class Account {
  readonly id: number;
  balance = 0;
  private pin: string;

  constructor(id: number, pin: string) {
    this.id = id;
    this.pin = pin;
  }

  deposit(amount: number): void {
    this.balance += amount;
  }

  reset(): void {
    this.balance = 0;
  }

  verify(pin: string): boolean {
    return pin === this.pin;
  }
}

const account = new Account(1, "1234");
console.log(account.verify("1234"));`,
          explain: "`TS2564` means a property is declared but not definitely assigned (the type says `number`, but at construction it would be `undefined`). `TS2540` is `readonly` outside the constructor, and `TS2341` is a `private` member used from outside. The fixes keep the encapsulation: expose behaviour (`verify`) instead of the secret. Remember `private` would not stop a JavaScript caller; `#pin` would.",
        },
        {
          id: "payroll",
          title: "Abstract base, two subclasses",
          task: "Finish the payroll: `Salaried` (name, annual salary; pays annual / 12) and `Hourly` (name, rate; pays hours worked times rate; has `log(hours)` returning `this` for chaining). Both extend the abstract `Employee`, use `override`, and assign fields explicitly (no parameter properties, so Node can run it). Then run it.",
          starterErrors: ["TS2304"],
          starter: `abstract class Employee {
  static headcount = 0;
  readonly name: string;

  constructor(name: string) {
    this.name = name;
    Employee.headcount++;
  }

  abstract pay(): number;

  describe(): string {
    return this.name + " earns " + this.pay();
  }
}

// TODO: class Salaried
// TODO: class Hourly

const staff: Employee[] = [new Salaried("Asha", 120000), new Hourly("Ravi", 50).log(8).log(4)];
for (const person of staff) console.log(person.describe());
console.log(Employee.headcount, "staff");`,
          expected: `Asha earns 10000
Ravi earns 600
2 staff`,
          hints: [
            "`class Salaried extends Employee { annual: number; constructor(name: string, annual: number) { super(name); this.annual = annual; } override pay(): number { ... } }`",
            "`Hourly` keeps `hours = 0` and a `rate`; `log(hours: number): this { this.hours += hours; return this; }`.",
            "`super(name)` must run before you touch `this` in a derived constructor.",
          ],
          solution: `abstract class Employee {
  static headcount = 0;
  readonly name: string;

  constructor(name: string) {
    this.name = name;
    Employee.headcount++;
  }

  abstract pay(): number;

  describe(): string {
    return this.name + " earns " + this.pay();
  }
}

class Salaried extends Employee {
  annual: number;

  constructor(name: string, annual: number) {
    super(name);
    this.annual = annual;
  }

  override pay(): number {
    return this.annual / 12;
  }
}

class Hourly extends Employee {
  hours = 0;
  rate: number;

  constructor(name: string, rate: number) {
    super(name);
    this.rate = rate;
  }

  override pay(): number {
    return this.hours * this.rate;
  }

  log(hours: number): this {
    this.hours += hours;
    return this;
  }
}

const staff: Employee[] = [new Salaried("Asha", 120000), new Hourly("Ravi", 50).log(8).log(4)];
for (const person of staff) console.log(person.describe());
console.log(Employee.headcount, "staff");`,
          explain: "The abstract method forces every subclass to define `pay`, while `describe` is shared behaviour that calls it (the *template method* pattern). `override` documents the intent and the compiler checks the base member exists. The array is typed `Employee[]`, yet each call dispatches to the subclass at runtime. The return type `this` on `log` keeps the chain typed as `Hourly`, so it can be assigned back into the `Employee[]`.",
        },
        {
          id: "parameter-properties",
          title: "Parameter properties and implements",
          task: "Write `FixedClock` so that it `implements Clock` and keeps its `time` as a `private readonly` **parameter property**, and `Point` with `public readonly` parameter properties `x` and `y`. The checks must compile unchanged. This challenge is check-only because Node cannot run parameter properties.",
          check: "types",
          starterErrors: ["TS2741","TS2554","TS2339"],
          starter: `interface Clock {
  now(): number;
}

class FixedClock {} // TODO

class Point {} // TODO

// ---- checks: do not edit ----
const clock: Clock = new FixedClock(1700000000000);
const timestamp: number = clock.now();
// @ts-expect-error time is private
new FixedClock(5).time;

const point = new Point(1, 2);
const sum: number = point.x + point.y;
// @ts-expect-error x is readonly
point.x = 10;

// @ts-expect-error a Clock must have now()
class Broken implements Clock {}

class Meters { private unit = "m"; }
class Feet { private unit = "m"; }
// @ts-expect-error private members make classes nominal
const length: Meters = new Feet();`,
          hints: [
            "`class FixedClock implements Clock { constructor(private readonly time: number) {} now(): number { return this.time; } }`",
            "`class Point { constructor(public readonly x: number, public readonly y: number) {} }`",
          ],
          solution: `interface Clock {
  now(): number;
}

class FixedClock implements Clock {
  constructor(private readonly time: number) {}

  now(): number {
    return this.time;
  }
}

class Point {
  constructor(
    public readonly x: number,
    public readonly y: number,
  ) {}
}

// ---- checks: do not edit ----
const clock: Clock = new FixedClock(1700000000000);
const timestamp: number = clock.now();
// @ts-expect-error time is private
new FixedClock(5).time;

const point = new Point(1, 2);
const sum: number = point.x + point.y;
// @ts-expect-error x is readonly
point.x = 10;

// @ts-expect-error a Clock must have now()
class Broken implements Clock {}

class Meters { private unit = "m"; }
class Feet { private unit = "m"; }
// @ts-expect-error private members make classes nominal
const length: Meters = new Feet();`,
          explain: "A parameter property declares the field, the constructor parameter and the assignment in one go: `constructor(private readonly time: number) {}` is shorthand for a field, a parameter and `this.time = time`. It needs code generation, so it fails under Node's type stripping and `erasableSyntaxOnly`; many codebases still use it with a compiler or bundler. `implements` is purely a check (the class *could* be used as a `Clock` anyway, by structure), and `Meters`/`Feet` show that `private` members turn structural typing into nominal typing.",
        },
        {
          id: "logger-hierarchy",
          title: "An abstract Logger",
          task: "Export an abstract `Logger` with a constructor taking a minimum `Level` (default `\"info\"`), the methods `info`, `warn` and `error` (each takes a message, writes `[LEVEL] message` only when its level is at or above the minimum, and returns `this`), and a `protected abstract write(line)`. Export `MemoryLogger` which stores lines in a public `readonly lines: string[]`. The tests check the compile-time rules too.",
          check: "test",
          starterErrors: ["TS2339","TS2554"],
          starter: `export type Level = "info" | "warn" | "error";

export abstract class Logger {
  // TODO
}

export class MemoryLogger extends Logger {
  // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Logger, MemoryLogger } from "./main.ts";

test("writes formatted lines and chains", () => {
  const logger = new MemoryLogger();
  const returned = logger.info("started").warn("slow").error("failed");
  assert.equal(returned, logger);
  assert.deepEqual(logger.lines, ["[INFO] started", "[WARN] slow", "[ERROR] failed"]);
});

test("filters below the minimum level", () => {
  const logger = new MemoryLogger("warn");
  logger.info("hidden").warn("shown").error("shown too");
  assert.deepEqual(logger.lines, ["[WARN] shown", "[ERROR] shown too"]);
});

test("it is a Logger", () => {
  const logger: Logger = new MemoryLogger();
  assert.ok(logger instanceof Logger);
});

test("compile-time rules", () => {
  // @ts-expect-error Logger is abstract
  new Logger();
  const logger = new MemoryLogger();
  // @ts-expect-error write is protected
  logger.write("x");
  // @ts-expect-error lines is readonly
  logger.lines = [];
  // @ts-expect-error unknown level
  new MemoryLogger("debug");
});`,
          hints: [
            "A rank table keeps the comparison simple: `const RANK: Record<Level, number> = { info: 0, warn: 1, error: 2 };`.",
            "Put the shared logic in a `private log(level: Level, message: string): this` that calls `this.write(...)`, and let `info`/`warn`/`error` call it.",
            "In `MemoryLogger`: `readonly lines: string[] = [];` and `protected override write(line: string): void { this.lines.push(line); }`. Store `minLevel` with an explicit field assignment.",
          ],
          solution: `export type Level = "info" | "warn" | "error";

const RANK: Record<Level, number> = { info: 0, warn: 1, error: 2 };

export abstract class Logger {
  private readonly minLevel: Level;

  constructor(minLevel: Level = "info") {
    this.minLevel = minLevel;
  }

  protected abstract write(line: string): void;

  private log(level: Level, message: string): this {
    if (RANK[level] >= RANK[this.minLevel]) {
      this.write("[" + level.toUpperCase() + "] " + message);
    }
    return this;
  }

  info(message: string): this {
    return this.log("info", message);
  }

  warn(message: string): this {
    return this.log("warn", message);
  }

  error(message: string): this {
    return this.log("error", message);
  }
}

export class MemoryLogger extends Logger {
  readonly lines: string[] = [];

  protected override write(line: string): void {
    this.lines.push(line);
  }
}`,
          explain: "The base class owns the policy (level filtering and formatting) and delegates the one varying step, `write`, to subclasses through a `protected abstract` method: callers cannot invoke it, and a subclass that forgets it does not compile. Returning `this` from each method lets calls chain and keeps the subclass type. `readonly lines` is exposed for reading (and for tests), but cannot be replaced. Swapping `MemoryLogger` for a file or console logger needs no change to the callers, which is what makes this design easy to test.",
        },
      ],
      interview: [
        { q: "What is the difference between `private` and `#private`?", a: "`private` is a TypeScript compile-time check: the property still exists at runtime and plain JavaScript (or `obj[\"x\"]`) can read it. `#x` is a JavaScript language feature: a truly private slot that cannot be accessed from outside the class at all, and that does not appear in `Object.keys` or `JSON.stringify`. Use `#` when the privacy has to hold at runtime; `private` is documentation enforced by the compiler." },
        { q: "`extends` versus `implements`?", a: "`extends` inherits implementation from a single base class and sets up the prototype chain at runtime. `implements` generates nothing: it only makes the compiler verify that the class has the members of one or more interfaces. Because typing is structural, a class need not declare `implements` to be usable as that interface; the clause just catches mistakes early." },
        { q: "Why do parameter properties matter beyond style?", a: "They are not *erasable* syntax: `constructor(private x: number)` needs the compiler to emit the field and assignment. Runtimes that only strip types (Node's `--experimental-strip-types`, now default, Deno without transform, `erasableSyntaxOnly`) reject them, as they do `enum` and `namespace`. If you target type stripping, declare the field and assign it by hand." },
        { q: "When would you use an abstract class instead of an interface?", a: "When subclasses should share implementation or a fixed algorithm with variable steps (template method), or when you need runtime identity (`instanceof`). If you only need a contract, an interface is lighter: it is erased, a class can implement several, and fakes in tests need no inheritance." },
      ],
    },
    {
      id: "modules-declarations",
      title: "Modules, declarations & augmentation",
      summary: "Type-only imports, NodeNext resolution, ambient declarations, `.d.ts` files, augmenting other people's types, and `unique symbol` brands.",
      minutes: 35,
      theory: [
        { type: "p", text: "Everything so far lived in one file. Real projects are many files plus libraries you did not write, some with no types at all. This lesson is how TypeScript talks about code it cannot see: other modules, the runtime environment, and untyped JavaScript." },
        { type: "h", text: "import type, export type and why they exist" },
        { type: "p", text: "Types do not exist at runtime, so an import that is only used as a type must disappear. The compiler normally works that out by looking at the other file, but a tool that compiles **one file at a time** (esbuild, Babel, swc, and Node's type stripping) cannot see the other file. `import type { X }` and `export type { X }` say explicitly \"this is erased\". Inline works too: `import { createServer, type RequestListener } from \"node:http\"`." },
        { type: "code", label: "type-only imports", code: "import type { Config } from \"./config.ts\";               // erased completely\nimport { loadConfig, type Options } from \"./config.ts\";    // loadConfig stays, Options is erased\nexport type { Config };                                    // re-export a type: needs \"export type\"\n\n// tsconfig flags that enforce this:\n//   isolatedModules        every file must be compilable alone (no const enums across files, no bare type re-exports)\n//   verbatimModuleSyntax   imports and exports are emitted exactly as written; a type imported without \"type\" is an error\n//   erasableSyntaxOnly     forbid enum, namespace, parameter properties: syntax that is not simply erased" },
        { type: "warn", text: "Under Node's type stripping, `import { Config } from \"./config.ts\"` where `Config` is only a type is a **runtime** `SyntaxError: The requested module does not provide an export named 'Config'`, because nothing is there once the type is erased. This is the most common first error when moving to `node main.ts`; `verbatimModuleSyntax` catches it at compile time." },
        { type: "h", text: "Module resolution with NodeNext" },
        { type: "list", items: [
          "`module` and `moduleResolution: \"NodeNext\"` make TypeScript follow Node's real rules. A file is ESM if its nearest `package.json` has `\"type\": \"module\"` (or it is `.mts`), CommonJS otherwise (`.cts`).",
          "In ESM, **relative imports must include the file extension**: `./util.js` when TypeScript compiles to JavaScript (you write the output name), or `./util.ts` when the file runs directly under Node (needs `allowImportingTsExtensions` with `noEmit`, or `rewriteRelativeImportExtensions`). No extension is an error, and so is a bare directory import.",
          "Package imports follow the package's `exports` map. A package with no types gives `TS7016` (\"could not find a declaration file\").",
          "`import x = require(\"x\")` and `export =` are CommonJS-era syntax and are not erasable.",
        ] },
        { type: "h", text: "Ambient declarations and .d.ts files" },
        { type: "p", text: "`declare` tells the compiler \"this exists at runtime, trust me\" without emitting anything. A **`.d.ts` file** contains only declarations (no implementations) and is how libraries ship their types and how you describe globals injected by a bundler or runtime." },
        { type: "code", label: "ambient declarations", code: "declare const BUILD_VERSION: string;                 // injected by the bundler\ndeclare function track(event: string): void;           // provided by a <script> tag\n\ndeclare module \"legacy-slugify\" {                      // an untyped JS package, typed by hand\n  export default function slugify(text: string, options?: { lower?: boolean }): string;\n}\ndeclare module \"untyped-lib\";                          // shorthand: everything is any (a stopgap)\ndeclare module \"*.svg\" {                               // wildcard for asset imports\n  const url: string;\n  export default url;\n}" },
        { type: "tip", text: "Put hand-written declarations in a file like `types/legacy-slugify.d.ts` with **no top-level import or export** (so it is a global script, which is what makes `declare module \"x\"` an ambient declaration rather than an augmentation). Check `@types/x` on npm first: `npm i -D @types/express` is usually all you need." },
        { type: "h", text: "Augmentation: extending types you do not own" },
        { type: "p", text: "Interfaces merge, and that works across files and packages. In a file that **is a module** (it has an import or export), `declare module \"pkg\" { interface Foo { ... } }` **augments** that module, and `declare global { ... }` augments the global scope. This is how you add `req.user` to Express's `Request`, a field to `process.env`, or a global that a script defines." },
        { type: "code", label: "augmentation", code: "import type { IncomingMessage } from \"node:http\";\n\ndeclare module \"node:http\" {                           // module augmentation: merges into the real interface\n  interface IncomingMessage { user?: { id: number } }\n}\n\ndeclare global {                                       // global augmentation: file must be a module\n  var __APP_ENV__: \"dev\" | \"prod\";\n  interface Array<T> { last(): T | undefined }\n}" },
        { type: "h", text: "unique symbol: branded types" },
        { type: "p", text: "A `unique symbol` is a symbol type that is different from every other one, declared with `const`. Used as a property key in an intersection it *brands* a primitive, making structurally identical types incompatible: a `UserId` is a number, but a bare number or an `OrderId` is not a `UserId`. The brand exists only in the types; nothing is added at runtime." },
        { type: "code", label: "brands", code: "declare const userBrand: unique symbol;\ntype UserId = number & { readonly [userBrand]: true };\n\nfunction toUserId(n: number): UserId {\n  if (!Number.isInteger(n) || n <= 0) throw new RangeError(\"bad id\");\n  return n as UserId;                  // the one place the assertion is justified: we just validated it\n}" },
      ],
      example: {
        title: "import type, a declared global and a branded id",
        code: `import { STATUS_CODES } from "node:http";
import type { RequestListener } from "node:http";

declare global {
  var __BUILD__: string;
}
globalThis.__BUILD__ = "1.4.2";

declare const userBrand: unique symbol;
type UserId = number & { readonly [userBrand]: true };

function toUserId(n: number): UserId {
  if (!Number.isInteger(n) || n <= 0) throw new RangeError("bad id");
  return n as UserId;
}

function loadUser(id: UserId): string {
  return "user#" + id;
}

const listener: RequestListener = (req, res) => {
  res.end(STATUS_CODES[200]);
};

console.log(typeof listener, globalThis.__BUILD__, loadUser(toUserId(7)));
// @ts-expect-error a plain number is not a UserId
console.log(loadUser(8));`,
        output: `function 1.4.2 user#7
user#8`,
        notes: [
          "`RequestListener` is a type, so it is imported with `import type` and disappears when Node strips the types. Importing it in the normal `import { ... }` line would crash at runtime under type stripping.",
          "`declare const userBrand: unique symbol` and `declare global` emit no code. The rejected `loadUser(8)` still prints `user#8`: the brand protects callers at compile time only.",
        ],
      },
      challenges: [
        {
          id: "type-only-imports",
          title: "Imports that survive type stripping",
          task: "This module type-checks with the default settings, yet crashes when Node runs it: `RequestListener` and `OutgoingHttpHeaders` are only types, but they are imported (and one re-exported) like values, so after Node erases the types the names are gone. Fix the import and the re-export without changing anything else.",
          check: "test",
          starter: `import { STATUS_CODES, RequestListener, OutgoingHttpHeaders } from "node:http";

export { OutgoingHttpHeaders };

export interface Route {
  path: string;
  headers: OutgoingHttpHeaders;
  handler: RequestListener;
}

export function route(path: string, handler: RequestListener, headers: OutgoingHttpHeaders = {}): Route {
  return { path, headers, handler };
}

export function statusText(code: number): string {
  return STATUS_CODES[code] ?? "Unknown";
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { route, statusText } from "./main.ts";
import type { Route, OutgoingHttpHeaders } from "./main.ts";

test("builds a route", () => {
  const headers: OutgoingHttpHeaders = { "content-type": "text/plain" };
  const made: Route = route("/health", (req, res) => { res.end("ok"); }, headers);
  assert.equal(made.path, "/health");
  assert.equal(made.headers["content-type"], "text/plain");
  assert.equal(typeof made.handler, "function");
});

test("looks up status text", () => {
  assert.equal(statusText(404), "Not Found");
  assert.equal(statusText(799), "Unknown");
});`,
          hints: [
            "Run the tests and read the error: the module \"does not provide an export named\" one of the types.",
            "Mark type-only names inline: `import { STATUS_CODES, type RequestListener, type OutgoingHttpHeaders } from \"node:http\";`.",
            "Re-exporting a type needs `export type { OutgoingHttpHeaders };`. Turning on `verbatimModuleSyntax` in the tsconfig would have reported both mistakes at compile time.",
          ],
          solution: `import { STATUS_CODES, type RequestListener, type OutgoingHttpHeaders } from "node:http";

export type { OutgoingHttpHeaders };

export interface Route {
  path: string;
  headers: OutgoingHttpHeaders;
  handler: RequestListener;
}

export function route(path: string, handler: RequestListener, headers: OutgoingHttpHeaders = {}): Route {
  return { path, headers, handler };
}

export function statusText(code: number): string {
  return STATUS_CODES[code] ?? "Unknown";
}`,
          explain: "`tsc` is happy with the original because it can see that those names are types and drops them when emitting. Node's type stripping works on one file at a time and cannot tell: it only erases what is explicitly marked as a type, so the plain `import { RequestListener }` and `export { OutgoingHttpHeaders }` survive and fail with \"does not provide an export named ...\". `type` modifiers (or `import type`/`export type`) make the intent explicit. With `verbatimModuleSyntax: true` the compiler enforces it: unmarked type imports become `TS1484` and plain type re-exports `TS1205`.",
        },
        {
          id: "ambient-declarations",
          title: "Declare what the compiler cannot see",
          task: "Write the ambient declarations the checks rely on: a global `BUILD_VERSION` string, a global `track(event, data?)` function, a typed module `legacy-slugify` whose default export is `slugify(text, options?)` with a `lower` boolean option, and a wildcard `*.svg` module whose default export is a string. This challenge sets `moduleDetection: \"legacy\"` so the file is a **global script**, like a real `.d.ts` file with no top-level import or export.",
          check: "types",
          starterErrors: ["TS2304","TS2307","TS2578"],
          compilerOptions: {"moduleDetection":"legacy"},
          starter: `// TODO: declare const BUILD_VERSION
// TODO: declare function track
// TODO: declare module "legacy-slugify"
// TODO: declare module "*.svg"

// ---- checks: do not edit ----
const version: string = BUILD_VERSION;
track("click");
track("click", { id: 1 });
// @ts-expect-error the event name must be a string
track(5);

declare const slugLib: typeof import("legacy-slugify");
const slug: string = slugLib.default("Hello World", { lower: true });
// @ts-expect-error options are typed: "lowr" is a typo
slugLib.default("x", { lowr: true });

declare const logo: typeof import("./logo.svg");
const logoUrl: string = logo.default;`,
          hints: [
            "`declare const BUILD_VERSION: string;` and `declare function track(event: string, data?: Record<string, unknown>): void;`.",
            "`declare module \"legacy-slugify\" { export default function slugify(text: string, options?: { lower?: boolean }): string; }`.",
            "`declare module \"*.svg\" { const url: string; export default url; }`.",
          ],
          solution: `declare const BUILD_VERSION: string;
declare function track(event: string, data?: Record<string, unknown>): void;

declare module "legacy-slugify" {
  export default function slugify(text: string, options?: { lower?: boolean }): string;
}

declare module "*.svg" {
  const url: string;
  export default url;
}

// ---- checks: do not edit ----
const version: string = BUILD_VERSION;
track("click");
track("click", { id: 1 });
// @ts-expect-error the event name must be a string
track(5);

declare const slugLib: typeof import("legacy-slugify");
const slug: string = slugLib.default("Hello World", { lower: true });
// @ts-expect-error options are typed: "lowr" is a typo
slugLib.default("x", { lowr: true });

declare const logo: typeof import("./logo.svg");
const logoUrl: string = logo.default;`,
          explain: "Each `declare` states a fact about the runtime that the compiler cannot verify: it is a promise, so keep declarations small and accurate. Because the file has no top-level `import`/`export` it is a global script, which is what turns `declare module \"x\"` into a standalone ambient module declaration. In a module file the same syntax is an *augmentation* and the target must already exist (`TS2664`). The wildcard module is how bundlers' asset imports (`import logo from \"./logo.svg\"`) get a type.",
        },
        {
          id: "augment-module-and-global",
          title: "Augment a module and the global scope",
          task: "Add the missing augmentations so the checks compile: in the module `node:http`, `IncomingMessage` gets an optional `user` of type `AuthUser`; in the global scope, declare `var __APP__` with an `env` of `\"dev\" | \"prod\"`, and add a `last()` method to `Array<T>` returning `T | undefined`.",
          check: "types",
          starterErrors: ["TS2339","TS7017"],
          starter: `import type { IncomingMessage } from "node:http";

export interface AuthUser {
  id: number;
  name: string;
}

// TODO: module augmentation for "node:http"
// TODO: global augmentation

// ---- checks: do not edit ----
export function whoAmI(req: IncomingMessage): string {
  return req.user?.name ?? "anonymous";
}

const env: "dev" | "prod" = globalThis.__APP__.env;
const lastItem: number | undefined = [1, 2, 3].last();

// @ts-expect-error env is a union of two strings
globalThis.__APP__.env = "staging";

declare const req: IncomingMessage;
// @ts-expect-error the user id is a number
const wrongId: string = req.user!.id;`,
          hints: [
            "`declare module \"node:http\" { interface IncomingMessage { user?: AuthUser } }`: an interface with the same name merges.",
            "`declare global { var __APP__: { env: \"dev\" | \"prod\" }; interface Array<T> { last(): T | undefined } }`. Use `var`, not `let` or `const`, to add a property to `globalThis`.",
          ],
          solution: `import type { IncomingMessage } from "node:http";

export interface AuthUser {
  id: number;
  name: string;
}

declare module "node:http" {
  interface IncomingMessage {
    user?: AuthUser;
  }
}

declare global {
  var __APP__: { env: "dev" | "prod" };
  interface Array<T> {
    last(): T | undefined;
  }
}

// ---- checks: do not edit ----
export function whoAmI(req: IncomingMessage): string {
  return req.user?.name ?? "anonymous";
}

const env: "dev" | "prod" = globalThis.__APP__.env;
const lastItem: number | undefined = [1, 2, 3].last();

// @ts-expect-error env is a union of two strings
globalThis.__APP__.env = "staging";

declare const req: IncomingMessage;
// @ts-expect-error the user id is a number
const wrongId: string = req.user!.id;`,
          explain: "Augmentation works because interfaces merge by name across declarations, including across packages. The file is a module (it has an `export`), which is required for both forms: `declare module \"node:http\"` then augments the real module instead of declaring a new one, and `declare global` is only allowed in modules. Only `var` adds a property to `globalThis`. Augmenting is a promise like any `declare`: you must also make the field exist at runtime (a middleware that sets `req.user`).",
        },
        {
          id: "branded-ids",
          title: "Brand two kinds of id",
          task: "`UserId` and `OrderId` are both just numbers, so one can be passed for the other. Brand each one with its own `unique symbol` so the checks compile: the `to...Id` functions create them (with the one justified assertion), a plain number is rejected, an `OrderId` is not a `UserId`, and a branded id is still usable as a `number`.",
          check: "types",
          starterErrors: ["TS2578"],
          starter: `type UserId = number; // TODO
type OrderId = number; // TODO

function toUserId(n: number): UserId {
  return n;
}

function toOrderId(n: number): OrderId {
  return n;
}

// ---- checks: do not edit ----
function loadUser(id: UserId): string {
  return "user " + id;
}

const userId = toUserId(1);
const orderId = toOrderId(2);
loadUser(userId);
// @ts-expect-error an OrderId is not a UserId
loadUser(orderId);
// @ts-expect-error a plain number is not a UserId
loadUser(5);

const asNumber: number = userId;
const next: number = userId + 1;`,
          hints: [
            "`declare const userBrand: unique symbol;` and `type UserId = number & { readonly [userBrand]: true };` Repeat with a second symbol for orders.",
            "The factories now need a cast, because a plain number is not branded: `return n as UserId;`.",
          ],
          solution: `declare const userBrand: unique symbol;
declare const orderBrand: unique symbol;

type UserId = number & { readonly [userBrand]: true };
type OrderId = number & { readonly [orderBrand]: true };

function toUserId(n: number): UserId {
  return n as UserId;
}

function toOrderId(n: number): OrderId {
  return n as OrderId;
}

// ---- checks: do not edit ----
function loadUser(id: UserId): string {
  return "user " + id;
}

const userId = toUserId(1);
const orderId = toOrderId(2);
loadUser(userId);
// @ts-expect-error an OrderId is not a UserId
loadUser(orderId);
// @ts-expect-error a plain number is not a UserId
loadUser(5);

const asNumber: number = userId;
const next: number = userId + 1;`,
          explain: "A `unique symbol` is a type that equals only itself, so `{ [userBrand]: true }` and `{ [orderBrand]: true }` are incompatible even though both ids are numbers underneath. Because the intersection still includes `number`, arithmetic and passing to a `number` parameter keep working. The brand is erased: there is no extra property at runtime, which is why the factory's assertion is the one honest place to validate (check it is a positive integer there). It is the standard fix for \"all my ids are numbers\" bugs.",
        },
        {
          id: "typed-env",
          title: "A typed environment loader",
          task: "Augment `NodeJS.ProcessEnv` so `NODE_ENV` may only be `\"development\"` or `\"production\"` (and `PORT`, `DEBUG` are optional strings), export the type `Env` shown, and implement `loadEnv(source = process.env)`: `port` from `PORT` (default 3000, must be an integer from 1 to 65535, else throw `invalid PORT`), `mode` from `NODE_ENV` (default `development`, anything else throws `invalid NODE_ENV`), `debug` is true only when `DEBUG` is `\"1\"` or `\"true\"`.",
          check: "test",
          starterErrors: ["TS2578","TS2322"],
          starter: `export type Env = {
  port: number;
  mode: "development" | "production";
  debug: boolean;
};

// TODO: declare global { namespace NodeJS { interface ProcessEnv { ... } } }

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  return { port: 0, mode: "development", debug: false }; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { loadEnv } from "./main.ts";
import type { Env } from "./main.ts";

test("defaults", () => {
  const env: Env = loadEnv({});
  assert.deepEqual(env, { port: 3000, mode: "development", debug: false });
});

test("reads values", () => {
  assert.deepEqual(loadEnv({ PORT: "8080", NODE_ENV: "production", DEBUG: "true" }), {
    port: 8080,
    mode: "production",
    debug: true,
  });
  assert.equal(loadEnv({ DEBUG: "1" }).debug, true);
  assert.equal(loadEnv({ DEBUG: "0" }).debug, false);
});

test("rejects invalid values", () => {
  assert.throws(() => loadEnv({ PORT: "abc" }), /invalid PORT/);
  assert.throws(() => loadEnv({ PORT: "0" }), /invalid PORT/);
  assert.throws(() => loadEnv({ PORT: "70000" }), /invalid PORT/);
  assert.throws(() => loadEnv({ PORT: "80.5" }), /invalid PORT/);
  assert.throws(
    // @ts-expect-error the augmented type only allows development | production
    () => loadEnv({ NODE_ENV: "staging" }),
    /invalid NODE_ENV/,
  );
});

test("loadEnv is exported", () => {
  assert.equal(typeof loadEnv, "function");
});

function neverCalled() {
  const mode: "development" | "production" | undefined = process.env.NODE_ENV;
  void mode;
}
void neverCalled;`,
          hints: [
            "`declare global { namespace NodeJS { interface ProcessEnv { PORT?: string; DEBUG?: string; NODE_ENV?: \"development\" | \"production\" } } }` (the file is a module because it has an `export`).",
            "`const rawPort = source.PORT ?? \"3000\"; const port = Number(rawPort);` then check `Number.isInteger(port) && port >= 1 && port <= 65535`. An empty string would be `0`, which also fails.",
            "`const mode = source.NODE_ENV ?? \"development\"` is typed as the union already; at runtime other strings can still arrive, so compare explicitly and throw. Read `rawMode` as `string` to make the check legal.",
          ],
          solution: `export type Env = {
  port: number;
  mode: "development" | "production";
  debug: boolean;
};

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      PORT?: string;
      DEBUG?: string;
      NODE_ENV?: "development" | "production";
    }
  }
}

const MAX_PORT = 65535;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const port = Number(source.PORT ?? "3000");
  if (!Number.isInteger(port) || port < 1 || port > MAX_PORT) {
    throw new Error("invalid PORT: " + source.PORT);
  }

  const rawMode: string = source.NODE_ENV ?? "development";
  if (rawMode !== "development" && rawMode !== "production") {
    throw new Error("invalid NODE_ENV: " + rawMode);
  }

  const debug = source.DEBUG === "1" || source.DEBUG === "true";
  return { port, mode: rawMode, debug };
}`,
          explain: "Environment variables are untyped strings at runtime, so the augmentation documents what your app expects (`process.env.NODE_ENV` is autocompleted and checked everywhere), but it does not validate anything: that is `loadEnv`'s job. It does both, once, at startup, and the rest of the program receives a real `Env`. Reading `NODE_ENV` into a `string` before comparing is deliberate: the type claims two values, the runtime can hold anything. `declare global` and `namespace` inside it are ambient (erased), so this file still runs under Node's type stripping, and the test imports `Env` with `import type`.",
        },
      ],
      interview: [
        { q: "Why do `import type` and `export type` exist?", a: "Types are erased at emit, so a type-only import must vanish. Compilers that process one file at a time (esbuild, Babel, swc, Node's type stripping) cannot know whether an imported name is a type or a value, so you mark it. `isolatedModules` and `verbatimModuleSyntax` enforce this, and without it Node fails at runtime with \"does not provide an export named ...\"." },
        { q: "What does `moduleResolution: NodeNext` change for imports?", a: "It follows Node's real rules: ESM vs CJS is decided by `package.json` `type` (or `.mts`/`.cts`), relative ESM imports require explicit extensions (`./a.js`, or `./a.ts` with `allowImportingTsExtensions`), and packages are resolved through their `exports` maps. It rejects the extension-less and directory imports that bundlers used to allow." },
        { q: "How do you type an untyped JavaScript library?", a: "First look for `@types/<name>`. Otherwise add a `.d.ts` with `declare module \"name\" { ... }` describing only the parts you use (or the shorthand `declare module \"name\";` as a temporary `any`). You can also enable `allowJs`/`checkJs` with JSDoc, or contribute types to DefinitelyTyped. Wrap the library behind your own typed module so the loose types do not spread." },
        { q: "Module augmentation versus global augmentation?", a: "Both rely on interface merging. Module augmentation (`declare module \"pkg\" { interface X {...} }` in a file that is a module) adds to a package's types, for example `req.user` on Express's `Request`. Global augmentation (`declare global { ... }`, also only in a module) adds to the global scope: `process.env` keys, `Window` fields, `var`s that scripts define. Neither creates the runtime value; you still have to provide it." },
        { q: "What is a branded type and why use `unique symbol`?", a: "A branded (opaque) type intersects a primitive with a phantom property, such as `number & { readonly [brand]: true }`, so two structurally identical types like `UserId` and `OrderId` are not interchangeable. A `unique symbol` key guarantees each brand is distinct and cannot collide with a real property. The brand exists only at compile time; create values through a validating function that asserts the type." },
      ],
    },
  ],
};

export default level;
