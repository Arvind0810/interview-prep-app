// TypeScript · Level 5 — Backend TypeScript. Schema: see src/data/practice/index.js.
// Code is type-checked with `tsc --noEmit` (strict) and run with `node main.ts` (types are stripped).
// Decorators and parameter properties cannot be run by Node's type stripping, so those challenges are check "types".
const level = {
  id: "ts-backend",
  title: "Backend TypeScript",
  summary: "Typed errors with Result, runtime validation, routers and middleware, dependency injection, decorators and database row types: the patterns behind NestJS, Express and Prisma code.",
  lessons: [
    {
      id: "result-and-errors",
      title: "Result types & typed errors",
      summary: "Make failure part of the signature: Result<T, E>, discriminated error unions, exhaustive HTTP mapping, and catching unknown.",
      minutes: 35,
      theory: [
        { type: "p", text: "In a backend, most functions can fail in ways the caller should plan for: the row is missing, the input is invalid, the email is taken. A `throw` is invisible in a function's type, so nothing makes the caller handle it. A **`Result<T, E>`** puts the failure in the return type, and the compiler refuses to let you read the value until you have checked." },
        { type: "code", label: "Result<T, E> in four lines", code: `type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

function parseAge(input: string): Result<number, string> {
  const n = Number(input);
  return Number.isInteger(n) && n >= 0 ? ok(n) : err(\`bad age: \${input}\`);
}

const r = parseAge("42");
if (r.ok) {
  r.value;   // number: narrowed by the \`ok\` discriminant
} else {
  r.error;   // string
}
// r.value  // error TS2339 before the check: the compiler forces you to look` },
        { type: "p", text: "Give every domain error a literal `kind` and union them. Switching on `kind` narrows each branch to the right shape, and an `assertNever` default turns a forgotten case into a compile error. This is the same pattern as Go's sentinel errors with `errors.As`, but checked by the compiler." },
        { type: "code", label: "error union and exhaustive HTTP mapping", code: `type NotFound   = { kind: "NotFound"; resource: string; id: string };
type Validation = { kind: "Validation"; field: string; message: string };
type Conflict   = { kind: "Conflict"; message: string };
type AppError = NotFound | Validation | Conflict;

function assertNever(x: never): never {
  throw new Error(\`unhandled: \${JSON.stringify(x)}\`);
}

function toStatus(e: AppError): number {
  switch (e.kind) {
    case "NotFound":   return 404;
    case "Validation": return 422;
    case "Conflict":   return 409;
    default:           return assertNever(e); // add a 4th kind and this line stops compiling
  }
}` },
        { type: "tip", text: "Map errors to HTTP status in **one** function at the edge (controller, middleware or exception filter). Services return domain errors and know nothing about status codes. When a new error kind appears, the compiler lists every place that must learn about it." },
        { type: "p", text: "`map` transforms the success value. `andThen` (flatMap) chains a step that can itself fail, and its error type is the **union** of both steps' errors, so the type grows as the pipeline grows. This replaces a ladder of `if (!r.ok) return r;` lines with one expression, but plain early returns are just as good and often clearer in TypeScript." },
        { type: "p", text: "Under `strict`, the variable in `catch` is `unknown`, because JavaScript lets you throw anything: strings, numbers, `null`. Narrow with `instanceof` before touching `.message`. Wrap lower-level errors in your own class and pass `{ cause }` so the original stack is kept for logs." },
        { type: "code", label: "catching unknown, custom errors with cause", code: `try {
  JSON.parse(input);
} catch (e) {          // e is \`unknown\` under strict (useUnknownInCatchVariables)
  e.message;           // error TS18046: 'e' is of type 'unknown'
  if (e instanceof SyntaxError) {
    e.message;         // narrowed
  }
}

// Anything can be thrown: strings, numbers, null. Normalise once, at the edge.
function toError(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e));
}

class DomainError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);       // { cause } is stored on \`error.cause\`
    this.name = "DomainError";
  }
}
throw new DomainError("could not load profile", { cause: originalError });` },
        { type: "warn", text: "`catch (e: any)` compiles, but it re-opens the hole strict mode closed. Also remember that `class MyError extends Error` needs `this.name = \"MyError\"`, or logs show plain `Error`. `instanceof` also fails across duplicated package copies and realms, so prefer a `kind` field for errors that cross boundaries." },
        { type: "list", items: [
            "**Result** for expected, recoverable domain outcomes that callers must decide about: not found, invalid, conflict, insufficient balance.",
            "**Exceptions** for bugs and infrastructure failures nobody can handle locally: the database is down, a programmer error, an invariant broke. Let them bubble to one top-level handler that logs and returns 500.",
            "Do not mix styles in one layer. A service that returns `Result` for conflicts but throws for not-found forces callers to handle both channels.",
            "Libraries exist (`neverthrow`, `ts-results`, Effect), but a 10-line `Result` of your own is enough for most services.",
          ] },
        { type: "code", label: "how this lines up with Express and NestJS", code: `// Express: errors travel through next(err) and one error-handling middleware.
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
  logger.error(err);
  res.status(500).json({ message: "Internal error" });
});

// NestJS: exception filters map thrown errors to responses.
@Catch(DomainError)
export class DomainErrorFilter implements ExceptionFilter {
  catch(exception: DomainError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    res.status(422).json({ message: exception.message });
  }
}

// Result style: the service returns the error, the controller maps it once.
const result = await users.register(dto);       // Result<User, Conflict | Validation>
if (!result.ok) return reply.status(toStatus(result.error)).send(result.error);
return reply.status(201).send(result.value);` },
      ],
      example: {
        title: "A lookup pipeline with typed errors",
        code: `type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

type NotFound = { kind: "NotFound"; id: number };
type Validation = { kind: "Validation"; message: string };
type AppError = NotFound | Validation;

type User = { id: number; name: string };
const USERS: User[] = [{ id: 1, name: "Asha" }, { id: 2, name: "Ravi" }];

function parseId(raw: string): Result<number, Validation> {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? ok(id) : err({ kind: "Validation", message: \`invalid id "\${raw}"\` });
}

function findUser(id: number): Result<User, NotFound> {
  const user = USERS.find((u) => u.id === id);
  return user ? ok(user) : err({ kind: "NotFound", id });
}

function getUser(raw: string): Result<User, AppError> {
  const id = parseId(raw);
  if (!id.ok) return id; // the error type already fits AppError
  return findUser(id.value);
}

function assertNever(x: never): never {
  throw new Error(\`unhandled: \${JSON.stringify(x)}\`);
}

function describe(error: AppError): string {
  switch (error.kind) {
    case "NotFound":
      return \`404 user \${error.id} not found\`;
    case "Validation":
      return \`422 \${error.message}\`;
    default:
      return assertNever(error);
  }
}

for (const raw of ["1", "abc", "9"]) {
  const result = getUser(raw);
  console.log(result.ok ? \`200 \${result.value.name}\` : describe(result.error));
}

try {
  JSON.parse("{bad json");
} catch (e: unknown) {
  console.log(e instanceof SyntaxError ? "caught a SyntaxError" : "something else");
}`,
        output: `200 Asha
422 invalid id "abc"
404 user 9 not found
caught a SyntaxError`,
        notes: [
          "`getUser` returns `Result<User, AppError>`, yet `return id` compiles: when `id.ok` is false its type is `{ ok: false; error: Validation }`, which already fits the wider result.",
          "`ok(...)` returns `Result<T, never>` and `err(...)` returns `Result<never, E>`. Because `never` is assignable to everything, both fit any wider `Result` type.",
          "`describe` ends in `assertNever`: add a third error kind and that line stops compiling until you handle it.",
        ],
      },
      challenges: [
        {
          id: "parse-port",
          title: "Parse into a Result",
          task: "Implement `parsePort` so it returns `ok(port)` for an integer from 1 to 65535 and otherwise `err(...)` with the message `port must be an integer between 1 and 65535: \"<input>\"`. Then implement `unwrapOr`, which returns the value or the fallback.",
          starter: `type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

// TODO: an integer from 1 to 65535 is ok(port); anything else is
// err(\`port must be an integer between 1 and 65535: "\${input}"\`)
function parsePort(input: string): Result<number, string> {
  return ok(0);
}

// TODO: the value when ok, otherwise the fallback
function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T {
  return fallback;
}

for (const input of ["8080", "0", "abc", "70000", "443"]) {
  const result = parsePort(input);
  console.log(result.ok ? \`ok \${result.value}\` : \`err \${result.error}\`);
}
console.log(unwrapOr(parsePort("nope"), 3000));
console.log(unwrapOr(parsePort("5432"), 3000));`,
          expected: `ok 8080
err port must be an integer between 1 and 65535: "0"
err port must be an integer between 1 and 65535: "abc"
err port must be an integer between 1 and 65535: "70000"
ok 443
3000
5432`,
          hints: [
            "`Number(input)` gives `NaN` for text. `Number.isInteger` rejects both `NaN` and `3.5`.",
            "`unwrapOr` is a one-liner: `result.ok ? result.value : fallback`. The compiler only allows `.value` inside the `ok` branch.",
          ],
          solution: `type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

function parsePort(input: string): Result<number, string> {
  const port = Number(input);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return err(\`port must be an integer between 1 and 65535: "\${input}"\`);
  }
  return ok(port);
}

function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T {
  return result.ok ? result.value : fallback;
}

for (const input of ["8080", "0", "abc", "70000", "443"]) {
  const result = parsePort(input);
  console.log(result.ok ? \`ok \${result.value}\` : \`err \${result.error}\`);
}
console.log(unwrapOr(parsePort("nope"), 3000));
console.log(unwrapOr(parsePort("5432"), 3000));`,
          explain: "Both branches are checked by the compiler: `result.value` exists only after `result.ok` has been tested, so you cannot forget the failure case. The caller of `parsePort` decides what an invalid port means (a default, a 400, a crash at boot), which is exactly the point of returning the error instead of throwing it.",
        },
        {
          id: "combinators",
          title: "map, mapErr, andThen, unwrap",
          task: "Implement the four combinators. `andThen` must return `Result<U, E | F>`, and `unwrap` must throw an `Error` whose `cause` is the error value. The tests include a `@ts-expect-error` proving that the widened error type cannot be assigned to a narrower one.",
          check: "test",
          starter: `export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

// TODO: apply f to the value; an error passes through untouched
export function map<T, U, E>(result: Result<T, E>, f: (value: T) => U): Result<U, E> {
  throw new Error("TODO");
}

// TODO: apply f to the error; a value passes through untouched
export function mapErr<T, E, F>(result: Result<T, E>, f: (error: E) => F): Result<T, F> {
  throw new Error("TODO");
}

// TODO: chain a step that can fail. The error type is the union of both steps' errors.
export function andThen<T, U, E, F>(result: Result<T, E>, f: (value: T) => Result<U, F>): Result<U, E | F> {
  throw new Error("TODO");
}

// TODO: the value, or throw new Error("unwrap on an error result", { cause: result.error })
export function unwrap<T, E>(result: Result<T, E>): T {
  throw new Error("TODO");
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { andThen, err, map, mapErr, ok, unwrap } from "./main.ts";
import type { Result } from "./main.ts";

test("map transforms values and skips errors", () => {
  assert.deepEqual(map(ok(2), (n) => n * 10), ok(20));
  assert.deepEqual(map(err("bad") as Result<number, string>, (n) => n * 10), err("bad"));
});

test("mapErr transforms errors and skips values", () => {
  assert.deepEqual(mapErr(err("bad"), (e) => ({ message: e })), err({ message: "bad" }));
  assert.deepEqual(mapErr(ok(1) as Result<number, string>, (e) => e.length), ok(1));
});

test("andThen short-circuits on the first error", () => {
  const half = (n: number): Result<number, "odd"> => (n % 2 === 0 ? ok(n / 2) : err("odd"));
  assert.deepEqual(andThen(ok(8), half), ok(4));
  assert.deepEqual(andThen(ok(7), half), err("odd"));
  let called = false;
  andThen(err("first") as Result<number, "first">, (n) => {
    called = true;
    return ok(n);
  });
  assert.equal(called, false);
});

test("andThen widens the error type", () => {
  const a = ok(1) as Result<number, "a">;
  const b = (n: number): Result<number, "b"> => ok(n + 1);
  const both: Result<number, "a" | "b"> = andThen(a, b);
  assert.deepEqual(both, ok(2));
  // @ts-expect-error the "b" error is possible, so "a" alone is not enough
  const onlyA: Result<number, "a"> = andThen(a, b);
  void onlyA;
});

test("unwrap returns the value or throws with the cause", () => {
  assert.equal(unwrap(ok("fine")), "fine");
  assert.throws(
    () => unwrap(err({ code: 7 })),
    (e: unknown) => e instanceof Error && (e.cause as { code: number }).code === 7,
  );
});`,
          hints: [
            "`map`: on an error return the same `result` object back; it is assignable because the error side is unchanged.",
            "`andThen` calls `f(result.value)` on success and returns `result` on error. The return type does the widening for you.",
            "`new Error(message, { cause })` stores the original value on `error.cause`.",
          ],
          solution: `export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export function map<T, U, E>(result: Result<T, E>, f: (value: T) => U): Result<U, E> {
  return result.ok ? ok(f(result.value)) : result;
}

export function mapErr<T, E, F>(result: Result<T, E>, f: (error: E) => F): Result<T, F> {
  return result.ok ? result : err(f(result.error));
}

export function andThen<T, U, E, F>(result: Result<T, E>, f: (value: T) => Result<U, F>): Result<U, E | F> {
  return result.ok ? f(result.value) : result;
}

export function unwrap<T, E>(result: Result<T, E>): T {
  if (result.ok) return result.value;
  throw new Error("unwrap on an error result", { cause: result.error });
}`,
          explain: "Each combinator only touches one side of the union and passes the other through. `andThen`'s `E | F` return type is what lets a three-step pipeline end up with a three-member error union without any annotation from the caller.",
        },
        {
          id: "exhaustive",
          title: "Exhaustive error handling",
          task: "Add `RateLimited` (429) to `toStatus` without breaking exhaustiveness, then make `isKind` a real type guard: after `isKind(e, \"NotFound\")` the variable must be exactly `NotFound`. The checks below the marker must compile.",
          check: "types",
          starterErrors: ["TS2345","TS2344"],
          starter: `type NotFound = { kind: "NotFound"; resource: string };
type Validation = { kind: "Validation"; field: string };
type Conflict = { kind: "Conflict"; existingId: number };
type RateLimited = { kind: "RateLimited"; retryAfterSeconds: number };
type AppError = NotFound | Validation | Conflict | RateLimited;

function assertNever(x: never): never {
  throw new Error(\`unhandled: \${JSON.stringify(x)}\`);
}

// TODO: RateLimited is 429. The switch must stay exhaustive.
function toStatus(e: AppError): number {
  switch (e.kind) {
    case "NotFound":
      return 404;
    case "Validation":
      return 422;
    case "Conflict":
      return 409;
    default:
      return assertNever(e);
  }
}

// TODO: a type guard that narrows an AppError to the member with that kind
function isKind<K extends AppError["kind"]>(e: AppError, kind: K): boolean {
  return e.kind === kind;
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

declare const e: AppError;
if (isKind(e, "NotFound")) {
  type _narrowed = Expect<Equal<typeof e, NotFound>>;
}
if (isKind(e, "RateLimited")) {
  type _retry = Expect<Equal<typeof e.retryAfterSeconds, number>>;
}
type _status = Expect<Equal<ReturnType<typeof toStatus>, number>>;
// @ts-expect-error "Teapot" is not an error kind
isKind(e, "Teapot");`,
          hints: [
            "The first error says `RateLimited` is not assignable to `never`: the `default` branch still receives it, so add a `case`.",
            "A type guard returns `e is SomeType`. Which member of the union has the given `kind`? `Extract<AppError, { kind: K }>` picks it.",
          ],
          solution: `type NotFound = { kind: "NotFound"; resource: string };
type Validation = { kind: "Validation"; field: string };
type Conflict = { kind: "Conflict"; existingId: number };
type RateLimited = { kind: "RateLimited"; retryAfterSeconds: number };
type AppError = NotFound | Validation | Conflict | RateLimited;

function assertNever(x: never): never {
  throw new Error(\`unhandled: \${JSON.stringify(x)}\`);
}

function toStatus(e: AppError): number {
  switch (e.kind) {
    case "NotFound":
      return 404;
    case "Validation":
      return 422;
    case "Conflict":
      return 409;
    case "RateLimited":
      return 429;
    default:
      return assertNever(e);
  }
}

function isKind<K extends AppError["kind"]>(e: AppError, kind: K): e is Extract<AppError, { kind: K }> {
  return e.kind === kind;
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

declare const e: AppError;
if (isKind(e, "NotFound")) {
  type _narrowed = Expect<Equal<typeof e, NotFound>>;
}
if (isKind(e, "RateLimited")) {
  type _retry = Expect<Equal<typeof e.retryAfterSeconds, number>>;
}
type _status = Expect<Equal<ReturnType<typeof toStatus>, number>>;
// @ts-expect-error "Teapot" is not an error kind
isKind(e, "Teapot");`,
          explain: "`assertNever(e)` compiles only when `e` has been narrowed to `never`, so a missing case is reported at the call. `Extract<AppError, { kind: K }>` selects the union members whose `kind` is assignable to `K`, which is how one generic guard serves every error kind. `// @ts-expect-error` proves `K` is constrained to real kinds.",
        },
        {
          id: "respond",
          title: "From service result to HTTP response",
          task: "Implement `safely`, which turns anything thrown into an `Unexpected` error that keeps the original as `cause`, and `toResponse`, which maps a `Result<T, AppError>` to `{ status, body }`. Status: 404, 422, 409 and 500. For `Unexpected` the body message must be `\"Internal error\"` so internals never leak. Keep the mapping exhaustive.",
          check: "test",
          starter: `export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type NotFound = { kind: "NotFound"; message: string };
export type Validation = { kind: "Validation"; message: string };
export type Conflict = { kind: "Conflict"; message: string };
export type Unexpected = { kind: "Unexpected"; message: string; cause: unknown };
export type AppError = NotFound | Validation | Conflict | Unexpected;

export type HttpResponse = { status: number; body: unknown };

// TODO: run fn; return ok(its result), or err an Unexpected holding whatever was thrown as \`cause\`.
// The message is the Error's message, or String(thrown) when something that is not an Error was thrown.
export function safely<T>(fn: () => T): Result<T, Unexpected> {
  return ok(fn());
}

// TODO: ok -> { status: successStatus, body: value }
// error -> status 404 / 422 / 409 / 500 by kind, body { error: kind, message }.
// For Unexpected never leak the message: use "Internal error". Keep the switch exhaustive.
export function toResponse<T>(result: Result<T, AppError>, successStatus = 200): HttpResponse {
  return { status: 200, body: null };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { err, ok, safely, toResponse } from "./main.ts";
import type { AppError, Result } from "./main.ts";

test("safely returns ok when nothing throws", () => {
  assert.deepEqual(safely(() => 21 * 2), ok(42));
});

test("safely keeps the original error as the cause", () => {
  const boom = new Error("disk full");
  const result = safely(() => {
    throw boom;
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error.kind, "Unexpected");
    assert.equal(result.error.message, "disk full");
    assert.equal(result.error.cause, boom);
  }
});

test("safely copes with values that are not Errors", () => {
  const result = safely(() => {
    throw "just a string";
  });
  assert.equal(result.ok ? "" : result.error.message, "just a string");
  assert.equal(result.ok ? "" : result.error.cause, "just a string");
});

test("success keeps the value and the chosen status", () => {
  assert.deepEqual(toResponse(ok({ id: 1 })), { status: 200, body: { id: 1 } });
  assert.deepEqual(toResponse(ok({ id: 1 }), 201), { status: 201, body: { id: 1 } });
});

test("each error kind maps to its status", () => {
  const cases: [AppError, number][] = [
    [{ kind: "NotFound", message: "user 9 not found" }, 404],
    [{ kind: "Validation", message: "email is required" }, 422],
    [{ kind: "Conflict", message: "email already used" }, 409],
  ];
  for (const [error, status] of cases) {
    assert.deepEqual(toResponse(err(error)), { status, body: { error: error.kind, message: error.message } });
  }
});

test("unexpected errors do not leak their message", () => {
  const failed: Result<never, AppError> = safely(() => {
    throw new Error("password=hunter2 rejected by db");
  });
  assert.deepEqual(toResponse(failed), { status: 500, body: { error: "Unexpected", message: "Internal error" } });
});

test("only known error kinds are accepted", () => {
  const teapot = () =>
    // @ts-expect-error "Teapot" is not an AppError kind
    toResponse(err({ kind: "Teapot", message: "short and stout" }));
  void teapot;
});`,
          hints: [
            "In `catch (thrown: unknown)`, use `thrown instanceof Error ? thrown.message : String(thrown)`.",
            "A small `statusOf(error: AppError): number` with a `switch` on `error.kind` keeps `toResponse` flat.",
            "Only `Unexpected` has a `cause` field; narrow on `kind` before you read it, and never put it in the response body.",
          ],
          solution: `export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type NotFound = { kind: "NotFound"; message: string };
export type Validation = { kind: "Validation"; message: string };
export type Conflict = { kind: "Conflict"; message: string };
export type Unexpected = { kind: "Unexpected"; message: string; cause: unknown };
export type AppError = NotFound | Validation | Conflict | Unexpected;

export type HttpResponse = { status: number; body: unknown };

export function safely<T>(fn: () => T): Result<T, Unexpected> {
  try {
    return ok(fn());
  } catch (thrown: unknown) {
    const message = thrown instanceof Error ? thrown.message : String(thrown);
    return err({ kind: "Unexpected", message, cause: thrown });
  }
}

function statusOf(error: AppError): number {
  switch (error.kind) {
    case "NotFound":
      return 404;
    case "Validation":
      return 422;
    case "Conflict":
      return 409;
    case "Unexpected":
      return 500;
    default: {
      const unreachable: never = error;
      throw new Error(\`unhandled: \${JSON.stringify(unreachable)}\`);
    }
  }
}

export function toResponse<T>(result: Result<T, AppError>, successStatus = 200): HttpResponse {
  if (result.ok) return { status: successStatus, body: result.value };
  const { error } = result;
  const message = error.kind === "Unexpected" ? "Internal error" : error.message;
  return { status: statusOf(error), body: { error: error.kind, message } };
}`,
          explain: "This is the shape of a real error boundary. Expected failures come back as typed values and are mapped once; surprises are caught at the edge, normalised from `unknown`, logged with their `cause`, and shown to the client as a generic 500. The `@ts-expect-error` in the tests proves callers cannot invent error kinds that the mapping does not know.",
        },
      ],
      interview: [
        { q: "When would you return a Result instead of throwing?", a: "For expected, domain-level outcomes the caller must decide about: validation failures, not found, conflicts. The type forces them to be handled. I still throw for bugs and infrastructure failures, and catch those once at the top (Express error middleware or a NestJS exception filter) to log and return 500." },
        { q: "Why is `catch (e)` typed `unknown`, and how do you handle it?", a: "Because JavaScript can throw any value, not just `Error` instances, and `useUnknownInCatchVariables` (part of `strict`) makes the compiler say so. Narrow with `instanceof Error` (or a `kind` check), and normalise at the boundary: `e instanceof Error ? e : new Error(String(e))`. Wrap with `new MyError(msg, { cause: e })` to keep the original." },
        { q: "How do you guarantee every error type is mapped to an HTTP status?", a: "Make the errors a discriminated union with a `kind` field, switch on `kind`, and end with `default: return assertNever(e)` (or assign `e` to a `never` variable). Adding a new error then fails compilation in every switch that does not handle it. In NestJS the same mapping lives in one exception filter." },
      ],
    },
    {
      id: "runtime-validation",
      title: "Runtime validation & schemas",
      summary: "Types vanish at runtime: parse unknown input into a type, and build a small Zod-style schema library where one schema gives both the validator and the static type.",
      minutes: 40,
      theory: [
        { type: "p", text: "TypeScript types are erased before the code runs. A request body, a queue message, a row from a JSON column or a response from another service is **not** checked against your `User` type; it is whatever the sender put there. If you write `JSON.parse(body) as User` you have only told the compiler to stop asking. The bug moves from your editor to a production stack trace." },
        { type: "code", label: "the cast lie and the real guard", code: `type User = { id: number; email: string };

// The lie: a cast only silences the compiler.
const user = JSON.parse(body) as User;     // body could be "[]" or {"id":"7"}: no error until later
user.email.toLowerCase();                  // TypeError at runtime in production

// The truth: JSON.parse returns \`any\`, request bodies are \`unknown\`. Check, then narrow.
function isUser(value: unknown): value is User {
  return (
    typeof value === "object" && value !== null &&
    typeof (value as Record<string, unknown>).id === "number" &&
    typeof (value as Record<string, unknown>).email === "string"
  );
}` },
        { type: "p", text: "Treat every entry point (HTTP handler, message consumer, CLI args, env vars, third-party API client) as untyped. Parse the `unknown` input once, into your domain type, and let the rest of the code rely on the types. Re-validating in every service method is noise; skipping validation at the edge is the bug." },
        { type: "tip", text: "Type external data as `unknown`, never `any`. `unknown` forces you to narrow before use; `any` lets everything through. Express's `req.body` is `any` by default, so annotate it as `unknown` yourself." },
        { type: "p", text: "Hand-written guards duplicate the type: you declare `User` and then write `isUser` to match, and the two drift apart. A **schema** is a value that describes the shape. From it you get a validator at runtime and, with `Infer<typeof schema>`, the static type at compile time. This is what Zod, Valibot, ArkType and TypeBox do." },
        { type: "code", label: "the API we are building", code: `// One schema, two things: a runtime validator AND the static type.
const CreateUser = object({
  email: string(),
  age: number(),
  tags: array(string()),
  nickname: optional(string()),
});

type CreateUserInput = Infer<typeof CreateUser>;
//   { email: string; age: number; tags: string[]; nickname?: string | undefined }

const parsed = CreateUser.parse(req.body);      // Result<CreateUserInput, Issue[]>
if (!parsed.ok) return reply.status(422).send(parsed.error);
service.create(parsed.value);                   // fully typed, trusted from here on` },
        { type: "p", text: "The trick is a `Schema<T>` whose `parse` returns `Result<T, Issue[]>`. `Infer` reads `T` back out with `infer`, and `object({...})` builds its output type with a mapped type over the shape. Each issue carries a **path** (`lines[1].qty`) so clients can show errors next to the right field." },
        { type: "list", items: [
            "Collect **all** issues, not just the first: an API that reports one error per request is painful to use.",
            "Return a `Result`, not an exception. Invalid input is expected, not exceptional.",
            "Optional properties need care: a key whose schema accepts `undefined` should become `key?:` in the inferred type.",
            "Unknown keys: decide whether to strip, keep or reject them. Silently passing extra fields into a database insert is a mass-assignment hole.",
          ] },
        { type: "warn", text: "Do not trust the static type to validate numbers' ranges or string formats. `age: number` is satisfied by `-5` and `NaN`. Add refinements (`min`, `email`, `uuid`) in the schema, and coerce explicitly (query strings arrive as strings)." },
        { type: "code", label: "real libraries and NestJS", code: `// Zod
import { z } from "zod";
const CreateUser = z.object({ email: z.string().email(), age: z.number().int().min(18) });
type CreateUser = z.infer<typeof CreateUser>;
const result = CreateUser.safeParse(req.body);   // { success: true, data } | { success: false, error }

// Valibot (tree-shakable, function-style)
import * as v from "valibot";
const Schema = v.object({ email: v.pipe(v.string(), v.email()) });
type Input = v.InferOutput<typeof Schema>;

// NestJS: class-validator + ValidationPipe validates DTO classes with decorators,
// or use a Zod pipe: @Body(new ZodPipe(CreateUser)) body: CreateUser` },
      ],
      example: {
        title: "A Zod-lite schema library",
        code: `type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

type Issue = { path: string; message: string };
type Schema<T> = { parse(input: unknown, path?: string): Result<T, Issue[]> };
type Infer<S> = S extends Schema<infer T> ? T : never;

const fail = (path: string, message: string) => err([{ path, message }]);
const child = (path: string, key: string | number) =>
  typeof key === "number" ? \`\${path}[\${key}]\` : path ? \`\${path}.\${key}\` : key;

function string(): Schema<string> {
  return { parse: (input, path = "") => (typeof input === "string" ? ok(input) : fail(path, "expected string")) };
}

function number(): Schema<number> {
  return { parse: (input, path = "") => (typeof input === "number" && !Number.isNaN(input) ? ok(input) : fail(path, "expected number")) };
}

function optional<T>(schema: Schema<T>): Schema<T | undefined> {
  return { parse: (input, path = "") => (input === undefined ? ok(undefined) : schema.parse(input, path)) };
}

function array<T>(item: Schema<T>): Schema<T[]> {
  return {
    parse(input, path = "") {
      if (!Array.isArray(input)) return fail(path, "expected array");
      const values: T[] = [];
      const issues: Issue[] = [];
      input.forEach((element: unknown, index) => {
        const result = item.parse(element, child(path, index));
        if (result.ok) values.push(result.value);
        else issues.push(...result.error);
      });
      return issues.length > 0 ? err(issues) : ok(values);
    },
  };
}

type Shape = Record<string, Schema<unknown>>;
type ObjectOf<S extends Shape> = { [K in keyof S]: Infer<S[K]> };

function object<S extends Shape>(shape: S): Schema<ObjectOf<S>> {
  return {
    parse(input, path = "") {
      if (typeof input !== "object" || input === null || Array.isArray(input)) return fail(path, "expected object");
      const record = input as Record<string, unknown>;
      const output: Record<string, unknown> = {};
      const issues: Issue[] = [];
      for (const key of Object.keys(shape)) {
        const result = shape[key]!.parse(record[key], child(path, key));
        if (result.ok) output[key] = result.value;
        else issues.push(...result.error);
      }
      return issues.length > 0 ? err(issues) : ok(output as ObjectOf<S>);
    },
  };
}

const CreateUser = object({
  email: string(),
  age: number(),
  tags: array(string()),
  nickname: optional(string()),
});
type CreateUser = Infer<typeof CreateUser>;

function handle(body: unknown): string {
  const parsed = CreateUser.parse(body);
  if (!parsed.ok) return parsed.error.map((i) => \`\${i.path || "(root)"}: \${i.message}\`).join("; ");
  const user: CreateUser = parsed.value; // statically typed from here on
  return \`created \${user.email} (\${user.age}) with \${user.tags.length} tags\`;
}

console.log(handle({ email: "asha@example.com", age: 31, tags: ["go", "ts"] }));
console.log(handle({ email: 42, age: "31", tags: ["go", 7] }));
console.log(handle(JSON.parse('["not", "an", "object"]')));`,
        output: `created asha@example.com (31) with 2 tags
email: expected string; age: expected number; tags[1]: expected string
(root): expected object`,
        notes: [
          "`Infer<typeof CreateUser>` is computed from the schema value, so the type and the validator cannot drift apart. Change a field in the schema and every use of the type updates.",
          "`child(path, key)` builds paths such as `tags[1]`; the third call reports the root with an empty path, printed as `(root)`.",
          "`object` keeps `ObjectOf<S>` as its output type, so all keys are required in the type here. The `optional` challenge below makes `optional(...)` keys truly optional.",
        ],
      },
      challenges: [
        {
          id: "parse-user",
          title: "Narrow unknown to User",
          task: "`parseUser` casts the result of `JSON.parse` and `isUser` accepts anything. Make `isUser` a real guard (an object, not `null` or an array, with a numeric `id` and a string `email`). `parseUser` must return `err(\"invalid JSON\")` for text that is not JSON and `err(\"not a user\")` for JSON of the wrong shape.",
          starter: `type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

type User = { id: number; email: string };

// TODO: a real type guard: an object (not null, not an array) with a numeric id and a string email
function isUser(value: unknown): value is User {
  return true;
}

// TODO: invalid JSON -> err("invalid JSON"); valid JSON of the wrong shape -> err("not a user")
function parseUser(json: string): Result<User, string> {
  return ok(JSON.parse(json));
}

const inputs = [
  '{"id":1,"email":"asha@example.com"}',
  '{"id":"1","email":"asha@example.com"}',
  "[]",
  "null",
  "{oops",
];
for (const json of inputs) {
  const result = parseUser(json);
  console.log(result.ok ? \`user \${result.value.id} \${result.value.email}\` : \`error: \${result.error}\`);
}`,
          expected: `user 1 asha@example.com
error: not a user
error: not a user
error: not a user
error: invalid JSON`,
          hints: [
            "`JSON.parse` returns `any`. Put its result in a variable typed `unknown` before checking it.",
            "`typeof null === \"object\"`, so test `value !== null`, and exclude arrays with `Array.isArray`.",
            "Wrap only the `JSON.parse` call in `try`/`catch`, then validate outside the `try`.",
          ],
          solution: `type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

type User = { id: number; email: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUser(value: unknown): value is User {
  return isRecord(value) && typeof value.id === "number" && typeof value.email === "string";
}

function parseUser(json: string): Result<User, string> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return err("invalid JSON");
  }
  return isUser(parsed) ? ok(parsed) : err("not a user");
}

const inputs = [
  '{"id":1,"email":"asha@example.com"}',
  '{"id":"1","email":"asha@example.com"}',
  "[]",
  "null",
  "{oops",
];
for (const json of inputs) {
  const result = parseUser(json);
  console.log(result.ok ? \`user \${result.value.id} \${result.value.email}\` : \`error: \${result.error}\`);
}`,
          explain: "The cast in the starter compiles but lets `null` through, which crashes on `.id`. Assigning to `unknown` forces a real check, and the `value is User` return type tells the compiler that a `true` result means the shape was verified. Keeping `try` around the parse alone avoids swallowing unrelated bugs.",
        },
        {
          id: "schemas",
          title: "number, optional and array with paths",
          task: "The mini library has `string` and `object`. Add `number()` (not `NaN`), `optional(schema)` and `array(item)`. `array` must report **every** bad element with a path like `lines[1].sku`; use the provided `child` helper. The tests also prove with `@ts-expect-error` that `Infer` follows the schema.",
          check: "test",
          starter: `export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type Issue = { path: string; message: string };
export type Schema<T> = { parse(input: unknown, path?: string): Result<T, Issue[]> };
export type Infer<S> = S extends Schema<infer T> ? T : never;

const fail = (path: string, message: string) => err([{ path, message }]);
const child = (path: string, key: string | number) =>
  typeof key === "number" ? \`\${path}[\${key}]\` : path ? \`\${path}.\${key}\` : key;

export function string(): Schema<string> {
  return { parse: (input, path = "") => (typeof input === "string" ? ok(input) : fail(path, "expected string")) };
}

type Shape = Record<string, Schema<unknown>>;
type ObjectOf<S extends Shape> = { [K in keyof S]: Infer<S[K]> };

export function object<S extends Shape>(shape: S): Schema<ObjectOf<S>> {
  return {
    parse(input, path = "") {
      if (typeof input !== "object" || input === null || Array.isArray(input)) return fail(path, "expected object");
      const record = input as Record<string, unknown>;
      const output: Record<string, unknown> = {};
      const issues: Issue[] = [];
      for (const key of Object.keys(shape)) {
        const result = shape[key]!.parse(record[key], child(path, key));
        if (result.ok) output[key] = result.value;
        else issues.push(...result.error);
      }
      return issues.length > 0 ? err(issues) : ok(output as ObjectOf<S>);
    },
  };
}

// TODO: accepts numbers that are not NaN, otherwise fail(path, "expected number")
export function number(): Schema<number> {
  return { parse: (input) => ok(input as number) };
}

// TODO: undefined is fine; anything else must satisfy \`schema\`
export function optional<T>(schema: Schema<T>): Schema<T | undefined> {
  return { parse: (input) => ok(input as T) };
}

// TODO: every element must satisfy \`item\`. Collect the issues of ALL bad elements.
// Element paths look like \`tags[1]\` (use child(path, index)); a non-array fails with "expected array".
export function array<T>(item: Schema<T>): Schema<T[]> {
  return { parse: () => ok([]) };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { array, number, object, optional, string } from "./main.ts";
import type { Infer } from "./main.ts";

test("number rejects strings and NaN", () => {
  assert.deepEqual(number().parse(3), { ok: true, value: 3 });
  assert.deepEqual(number().parse("3"), { ok: false, error: [{ path: "", message: "expected number" }] });
  assert.equal(number().parse(Number.NaN).ok, false);
});

test("optional accepts undefined but still checks present values", () => {
  const nickname = optional(string());
  assert.deepEqual(nickname.parse(undefined), { ok: true, value: undefined });
  assert.deepEqual(nickname.parse("ash"), { ok: true, value: "ash" });
  assert.deepEqual(nickname.parse(5), { ok: false, error: [{ path: "", message: "expected string" }] });
});

test("array reports every bad element with its index", () => {
  const tags = array(string());
  assert.deepEqual(tags.parse(["a", "b"]), { ok: true, value: ["a", "b"] });
  assert.deepEqual(tags.parse(["a", 1, "c", 2]), {
    ok: false,
    error: [
      { path: "[1]", message: "expected string" },
      { path: "[3]", message: "expected string" },
    ],
  });
  assert.deepEqual(tags.parse("a"), { ok: false, error: [{ path: "", message: "expected array" }] });
});

const Order = object({
  id: number(),
  lines: array(object({ sku: string(), qty: number() })),
  note: optional(string()),
});

test("paths nest through objects and arrays", () => {
  const result = Order.parse({ id: "1", lines: [{ sku: "A", qty: 1 }, { sku: 2, qty: "x" }] });
  assert.deepEqual(result, {
    ok: false,
    error: [
      { path: "id", message: "expected number" },
      { path: "lines[1].sku", message: "expected string" },
      { path: "lines[1].qty", message: "expected number" },
    ],
  });
});

test("the static type follows the schema", () => {
  type OrderType = Infer<typeof Order>;
  const good: OrderType = { id: 1, lines: [{ sku: "A", qty: 2 }], note: undefined };
  // @ts-expect-error qty must be a number
  const bad: OrderType = { id: 1, lines: [{ sku: "A", qty: "2" }], note: undefined };
  void good;
  void bad;
  const parsed = Order.parse({ id: 1, lines: [], note: "gift" });
  assert.equal(parsed.ok && parsed.value.note, "gift");
});`,
          hints: [
            "Follow the shape of `string()`: check the type of `input`, return `ok(input)` or `fail(path, \"expected number\")`.",
            "`optional` returns `ok(undefined)` for `undefined` and otherwise defers to `schema.parse(input, path)`.",
            "In `array`, loop over the elements, call `item.parse(element, child(path, index))`, and push every failing result's issues into one list.",
          ],
          solution: `export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type Issue = { path: string; message: string };
export type Schema<T> = { parse(input: unknown, path?: string): Result<T, Issue[]> };
export type Infer<S> = S extends Schema<infer T> ? T : never;

const fail = (path: string, message: string) => err([{ path, message }]);
const child = (path: string, key: string | number) =>
  typeof key === "number" ? \`\${path}[\${key}]\` : path ? \`\${path}.\${key}\` : key;

export function string(): Schema<string> {
  return { parse: (input, path = "") => (typeof input === "string" ? ok(input) : fail(path, "expected string")) };
}

type Shape = Record<string, Schema<unknown>>;
type ObjectOf<S extends Shape> = { [K in keyof S]: Infer<S[K]> };

export function object<S extends Shape>(shape: S): Schema<ObjectOf<S>> {
  return {
    parse(input, path = "") {
      if (typeof input !== "object" || input === null || Array.isArray(input)) return fail(path, "expected object");
      const record = input as Record<string, unknown>;
      const output: Record<string, unknown> = {};
      const issues: Issue[] = [];
      for (const key of Object.keys(shape)) {
        const result = shape[key]!.parse(record[key], child(path, key));
        if (result.ok) output[key] = result.value;
        else issues.push(...result.error);
      }
      return issues.length > 0 ? err(issues) : ok(output as ObjectOf<S>);
    },
  };
}

export function number(): Schema<number> {
  return { parse: (input, path = "") => (typeof input === "number" && !Number.isNaN(input) ? ok(input) : fail(path, "expected number")) };
}

export function optional<T>(schema: Schema<T>): Schema<T | undefined> {
  return { parse: (input, path = "") => (input === undefined ? ok(undefined) : schema.parse(input, path)) };
}

export function array<T>(item: Schema<T>): Schema<T[]> {
  return {
    parse(input, path = "") {
      if (!Array.isArray(input)) return fail(path, "expected array");
      const values: T[] = [];
      const issues: Issue[] = [];
      input.forEach((element: unknown, index) => {
        const result = item.parse(element, child(path, index));
        if (result.ok) values.push(result.value);
        else issues.push(...result.error);
      });
      return issues.length > 0 ? err(issues) : ok(values);
    },
  };
}`,
          explain: "Each combinator forwards `path` so errors from nested schemas stay addressable. `array` accumulates issues instead of returning at the first failure, which is what makes the error report useful to an API client. The return types (`Schema<T | undefined>`, `Schema<T[]>`) are what feed `Infer`.",
        },
        {
          id: "optional-keys",
          title: "Optional keys in the inferred type",
          task: "`Infer` and `ObjectOf` are placeholders. Implement `Infer<S>` (the `T` of a `Schema<T>`), and make `ObjectOf` turn keys whose schema accepts `undefined` into optional properties (`nickname?: string`) while the other keys stay required. The checks below the marker must compile.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type Schema<T> = {
  parse(input: unknown): { ok: true; value: T } | { ok: false; error: string[] };
};

declare function string(): Schema<string>;
declare function number(): Schema<number>;
declare function boolean(): Schema<boolean>;
declare function array<T>(item: Schema<T>): Schema<T[]>;
declare function optional<T>(schema: Schema<T>): Schema<T | undefined>;

type Shape = Record<string, Schema<unknown>>;

type Infer<S> = unknown; // TODO: the T of a Schema<T>

type Simplify<T> = { [K in keyof T]: T[K] } & {};

// TODO: keys whose schema accepts undefined become optional (\`key?:\`); the rest stay required
type ObjectOf<S extends Shape> = { [K in keyof S]: Infer<S[K]> };

declare function object<S extends Shape>(shape: S): Schema<ObjectOf<S>>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const User = object({
  id: number(),
  name: string(),
  tags: array(string()),
  nickname: optional(string()),
  address: object({ city: string(), zip: optional(string()) }),
});

type UserType = Infer<typeof User>;
type _shape = Expect<
  Equal<
    UserType,
    {
      id: number;
      name: string;
      tags: string[];
      nickname?: string | undefined;
      address: { city: string; zip?: string | undefined };
    }
  >
>;

// a user without the optional keys is valid; one without a required key is not
const minimal: UserType = { id: 1, name: "Asha", tags: [], address: { city: "Pune" } };
// @ts-expect-error \`name\` is required
const nameless: UserType = { id: 1, tags: [], address: { city: "Pune" } };
void minimal;
void nameless;`,
          hints: [
            "`S extends Schema<infer T> ? T : never` reads the type back out of a schema.",
            "A key is optional when `undefined extends Infer<S[K]>`. Build a union of those keys with `{ [K in keyof S]: ... ? K : never }[keyof S]`.",
            "Combine two mapped types with `&`: one over the required keys, one over the optional keys with `?:`, and wrap them in `Simplify<...>` so the result is a plain object type.",
          ],
          solution: `type Schema<T> = {
  parse(input: unknown): { ok: true; value: T } | { ok: false; error: string[] };
};

declare function string(): Schema<string>;
declare function number(): Schema<number>;
declare function boolean(): Schema<boolean>;
declare function array<T>(item: Schema<T>): Schema<T[]>;
declare function optional<T>(schema: Schema<T>): Schema<T | undefined>;

type Shape = Record<string, Schema<unknown>>;

type Infer<S> = S extends Schema<infer T> ? T : never;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type OptionalKeys<S extends Shape> = {
  [K in keyof S]: undefined extends Infer<S[K]> ? K : never;
}[keyof S];

type ObjectOf<S extends Shape> = Simplify<
  { [K in Exclude<keyof S, OptionalKeys<S>>]: Infer<S[K]> } & { [K in OptionalKeys<S>]?: Infer<S[K]> }
>;

declare function object<S extends Shape>(shape: S): Schema<ObjectOf<S>>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const User = object({
  id: number(),
  name: string(),
  tags: array(string()),
  nickname: optional(string()),
  address: object({ city: string(), zip: optional(string()) }),
});

type UserType = Infer<typeof User>;
type _shape = Expect<
  Equal<
    UserType,
    {
      id: number;
      name: string;
      tags: string[];
      nickname?: string | undefined;
      address: { city: string; zip?: string | undefined };
    }
  >
>;

// a user without the optional keys is valid; one without a required key is not
const minimal: UserType = { id: 1, name: "Asha", tags: [], address: { city: "Pune" } };
// @ts-expect-error \`name\` is required
const nameless: UserType = { id: 1, tags: [], address: { city: "Pune" } };
void minimal;
void nameless;`,
          explain: "Mapped types cannot make some keys optional and others required in one pass, so the trick is to split the keys into two groups, map each, and intersect. `Simplify` flattens the intersection so it compares equal to a hand-written object type. Zod does the same thing internally (`addQuestionMarks`).",
        },
        {
          id: "payment",
          title: "A validated payment endpoint",
          task: "Implement `literal` and `union`, then `createPayment`, which validates the body at the boundary and returns `{ status, body }`. Invalid input gives status 422 with `{ issues }`; a card payment returns the last four digits; a UPI payment returns the VPA. Inside the handler, the parsed value must narrow on `method` with no casts.",
          check: "test",
          starter: `export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type Issue = { path: string; message: string };
export type Schema<T> = { parse(input: unknown, path?: string): Result<T, Issue[]> };
export type Infer<S> = S extends Schema<infer T> ? T : never;

const fail = (path: string, message: string) => err([{ path, message }]);
const child = (path: string, key: string | number) =>
  typeof key === "number" ? \`\${path}[\${key}]\` : path ? \`\${path}.\${key}\` : key;

export function string(): Schema<string> {
  return { parse: (input, path = "") => (typeof input === "string" ? ok(input) : fail(path, "expected string")) };
}

type Shape = Record<string, Schema<unknown>>;
type ObjectOf<S extends Shape> = { [K in keyof S]: Infer<S[K]> };

export function object<S extends Shape>(shape: S): Schema<ObjectOf<S>> {
  return {
    parse(input, path = "") {
      if (typeof input !== "object" || input === null || Array.isArray(input)) return fail(path, "expected object");
      const record = input as Record<string, unknown>;
      const output: Record<string, unknown> = {};
      const issues: Issue[] = [];
      for (const key of Object.keys(shape)) {
        const result = shape[key]!.parse(record[key], child(path, key));
        if (result.ok) output[key] = result.value;
        else issues.push(...result.error);
      }
      return issues.length > 0 ? err(issues) : ok(output as ObjectOf<S>);
    },
  };
}

// TODO: accepts exactly \`value\`, otherwise fail(path, \`expected "\${value}"\`)
export function literal<const V extends string | number | boolean>(value: V): Schema<V> {
  return { parse: (input) => ok(input as V) };
}

// TODO: the first member that accepts the input wins; if none does,
// fail(path, "did not match any variant"). The type is the union of the members' types.
export function union<const M extends readonly Schema<unknown>[]>(...members: M): Schema<Infer<M[number]>> {
  return { parse: (input) => ok(input as Infer<M[number]>) };
}

export const PaymentBody = union(
  object({ method: literal("card"), cardNumber: string() }),
  object({ method: literal("upi"), vpa: string() }),
);

export type HttpResponse = { status: number; body: unknown };

// TODO: validate the body at the boundary.
// invalid -> { status: 422, body: { issues } }
// card    -> { status: 201, body: { method: "card", last4: <last four digits of cardNumber> } }
// upi     -> { status: 201, body: { method: "upi", vpa } }
export function createPayment(body: unknown): HttpResponse {
  return { status: 500, body: null };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { PaymentBody, createPayment, literal, union } from "./main.ts";
import type { Infer } from "./main.ts";

test("literal accepts exactly one value", () => {
  assert.deepEqual(literal("card").parse("card"), { ok: true, value: "card" });
  assert.deepEqual(literal("card").parse("upi"), { ok: false, error: [{ path: "", message: 'expected "card"' }] });
});

test("union returns the first matching member", () => {
  const flag = union(literal("on"), literal("off"));
  assert.deepEqual(flag.parse("off"), { ok: true, value: "off" });
  assert.deepEqual(flag.parse("maybe"), { ok: false, error: [{ path: "", message: "did not match any variant" }] });
});

test("valid payments are accepted", () => {
  assert.deepEqual(createPayment({ method: "card", cardNumber: "4111111111111111" }), {
    status: 201,
    body: { method: "card", last4: "1111" },
  });
  assert.deepEqual(createPayment({ method: "upi", vpa: "asha@okbank" }), {
    status: 201,
    body: { method: "upi", vpa: "asha@okbank" },
  });
});

test("invalid payments are rejected with issues, not thrown", () => {
  for (const body of [{ method: "cash" }, { method: "card" }, null, "card"]) {
    const response = createPayment(body);
    assert.equal(response.status, 422);
    assert.ok(Array.isArray((response.body as { issues: unknown }).issues));
  }
});

test("the union keeps each variant's own fields", () => {
  type Payment = Infer<typeof PaymentBody>;
  const card: Payment = { method: "card", cardNumber: "4111" };
  const upi: Payment = { method: "upi", vpa: "a@b" };
  // @ts-expect-error a card payment has no vpa
  const mixed: Payment = { method: "card", vpa: "a@b" };
  void [card, upi, mixed];
});`,
          hints: [
            "`literal(value)` compares with `===` and fails with `expected \"<value>\"`.",
            "`union` tries each member with the same `path` and returns the first `ok` result; otherwise one issue, `did not match any variant`.",
            "After `parsed.ok` is checked, `parsed.value.method === \"card\"` narrows the union, so `cardNumber` is available in that branch.",
          ],
          solution: `export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type Issue = { path: string; message: string };
export type Schema<T> = { parse(input: unknown, path?: string): Result<T, Issue[]> };
export type Infer<S> = S extends Schema<infer T> ? T : never;

const fail = (path: string, message: string) => err([{ path, message }]);
const child = (path: string, key: string | number) =>
  typeof key === "number" ? \`\${path}[\${key}]\` : path ? \`\${path}.\${key}\` : key;

export function string(): Schema<string> {
  return { parse: (input, path = "") => (typeof input === "string" ? ok(input) : fail(path, "expected string")) };
}

type Shape = Record<string, Schema<unknown>>;
type ObjectOf<S extends Shape> = { [K in keyof S]: Infer<S[K]> };

export function object<S extends Shape>(shape: S): Schema<ObjectOf<S>> {
  return {
    parse(input, path = "") {
      if (typeof input !== "object" || input === null || Array.isArray(input)) return fail(path, "expected object");
      const record = input as Record<string, unknown>;
      const output: Record<string, unknown> = {};
      const issues: Issue[] = [];
      for (const key of Object.keys(shape)) {
        const result = shape[key]!.parse(record[key], child(path, key));
        if (result.ok) output[key] = result.value;
        else issues.push(...result.error);
      }
      return issues.length > 0 ? err(issues) : ok(output as ObjectOf<S>);
    },
  };
}

export function literal<const V extends string | number | boolean>(value: V): Schema<V> {
  return { parse: (input, path = "") => (input === value ? ok(value) : fail(path, \`expected "\${value}"\`)) };
}

export function union<const M extends readonly Schema<unknown>[]>(...members: M): Schema<Infer<M[number]>> {
  return {
    parse(input, path = "") {
      for (const member of members) {
        const result = member.parse(input, path);
        if (result.ok) return ok(result.value as Infer<M[number]>);
      }
      return fail(path, "did not match any variant");
    },
  };
}

export const PaymentBody = union(
  object({ method: literal("card"), cardNumber: string() }),
  object({ method: literal("upi"), vpa: string() }),
);

export type HttpResponse = { status: number; body: unknown };

export function createPayment(body: unknown): HttpResponse {
  const parsed = PaymentBody.parse(body);
  if (!parsed.ok) return { status: 422, body: { issues: parsed.error } };
  const payment = parsed.value;
  if (payment.method === "card") {
    return { status: 201, body: { method: "card", last4: payment.cardNumber.slice(-4) } };
  }
  return { status: 201, body: { method: "upi", vpa: payment.vpa } };
}`,
          explain: "`union`'s output type is `Infer<M[number]>`, which distributes over the member schemas, so the handler gets a proper discriminated union and narrowing on `method` just works. The handler never throws on bad input: it validates once at the edge and maps failure to a 422, which is the same job a NestJS `ValidationPipe` or a Zod middleware does.",
        },
      ],
      interview: [
        { q: "What is wrong with `const body = req.body as CreateUserDto`?", a: "It is an assertion, not a check. TypeScript types do not exist at runtime, so a client can send anything and your code will treat it as a `CreateUserDto`. Validate `unknown` input at the boundary (Zod, Valibot, or class-validator with a `ValidationPipe` in NestJS) and derive the type from the schema." },
        { q: "How does `z.infer` (or your own `Infer`) work?", a: "A schema object carries its output type as a generic parameter, for example `Schema<T>`. `Infer<S>` is a conditional type, `S extends Schema<infer T> ? T : never`, that reads the parameter back out. Object schemas build their `T` with a mapped type over the shape, and optional schemas contribute `T | undefined`, which a helper type turns into optional keys." },
        { q: "Where in a NestJS or Express app should validation happen, and what about internal calls?", a: "At the edges: controllers (pipes or middleware), queue consumers, env/config loading and outbound API clients. Inside the service layer trust the typed values; re-validating in every method adds cost and noise. Validate again only when data crosses a trust boundary, such as reading JSON columns or cached values written by an older version of the code." },
      ],
    },
    {
      id: "typed-router-middleware",
      title: "Typed routes & middleware",
      summary: "Extract route params from a path string with template literal types, then build an in-memory router and middleware chains where every middleware extends the context type.",
      minutes: 45,
      theory: [
        { type: "p", text: "Express types `req.params` as `{ [key: string]: string }`, so `req.params.idd` compiles and is `undefined` at runtime. Frameworks like Hono, Fastify and tRPC do better: the path **string literal** itself carries the type. This lesson builds the core of that idea, and everything runs in memory by calling handlers directly, with no server." },
        { type: "p", text: "A **template literal type** can match a string against a pattern and capture pieces with `infer`. A recursive conditional type walks the path and collects each `:name`. For this to work the function must be generic over the path (`P extends string`), so TypeScript keeps the literal `\"/users/:id\"` instead of widening it to `string`." },
        { type: "code", label: "ParamsOf and RouteParams", code: `// Template literal types can take a string apart with \`infer\`.
type ParamsOf<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\` ? Param | ParamsOf<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Param}\` ? Param
  : never;

type A = ParamsOf<"/users/:id/posts/:postId">;   // "id" | "postId"
type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };
type B = RouteParams<"/users/:id/posts/:postId">; // { id: string; postId: string }

// The literal "/users/:id" survives only if the parameter is generic over the string:
declare function get<P extends string>(path: P, handler: (params: RouteParams<P>) => void): void;
get("/users/:id", (params) => params.id);          // ok
get("/users/:id", (params) => params.userId);      // error TS2339: no such param` },
        { type: "tip", text: "Matching is greedy from the left: `${string}:${infer Param}/${infer Rest}` takes the shortest prefix, then the param name up to the next `/`. Recursing on `/${Rest}` re-adds the slash the pattern consumed." },
        { type: "p", text: "`router.get(path, handler)` is generic over `P`, and the handler's context is `RouteContext<P>`. Inside the router, matching is ordinary runtime code that fills a `Record<string, string>`; the one cast sits at the boundary where that record is promised to be `RouteParams<P>`. Keep such casts in one small, well-tested place." },
        { type: "p", text: "A middleware does two things: it may stop the request (return a response) or call `next` with whatever it adds to the context. Type the pair `Middleware<Ctx, Added>`: it **requires** `Ctx` and **provides** `Added`. A builder method `use` returns a pipeline whose context is `Ctx & Added`, so the final handler sees everything added so far, and ordering mistakes become compile errors." },
        { type: "code", label: "typed context, typed next", code: `type Handler<Ctx> = (ctx: Ctx) => Promise<Response>;

// A middleware receives the context so far and a typed \`next\` that must be given what it adds.
type Middleware<Ctx, Added> = (ctx: Ctx, next: (added: Added) => Promise<Response>) => Promise<Response>;

const authenticate: Middleware<{ headers: Headers }, { user: User }> = async (ctx, next) => {
  const user = await verify(ctx.headers["authorization"]);
  return user ? next({ user }) : unauthorized();   // returning without next() short-circuits
};

pipeline
  .use(authenticate)          // ctx: Base & { user: User }
  .use(loadTenant)            // ctx: Base & { user: User } & { tenant: Tenant }
  .handle(async (ctx) => ok(ctx.user.id, ctx.tenant.name));

// Calling .use(requireAdmin) BEFORE authenticate is a compile error:
// requireAdmin needs { user: User } in its context, and the context does not have it yet.` },
        { type: "warn", text: "Do not make the context a mutable bag (`ctx.user?: User`) that middleware fills in. Then every handler has to guard `ctx.user!` because nothing proves the middleware ran. Intersection types prove it: if the handler compiles, the middleware is in the chain." },
        { type: "list", items: [
            "Short-circuit by **returning** a response without calling `next` (401, 403, rate limit, cache hit).",
            "`next` should be called at most once. A middleware can wrap it to measure time or catch errors from everything after it.",
            "Parameters are always strings. Convert and validate them (`Number(id)`, a schema) at the start of the handler or in a middleware.",
            "Return 404 for no path match and 405 (with an `Allow` header) when the path exists with other methods.",
          ] },
        { type: "code", label: "how Express, NestJS and others do it", code: `// Express: the context lives on \`req\`, so types are bolted on with declaration merging.
declare global {
  namespace Express {
    interface Request { user?: User }          // optional, because nothing proves the middleware ran
  }
}
app.get("/me", auth, (req, res) => res.json(req.user!.id));   // the \`!\` is the cost of Express's design

// NestJS: guards and interceptors run before the handler; the typed value comes from a param decorator.
@Get(":id")
@UseGuards(AuthGuard)
findOne(@Param("id") id: string, @CurrentUser() user: User) { /* ... */ }

// Fastify types routes with generics: app.get<{ Params: { id: string } }>("/users/:id", handler)
// Hono / tRPC infer params and context from the path string and the middleware chain, as we do here.` },
      ],
      example: {
        title: "A typed router with middleware",
        code: `type ParamsOf<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\` ? Param | ParamsOf<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Param}\` ? Param
  : never;
type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };

type Method = "GET" | "POST";
type Response = { status: number; body: unknown };
type RouteContext<Path extends string> = {
  params: RouteParams<Path>;
  headers: Record<string, string>;
  body: unknown;
};

type Handler<Ctx> = (ctx: Ctx) => Promise<Response>;
type Middleware<Ctx, Added> = (ctx: Ctx, next: (added: Added) => Promise<Response>) => Promise<Response>;
type Step = (ctx: unknown, next: (added: unknown) => Promise<Response>) => Promise<Response>;

type Route = { method: Method; segments: string[]; run: Handler<unknown> };

class Router {
  private readonly routes: Route[] = [];

  get<P extends string>(path: P) {
    return new RouteBuilder<RouteContext<P>, RouteContext<P>>(this, "GET", path, []);
  }

  post<P extends string>(path: P) {
    return new RouteBuilder<RouteContext<P>, RouteContext<P>>(this, "POST", path, []);
  }

  add(method: Method, path: string, run: Handler<unknown>): void {
    this.routes.push({ method, segments: path.split("/"), run });
  }

  async handle(method: Method, url: string, headers: Record<string, string> = {}, body: unknown = undefined): Promise<Response> {
    const parts = url.split("/");
    for (const route of this.routes) {
      if (route.method !== method || route.segments.length !== parts.length) continue;
      const params: Record<string, string> = {};
      const matches = route.segments.every((segment, i) => {
        if (segment.startsWith(":")) {
          params[segment.slice(1)] = parts[i]!;
          return true;
        }
        return segment === parts[i];
      });
      if (matches) return route.run({ params, headers, body });
    }
    return { status: 404, body: { error: "not found" } };
  }
}

class RouteBuilder<Base, Ctx> {
  private readonly router: Router;
  private readonly method: Method;
  private readonly path: string;
  private readonly steps: Step[];

  constructor(router: Router, method: Method, path: string, steps: Step[]) {
    this.router = router;
    this.method = method;
    this.path = path;
    this.steps = steps;
  }

  use<Added>(middleware: Middleware<Ctx, Added>): RouteBuilder<Base, Ctx & Added> {
    // the one cast: the chain is typed by use(), and stored loosely
    const step = middleware as unknown as Step;
    return new RouteBuilder<Base, Ctx & Added>(this.router, this.method, this.path, [...this.steps, step]);
  }

  handle(final: Handler<Ctx>): void {
    const steps = this.steps;
    const run = (index: number, ctx: unknown): Promise<Response> =>
      index < steps.length
        ? steps[index]!(ctx, (added) => run(index + 1, { ...(ctx as object), ...(added as object) }))
        : (final as Handler<unknown>)(ctx);
    this.router.add(this.method, this.path, (base) => run(0, base));
  }
}

// --- application code ---
type User = { id: string; role: "admin" | "member" };
const TOKENS: Record<string, User> = { "t-asha": { id: "u1", role: "admin" }, "t-ravi": { id: "u2", role: "member" } };

const authenticate: Middleware<{ headers: Record<string, string> }, { user: User }> = async (ctx, next) => {
  const user = TOKENS[ctx.headers["authorization"] ?? ""];
  return user ? next({ user }) : { status: 401, body: { error: "unauthenticated" } };
};

const requireAdmin: Middleware<{ user: User }, {}> = async (ctx, next) =>
  ctx.user.role === "admin" ? next({}) : { status: 403, body: { error: "admin only" } };

const router = new Router();

router.get("/health").handle(async () => ({ status: 200, body: "ok" }));

router
  .get("/users/:id/posts/:postId")
  .use(authenticate)
  .handle(async (ctx) => ({
    status: 200,
    body: \`\${ctx.user.id} reads post \${ctx.params.postId} of user \${ctx.params.id}\`,
  }));

router
  .post("/users/:id/ban")
  .use(authenticate)
  .use(requireAdmin)
  .handle(async (ctx) => ({ status: 202, body: \`\${ctx.user.id} banned \${ctx.params.id}\` }));

const show = async (method: Method, url: string, token?: string) => {
  const res = await router.handle(method, url, token ? { authorization: token } : {});
  console.log(method, url, "->", res.status, JSON.stringify(res.body));
};

await show("GET", "/health");
await show("GET", "/users/7/posts/42", "t-ravi");
await show("GET", "/users/7/posts/42");
await show("POST", "/users/7/ban", "t-ravi");
await show("POST", "/users/7/ban", "t-asha");
await show("GET", "/nope");`,
        output: `GET /health -> 200 "ok"
GET /users/7/posts/42 -> 200 "u2 reads post 42 of user 7"
GET /users/7/posts/42 -> 401 {"error":"unauthenticated"}
POST /users/7/ban -> 403 {"error":"admin only"}
POST /users/7/ban -> 202 "u1 banned 7"
GET /nope -> 404 {"error":"not found"}`,
        notes: [
          "`router.get(\"/users/:id/posts/:postId\")` returns a `RouteBuilder`. `.use(authenticate)` makes `ctx.user` available; `ctx.params.postId` is typed from the path and a typo is a compile error.",
          "Handlers are called directly via `router.handle(...)`. There is no network, so the output is deterministic and easy to test, which is also how you would unit-test real handlers.",
          "`next({ user })` forces the middleware to supply exactly what its `Added` type promises. The `/health` route uses no middleware and sees only `params`, `headers` and `body`.",
        ],
      },
      challenges: [
        {
          id: "path-params",
          title: "Extract params from a path type",
          task: "Implement `ParamsOf<Path>` so it produces the union of `:name` parameters of a path string literal (`\"id\" | \"postId\"`, or `never` when there are none). The checks below the marker must compile, including the `@ts-expect-error` that rejects a misspelled param.",
          check: "types",
          starterErrors: ["TS2344","TS2578"],
          starter: `// TODO: the union of the \`:name\` parameters in a path, e.g. "/users/:id/posts/:postId" -> "id" | "postId"
type ParamsOf<Path extends string> = string;

type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };

declare function get<P extends string>(path: P, handler: (params: RouteParams<P>) => void): void;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _none = Expect<Equal<ParamsOf<"/users">, never>>;
type _one = Expect<Equal<ParamsOf<"/users/:id">, "id">>;
type _two = Expect<Equal<ParamsOf<"/users/:id/posts/:postId">, "id" | "postId">>;
type _trailing = Expect<Equal<ParamsOf<"/files/:name/download">, "name">>;
type _three = Expect<Equal<RouteParams<"/orgs/:org/repos/:repo/issues/:n">, { org: string; repo: string; n: string }>>;
type _empty = Expect<Equal<RouteParams<"/health">, {}>>;

get("/users/:id/posts/:postId", (params) => {
  const id: string = params.id;
  const postId: string = params.postId;
  void [id, postId];
});
get("/users/:id", (params) => {
  // @ts-expect-error there is no \`userId\` parameter in this path
  void params.userId;
});`,
          hints: [
            "Use a conditional type with a template literal pattern: the text before the colon is `${string}`, then `:`, then `infer Param`, then a `/`, then `infer Rest`.",
            "When the param is last there is no slash after it, so add a second branch whose pattern ends with `infer Param`, and a final branch that gives `never`.",
            "In the first branch return the union of `Param` and the recursive call on the rest. Put the `/` back in front of `Rest`, because the pattern consumed it.",
          ],
          solution: `type ParamsOf<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\` ? Param | ParamsOf<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Param}\` ? Param
  : never;

type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };

declare function get<P extends string>(path: P, handler: (params: RouteParams<P>) => void): void;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _none = Expect<Equal<ParamsOf<"/users">, never>>;
type _one = Expect<Equal<ParamsOf<"/users/:id">, "id">>;
type _two = Expect<Equal<ParamsOf<"/users/:id/posts/:postId">, "id" | "postId">>;
type _trailing = Expect<Equal<ParamsOf<"/files/:name/download">, "name">>;
type _three = Expect<Equal<RouteParams<"/orgs/:org/repos/:repo/issues/:n">, { org: string; repo: string; n: string }>>;
type _empty = Expect<Equal<RouteParams<"/health">, {}>>;

get("/users/:id/posts/:postId", (params) => {
  const id: string = params.id;
  const postId: string = params.postId;
  void [id, postId];
});
get("/users/:id", (params) => {
  // @ts-expect-error there is no \`userId\` parameter in this path
  void params.userId;
});`,
          explain: "Conditional types can be recursive, and `infer` inside a template literal type captures the matching substring. Each step peels off one `:param`, so a path with N params needs N levels of recursion. `{ [K in ParamsOf<Path>]: string }` then turns the union of names into an object type, and an empty union gives `{}`.",
        },
        {
          id: "match-route",
          title: "Match a URL at runtime",
          task: "Implement `matchRoute(pattern, url)`. It splits both on `/`, captures `:name` segments (URI-decoded) and returns `null` when the number of segments differs or a fixed segment does not match. The return type `RouteParams<P> | null` is already there, so callers get typed params.",
          starter: `type ParamsOf<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\` ? Param | ParamsOf<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Param}\` ? Param
  : never;
type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };

// TODO: match \`url\` against \`pattern\`. Segments starting with ":" capture the (URI-decoded) value.
// Return null when the segment counts differ or a fixed segment does not match.
function matchRoute<P extends string>(pattern: P, url: string): RouteParams<P> | null {
  return null;
}

const show = (value: unknown) => console.log(JSON.stringify(value));

show(matchRoute("/health", "/health"));
show(matchRoute("/users/:id", "/users/42"));
show(matchRoute("/users/:id/posts/:postId", "/users/7/posts/hello%20world"));
show(matchRoute("/users/:id", "/users/42/extra"));
show(matchRoute("/users/:id", "/orders/42"));

const match = matchRoute("/orgs/:org/repos/:repo", "/orgs/acme/repos/api");
if (match) console.log(\`\${match.org}/\${match.repo}\`);
// @ts-expect-error \`name\` is not a parameter of this pattern
const typo = () => match?.name;
void typo;`,
          expected: `{}
{"id":"42"}
{"id":"7","postId":"hello world"}
null
null
acme/api`,
          hints: [
            "If the two split arrays have different lengths there is no match.",
            "Build a `Record<string, string>` while looping over the segments, and cast it once at the end: `params as RouteParams<P>`.",
            "`decodeURIComponent(\"hello%20world\")` gives `\"hello world\"`.",
          ],
          solution: `type ParamsOf<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\` ? Param | ParamsOf<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Param}\` ? Param
  : never;
type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };

function matchRoute<P extends string>(pattern: P, url: string): RouteParams<P> | null {
  const patternParts = pattern.split("/");
  const urlParts = url.split("/");
  if (patternParts.length !== urlParts.length) return null;
  const params: Record<string, string> = {};
  for (const [index, part] of patternParts.entries()) {
    const actual = urlParts[index]!;
    if (part.startsWith(":")) {
      params[part.slice(1)] = decodeURIComponent(actual);
    } else if (part !== actual) {
      return null;
    }
  }
  return params as RouteParams<P>;
}

const show = (value: unknown) => console.log(JSON.stringify(value));

show(matchRoute("/health", "/health"));
show(matchRoute("/users/:id", "/users/42"));
show(matchRoute("/users/:id/posts/:postId", "/users/7/posts/hello%20world"));
show(matchRoute("/users/:id", "/users/42/extra"));
show(matchRoute("/users/:id", "/orders/42"));

const match = matchRoute("/orgs/:org/repos/:repo", "/orgs/acme/repos/api");
if (match) console.log(\`\${match.org}/\${match.repo}\`);
// @ts-expect-error \`name\` is not a parameter of this pattern
const typo = () => match?.name;
void typo;`,
          explain: "The compiler cannot verify that a runtime loop built an object with exactly the right keys, so the single cast at the end is the honest boundary: the type-level path parser and the runtime matcher must agree, and a test (this output) keeps them in sync. Callers never cast, and `match.name` is rejected.",
        },
        {
          id: "pipeline",
          title: "A typed middleware pipeline",
          task: "Implement `Pipeline.use` and `Pipeline.handler`. `use` returns a new pipeline typed `Ctx & Added`. `handler` returns a function that runs the steps in order, passes `next(added)` the context merged with `added`, and calls the final handler last. A step that returns without calling `next` stops the chain. The tests include `@ts-expect-error` lines for context that does not exist yet.",
          check: "test",
          starter: `export type Response = { status: number; body: unknown };
export type Handler<Ctx> = (ctx: Ctx) => Promise<Response>;
export type Middleware<Ctx, Added> = (ctx: Ctx, next: (added: Added) => Promise<Response>) => Promise<Response>;

type Step = (ctx: unknown, next: (added: unknown) => Promise<Response>) => Promise<Response>;

export class Pipeline<Base, Ctx = Base> {
  private readonly steps: Step[];

  constructor(steps: Step[] = []) {
    this.steps = steps;
  }

  // TODO: return a new Pipeline whose context is Ctx & Added (do not mutate this one)
  use<Added>(middleware: Middleware<Ctx, Added>): Pipeline<Base, Ctx & Added> {
    throw new Error("TODO");
  }

  // TODO: build a Handler<Base>: run the steps in order; each step's \`next(added)\` continues with
  // the context merged with \`added\`; the final handler runs last. A step that never calls next stops the chain.
  handler(final: Handler<Ctx>): Handler<Base> {
    throw new Error("TODO");
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Pipeline } from "./main.ts";
import type { Middleware } from "./main.ts";

type Req = { headers: Record<string, string> };
type User = { id: string; admin: boolean };

const authenticate: Middleware<Req, { user: User }> = async (ctx, next) => {
  const token = ctx.headers["authorization"];
  if (token === "t-admin") return next({ user: { id: "u1", admin: true } });
  if (token === "t-user") return next({ user: { id: "u2", admin: false } });
  return { status: 401, body: "unauthenticated" };
};

const requireAdmin: Middleware<{ user: User }, {}> = async (ctx, next) =>
  ctx.user.admin ? next({}) : { status: 403, body: "forbidden" };

test("middleware adds to the context the handler sees", async () => {
  const handler = new Pipeline<Req>()
    .use(authenticate)
    .use(requireAdmin)
    .handler(async (ctx) => ({ status: 200, body: \`hello \${ctx.user.id}\` }));
  assert.deepEqual(await handler({ headers: { authorization: "t-admin" } }), { status: 200, body: "hello u1" });
});

test("a middleware that does not call next short-circuits", async () => {
  let reached = false;
  const handler = new Pipeline<Req>()
    .use(authenticate)
    .use(requireAdmin)
    .handler(async () => {
      reached = true;
      return { status: 200, body: "secret" };
    });
  assert.equal((await handler({ headers: {} })).status, 401);
  assert.equal((await handler({ headers: { authorization: "t-user" } })).status, 403);
  assert.equal(reached, false);
});

test("steps run in order and can wrap the rest of the chain", async () => {
  const log: string[] = [];
  const timing = (name: string): Middleware<Req, {}> => async (_ctx, next) => {
    log.push(\`\${name} in\`);
    const response = await next({});
    log.push(\`\${name} out\`);
    return response;
  };
  const handler = new Pipeline<Req>()
    .use(timing("a"))
    .use(timing("b"))
    .handler(async () => {
      log.push("handler");
      return { status: 204, body: null };
    });
  await handler({ headers: {} });
  assert.deepEqual(log, ["a in", "b in", "handler", "b out", "a out"]);
});

test("use() does not mutate the pipeline it is called on", async () => {
  const base = new Pipeline<Req>();
  base.use(authenticate);
  const handler = base.handler(async () => ({ status: 200, body: "open" }));
  assert.equal((await handler({ headers: {} })).status, 200);
});

test("the compiler tracks what each middleware adds", () => {
  new Pipeline<Req>().handler(async (ctx) => {
    // @ts-expect-error there is no user before authenticate has run
    return { status: 200, body: ctx.user };
  });
  // @ts-expect-error requireAdmin needs { user: User }, which does not exist yet
  new Pipeline<Req>().use(requireAdmin);
});`,
          hints: [
            "Write a recursive `run(index, ctx)`: if there is no step at `index`, call the final handler; otherwise call the step with a `next` that does `run(index + 1, { ...ctx, ...added })`.",
            "`use` must not mutate: create `new Pipeline(...)` with `[...this.steps, step]`.",
            "The stored steps are loosely typed, so you need one cast in `use` (`middleware as unknown as Step`) and one in `handler` for the final function.",
          ],
          solution: `export type Response = { status: number; body: unknown };
export type Handler<Ctx> = (ctx: Ctx) => Promise<Response>;
export type Middleware<Ctx, Added> = (ctx: Ctx, next: (added: Added) => Promise<Response>) => Promise<Response>;

type Step = (ctx: unknown, next: (added: unknown) => Promise<Response>) => Promise<Response>;

export class Pipeline<Base, Ctx = Base> {
  private readonly steps: Step[];

  constructor(steps: Step[] = []) {
    this.steps = steps;
  }

  use<Added>(middleware: Middleware<Ctx, Added>): Pipeline<Base, Ctx & Added> {
    const step = middleware as unknown as Step; // the chain is typed by use(); storage is loose
    return new Pipeline<Base, Ctx & Added>([...this.steps, step]);
  }

  handler(final: Handler<Ctx>): Handler<Base> {
    const steps = this.steps;
    const run = (index: number, ctx: unknown): Promise<Response> => {
      const step = steps[index];
      if (!step) return (final as Handler<unknown>)(ctx);
      return step(ctx, (added) => run(index + 1, { ...(ctx as object), ...(added as object) }));
    };
    return (base) => run(0, base);
  }
}`,
          explain: "The generics do all the work: `use` is the only place the context type grows, and every middleware states what it needs (`Ctx`) and what it provides (`Added`). Storage is untyped on purpose, with the casts confined to two lines. The tests prove the invariants the types cannot: order, short-circuiting and immutability.",
        },
        {
          id: "router",
          title: "A router with 404, 405 and an error boundary",
          task: "Implement `Router.get`, `Router.post` and `handle`. Params are URI-decoded and typed from the path; an unmatched path is 404, a known path with another method is 405 with an `allow` header listing the registered methods, and a handler that throws or rejects becomes a generic 500 that never leaks the message. The tests prove with `@ts-expect-error` that handlers cannot read params their path does not declare.",
          check: "test",
          starter: `export type ParamsOf<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\` ? Param | ParamsOf<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Param}\` ? Param
  : never;
export type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };

export type Method = "GET" | "POST";
export type Response = { status: number; body: unknown; headers?: Record<string, string> };
export type RouteContext<Path extends string> = { params: RouteParams<Path>; body: unknown };
export type Handler<Path extends string> = (ctx: RouteContext<Path>) => Response | Promise<Response>;

type Route = { method: Method; segments: string[]; run: (ctx: { params: Record<string, string>; body: unknown }) => Response | Promise<Response> };

export class Router {
  private readonly routes: Route[] = [];

  get<P extends string>(path: P, handler: Handler<P>): this {
    // TODO: register the route
    return this;
  }

  post<P extends string>(path: P, handler: Handler<P>): this {
    // TODO: register the route
    return this;
  }

  // TODO: find the first route whose method and path match (params are URI-decoded, "/a/b/" and "/a/b" differ).
  //  - no path matches                      -> 404 { error: "not found" }
  //  - the path matches but not the method  -> 405 { error: "method not allowed" } with headers { allow: "GET, POST" }
  //                                            (the methods registered for that path, sorted, joined by ", ")
  //  - the handler throws or rejects        -> 500 { error: "internal error" } (never leak the message)
  async handle(method: Method, url: string, body: unknown = undefined): Promise<Response> {
    return { status: 200, body: null };
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Router } from "./main.ts";

function buildRouter(): Router {
  return new Router()
    .get("/users/:id", ({ params }) => ({ status: 200, body: { id: params.id } }))
    .post("/users/:id", async ({ params, body }) => ({ status: 201, body: { id: params.id, body } }))
    .get("/users/:id/posts/:postId", ({ params }) => ({ status: 200, body: \`\${params.id}:\${params.postId}\` }))
    .get("/boom", () => {
      throw new Error("db password is hunter2");
    })
    .get("/async-boom", async () => {
      throw new Error("also secret");
    });
}

test("routes by method and path, with typed params", async () => {
  const router = buildRouter();
  assert.deepEqual(await router.handle("GET", "/users/7"), { status: 200, body: { id: "7" } });
  assert.deepEqual(await router.handle("GET", "/users/7/posts/9"), { status: 200, body: "7:9" });
  assert.deepEqual(await router.handle("POST", "/users/7", { name: "Asha" }), {
    status: 201,
    body: { id: "7", body: { name: "Asha" } },
  });
});

test("params are URI-decoded", async () => {
  const response = await buildRouter().handle("GET", "/users/a%20b");
  assert.deepEqual(response.body, { id: "a b" });
});

test("unknown paths are 404", async () => {
  const router = buildRouter();
  assert.deepEqual(await router.handle("GET", "/nope"), { status: 404, body: { error: "not found" } });
  assert.equal((await router.handle("GET", "/users/7/")).status, 404);
});

test("a known path with the wrong method is 405 with an allow header", async () => {
  const router = buildRouter();
  const response = await router.handle("POST", "/users/7/posts/9");
  assert.equal(response.status, 405);
  assert.deepEqual(response.headers, { allow: "GET" });
  assert.deepEqual((await router.handle("POST", "/boom")).headers, { allow: "GET" });
  const both = new Router().get("/x", () => ({ status: 200, body: 1 })).post("/x", () => ({ status: 200, body: 2 }));
  assert.equal((await both.handle("GET", "/x")).status, 200);
});

test("thrown errors become a generic 500", async () => {
  const router = buildRouter();
  for (const url of ["/boom", "/async-boom"]) {
    assert.deepEqual(await router.handle("GET", url), { status: 500, body: { error: "internal error" } });
  }
});

test("handlers only see the params in their own path", () => {
  new Router()
    // @ts-expect-error \`userId\` is not a parameter of "/users/:id"
    .get("/users/:id", ({ params }) => ({ status: 200, body: params.userId }))
    // @ts-expect-error "/health" has no parameters at all
    .get("/health", ({ params }) => ({ status: 200, body: params.id }));
});`,
          hints: [
            "Write a `matchSegments(segments, url)` helper that returns the params or `null`, like `matchRoute`.",
            "Loop over every route: collect the methods of routes whose path matched but whose method did not. Run the first full match; only if none ran, answer 405 (when the set is non-empty) or 404.",
            "`return await route.run(...)` inside `try`, so a rejected promise is caught as well as a synchronous throw.",
          ],
          solution: `export type ParamsOf<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\` ? Param | ParamsOf<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Param}\` ? Param
  : never;
export type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };

export type Method = "GET" | "POST";
export type Response = { status: number; body: unknown; headers?: Record<string, string> };
export type RouteContext<Path extends string> = { params: RouteParams<Path>; body: unknown };
export type Handler<Path extends string> = (ctx: RouteContext<Path>) => Response | Promise<Response>;

type Route = { method: Method; segments: string[]; run: (ctx: { params: Record<string, string>; body: unknown }) => Response | Promise<Response> };

function matchSegments(segments: string[], url: string): Record<string, string> | null {
  const parts = url.split("/");
  if (parts.length !== segments.length) return null;
  const params: Record<string, string> = {};
  for (const [index, segment] of segments.entries()) {
    const actual = parts[index]!;
    if (segment.startsWith(":")) params[segment.slice(1)] = decodeURIComponent(actual);
    else if (segment !== actual) return null;
  }
  return params;
}

export class Router {
  private readonly routes: Route[] = [];

  get<P extends string>(path: P, handler: Handler<P>): this {
    return this.add("GET", path, handler as Route["run"]);
  }

  post<P extends string>(path: P, handler: Handler<P>): this {
    return this.add("POST", path, handler as Route["run"]);
  }

  private add(method: Method, path: string, run: Route["run"]): this {
    this.routes.push({ method, segments: path.split("/"), run });
    return this;
  }

  async handle(method: Method, url: string, body: unknown = undefined): Promise<Response> {
    const allowed = new Set<Method>();
    for (const route of this.routes) {
      const params = matchSegments(route.segments, url);
      if (!params) continue;
      if (route.method !== method) {
        allowed.add(route.method);
        continue;
      }
      try {
        return await route.run({ params, body });
      } catch {
        return { status: 500, body: { error: "internal error" } };
      }
    }
    if (allowed.size > 0) {
      return { status: 405, body: { error: "method not allowed" }, headers: { allow: [...allowed].sort().join(", ") } };
    }
    return { status: 404, body: { error: "not found" } };
  }
}`,
          explain: "This is the skeleton of every HTTP framework: match, dispatch, and an error boundary. Generic methods keep the path literal, so the handler is checked against the right `RouteParams<P>`, while the stored routes are loosely typed. Distinguishing 404 from 405 needs a second pass over the same matches, which is why the matcher is its own function.",
        },
      ],
      interview: [
        { q: "How can TypeScript type route params from a path string?", a: "With a generic parameter `P extends string` that keeps the literal path, and a recursive template literal conditional type that uses `infer` to peel off each `:name`. The union of names is then mapped to `{ [K in Names]: string }`. Hono and Fastify-style routers do this, whereas Express types params as a generic string index signature." },
        { q: "How do you type middleware that adds fields to the request, without optional properties and non-null assertions?", a: "Model a middleware as requiring a context and providing an addition, `Middleware<Ctx, Added>`, and let a builder return a pipeline typed `Ctx & Added`. The handler is only callable with the intersection, so if it compiles the middleware has run. In Express the usual `req.user?: User` plus `req.user!` gives no such guarantee." },
        { q: "How does this map to NestJS?", a: "NestJS gets the same result with decorators and the framework's execution pipeline: guards (authentication and authorization), interceptors, pipes (validation and transformation) and exception filters wrap the handler, and param decorators like `@Param()`, `@Body()` and a custom `@CurrentUser()` inject values. The typing is declared on the handler parameters by you, not inferred from the route, so a mismatch between a `@Param(\"id\")` and the parameter type is not caught by the compiler." },
      ],
    },
    {
      id: "dependency-injection",
      title: "Dependency injection with types",
      summary: "Constructor injection against interfaces, a typed container with tokens and lifetimes, cycle detection, test doubles, and how NestJS providers and modules map onto it.",
      minutes: 45,
      theory: [
        { type: "p", text: "**Dependency injection** means a class receives the things it needs instead of creating them. That is all. A container is just a convenience for wiring many such classes together. In Go you do this with a constructor function that takes interfaces; in TypeScript it is the same idea, and structural typing makes it even lighter, because any object with the right methods is a valid test double." },
        { type: "code", label: "hard-wired versus injected", code: `// Without DI: the class builds its own collaborators. Hard to test, hard to swap.
class OrderService {
  private repo = new PostgresOrderRepo(new Pool(process.env.DATABASE_URL));
  private mailer = new SmtpMailer();
}

// With constructor injection: the class declares what it needs, as interfaces.
class OrderService {
  private readonly repo: OrderRepo;
  private readonly mailer: Mailer;
  constructor(repo: OrderRepo, mailer: Mailer) {
    this.repo = repo;
    this.mailer = mailer;
  }
}
// In a test: new OrderService(new InMemoryOrderRepo(), { send: async () => {} })
// Go readers: same as a struct whose fields are interfaces, filled in by a constructor func.` },
        { type: "p", text: "A container maps a **key** to a provider, and the key must exist at runtime. An `interface Logger` does not, so we create a `Token<Logger>`: a small object whose type parameter is a *phantom* (only the compiler reads it). `register(token, factory)` and `resolve(token)` then infer `T` from the token, so wrong factories and wrong uses are compile errors, with no casts at call sites." },
        { type: "code", label: "typed tokens", code: `// Interfaces are erased at runtime, so they cannot be used as a lookup key. A token is a runtime
// value that carries the type as a phantom parameter:
type Token<T> = { readonly name: string; readonly id: symbol; readonly __type?: T };
const LOGGER = token<Logger>("Logger");

container.register(LOGGER, () => new ConsoleLogger()); // T inferred from the token: Logger
const logger = container.resolve(LOGGER);              // typed Logger, no cast at the call site
container.register(LOGGER, () => 42);                  // error TS2322: number is not a Logger` },
        { type: "tip", text: "Declare dependencies as small interfaces owned by the consumer (`Clock`, `Mailer`, `UserRepository`). The class is then testable with a three-line object literal, and the concrete `SmtpMailer` is chosen in one place: the **composition root**." },
        { type: "warn", text: "Parameter properties (`constructor(private readonly repo: Repo) {}`) are not erasable syntax, so Node's type stripping cannot run them. In runnable code declare the fields and assign them in the constructor, as the examples here do. Frameworks that compile with tsc or SWC (NestJS) accept the shorthand." },
        { type: "code", label: "lifetimes, cycles, captive dependencies", code: `// A circular dependency (A needs B, B needs A) recurses forever unless detected.
// Track the tokens being resolved; seeing one twice is a cycle:
//   resolve(A) -> resolve(B) -> resolve(A)   =>  "circular dependency: A -> B -> A"
// Nest has the same problem and offers forwardRef(() => B), but a cycle usually means the two
// classes should be split, or a third class extracted that both depend on.

// Lifetimes:
//   singleton  one instance per container (config, db pool, loggers). Must not hold per-request state.
//   transient  a new instance on every resolve (cheap stateless helpers, builders).
//   scoped     one instance per scope, such as an HTTP request (Nest Scope.REQUEST).
// A singleton that depends on a scoped provider is a classic bug (the "captive dependency").` },
        { type: "list", items: [
            "`@Injectable()` marks a class as a **provider**; `providers: [...]` in a `@Module` is `register`.",
            "A class used as its own token (`providers: [OrdersService]`) works because the class exists at runtime; interfaces need `{ provide: TOKEN, useClass | useValue | useFactory }` and `@Inject(TOKEN)`.",
            "`useFactory` with `inject: [A, B]` is our `provide(token, [A, B], (a, b) => ...)`.",
            "Modules add **encapsulation**: a provider is visible outside its module only if exported, and the module must import the module that exports it.",
            "Default scope is singleton; `Scope.REQUEST` and `Scope.TRANSIENT` correspond to scoped and transient lifetimes.",
          ] },
        { type: "code", label: "NestJS providers, modules and reflect-metadata", code: `// NestJS: the container is built from metadata.
@Injectable()                              // marks the class as a provider
export class OrdersService {
  constructor(
    private readonly repo: OrdersRepository,          // class as token: Nest reads the param type
    @Inject(MAILER) private readonly mailer: Mailer,  // interface: needs an explicit token
  ) {}
}

@Module({
  providers: [
    OrdersService,
    { provide: MAILER, useClass: SmtpMailer },                         // token -> class
    { provide: "CONFIG", useValue: { currency: "INR" } },              // token -> value
    { provide: DB, useFactory: (cfg: Config) => connect(cfg.url), inject: [Config] }, // token -> factory
  ],
  exports: [OrdersService],                // visible to modules that import this one
})
export class OrdersModule {}

// How does Nest know \`OrdersRepository\` is the first constructor argument's type? With
// \`emitDecoratorMetadata\`, tsc emits \`design:paramtypes\` for decorated classes, and the
// \`reflect-metadata\` package stores/reads it (Reflect.getMetadata("design:paramtypes", OrdersService)).
// Interfaces and type aliases have no runtime value, so metadata for them is \`Object\`: hence @Inject(token).` },
        { type: "p", text: "Where does Nest learn what a constructor needs? From **metadata**. With `emitDecoratorMetadata`, the compiler writes the constructor parameter types (as runtime class references) into `design:paramtypes` for each decorated class, and the `reflect-metadata` package provides `Reflect.defineMetadata`/`getMetadata` to store and read them. That is why a `@Injectable()` decorator must be present, and why type-only imports of a class break injection." },
        { type: "warn", text: "Test doubles are the payoff. Prefer overriding a provider in a test module (`Test.createTestingModule(...).overrideProvider(MAILER).useValue(fake)`) or constructing the class by hand with fakes. Avoid module-level singletons and `new` inside methods, which make both impossible." },
      ],
      example: {
        title: "A typed container with constructor injection",
        code: `type Token<T> = { readonly name: string; readonly id: symbol; readonly __type?: T };
const token = <T>(name: string): Token<T> => ({ name, id: Symbol(name) });

type Lifetime = "singleton" | "transient";
type Factory<T> = (container: Container) => T;
type Provider = { factory: Factory<unknown>; lifetime: Lifetime };

class Container {
  private readonly providers = new Map<symbol, Provider>();
  private readonly singletons = new Map<symbol, unknown>();

  register<T>(token: Token<T>, factory: Factory<T>, lifetime: Lifetime = "singleton"): this {
    this.providers.set(token.id, { factory, lifetime });
    return this;
  }

  resolve<T>(token: Token<T>): T {
    const provider = this.providers.get(token.id);
    if (!provider) throw new Error(\`no provider for \${token.name}\`);
    if (provider.lifetime === "transient") return provider.factory(this) as T;
    if (!this.singletons.has(token.id)) this.singletons.set(token.id, provider.factory(this));
    return this.singletons.get(token.id) as T;
  }
}

// --- interfaces describe what a class needs, not who provides it ---
interface Logger {
  info(message: string): void;
}
interface UserRepository {
  findName(id: number): string | undefined;
}

const LOGGER = token<Logger>("Logger");
const USERS = token<UserRepository>("UserRepository");
const GREETER = token<Greeter>("Greeter");

class Greeter {
  private readonly users: UserRepository;
  private readonly logger: Logger;

  // constructor injection with explicit assignment (parameter properties are not erasable syntax)
  constructor(users: UserRepository, logger: Logger) {
    this.users = users;
    this.logger = logger;
  }

  greet(id: number): string {
    const name = this.users.findName(id);
    this.logger.info(\`greet(\${id})\`);
    return name ? \`Hello, \${name}!\` : "Hello, stranger!";
  }
}

// --- the composition root: the only place that knows the concrete classes ---
function buildContainer(logger: Logger): Container {
  return new Container()
    .register(LOGGER, () => logger)
    .register(USERS, () => ({ findName: (id) => (id === 1 ? "Asha" : undefined) }))
    .register(GREETER, (c) => new Greeter(c.resolve(USERS), c.resolve(LOGGER)));
}

const lines: string[] = [];
const container = buildContainer({ info: (message) => lines.push(message) });

const greeter = container.resolve(GREETER);
console.log(greeter.greet(1));
console.log(greeter.greet(2));
console.log(container.resolve(GREETER) === greeter); // singleton: same instance
console.log(lines.join(", "));

try {
  container.resolve(token<string>("Missing"));
} catch (e: unknown) {
  console.log(e instanceof Error ? e.message : "unknown error");
}

const misuse = () =>
  // @ts-expect-error a UserRepository is not a Logger, so this registration is rejected
  container.register(LOGGER, () => ({ findName: () => "x" }));
void misuse;`,
        output: `Hello, Asha!
Hello, stranger!
true
greet(1), greet(2)
no provider for Missing`,
        notes: [
          "`container.resolve(GREETER)` is typed `Greeter` because `GREETER` is a `Token<Greeter>`. Nothing is cast at the call site; the single cast per provider lives inside the container.",
          "`Greeter` depends on the `UserRepository` and `Logger` **interfaces**, so the container wiring (the composition root) is the only code that names concrete implementations. Replacing the logger with a recording one is a one-line change.",
          "A singleton is built on the first `resolve` and reused, which is why the `===` check prints `true`. Register with `\"transient\"` to get a new instance each time.",
        ],
      },
      challenges: [
        {
          id: "inject",
          title: "Inject the clock and the logger",
          task: "`TokenService` creates its own `SystemClock` and writes to `console.log`, so it cannot be tested. Change it to receive a `Clock` and a `Logger` through its constructor (assign them to `private readonly` fields) and use them. The program at the bottom already passes fakes.",
          starterErrors: ["TS2554"],
          starter: `interface Clock {
  now(): number; // epoch milliseconds
}
interface Logger {
  info(message: string): void;
}

class SystemClock implements Clock {
  now(): number {
    return Date.now();
  }
}

type AccessToken = { userId: string; expiresAt: number };

// TODO: stop hard-coding the clock and console. Receive a Clock and a Logger through the constructor
// (assign them to private readonly fields) and use them. The program below already passes them in.
class TokenService {
  private readonly clock: Clock = new SystemClock();

  issue(userId: string, ttlMs: number): AccessToken {
    console.log(\`issued token for \${userId}\`);
    return { userId, expiresAt: this.clock.now() + ttlMs };
  }

  isExpired(token: AccessToken): boolean {
    return this.clock.now() >= token.expiresAt;
  }
}

let currentTime = 1_000_000;
const fakeClock: Clock = { now: () => currentTime };
const logs: string[] = [];
const recordingLogger: Logger = { info: (message) => logs.push(message) };

const service = new TokenService(fakeClock, recordingLogger);
const token = service.issue("u1", 5_000);
console.log(token.expiresAt);
console.log(service.isExpired(token));
currentTime += 5_000;
console.log(service.isExpired(token));
console.log(logs);`,
          expected: `1005000
false
true
[ 'issued token for u1' ]`,
          hints: [
            "Add `constructor(clock: Clock, logger: Logger)` and assign `this.clock` and `this.logger`.",
            "Replace `console.log(...)` in `issue` with `this.logger.info(...)`, and drop the field initialiser `new SystemClock()`.",
          ],
          solution: `interface Clock {
  now(): number; // epoch milliseconds
}
interface Logger {
  info(message: string): void;
}

class SystemClock implements Clock {
  now(): number {
    return Date.now();
  }
}

type AccessToken = { userId: string; expiresAt: number };

class TokenService {
  private readonly clock: Clock;
  private readonly logger: Logger;

  constructor(clock: Clock, logger: Logger) {
    this.clock = clock;
    this.logger = logger;
  }

  issue(userId: string, ttlMs: number): AccessToken {
    this.logger.info(\`issued token for \${userId}\`);
    return { userId, expiresAt: this.clock.now() + ttlMs };
  }

  isExpired(token: AccessToken): boolean {
    return this.clock.now() >= token.expiresAt;
  }
}

let currentTime = 1_000_000;
const fakeClock: Clock = { now: () => currentTime };
const logs: string[] = [];
const recordingLogger: Logger = { info: (message) => logs.push(message) };

const service = new TokenService(fakeClock, recordingLogger);
const token = service.issue("u1", 5_000);
console.log(token.expiresAt);
console.log(service.isExpired(token));
currentTime += 5_000;
console.log(service.isExpired(token));
console.log(logs);

// in production the composition root would pass: new TokenService(new SystemClock(), consoleLogger)`,
          explain: "Depending on the `Clock` and `Logger` interfaces instead of concrete classes makes time and logging controllable: the program uses a fake clock it can advance, and a recording logger it can inspect. The `SystemClock` is still needed in production, but only the composition root creates it. Explicit field assignment keeps the class runnable under Node's type stripping.",
        },
        {
          id: "container",
          title: "Build the container",
          task: "Implement `Container.register` and `Container.resolve`. `T` is inferred from the token, singletons are built once and cached, transients are built on every call, factories receive the container, and an unregistered token throws `no provider for <name>`. The tests use `@ts-expect-error` to prove that a factory of the wrong type is rejected.",
          check: "test",
          starter: `export type Token<T> = { readonly name: string; readonly id: symbol; readonly __type?: T };
export const token = <T>(name: string): Token<T> => ({ name, id: Symbol(name) });

export type Lifetime = "singleton" | "transient";
export type Factory<T> = (container: Container) => T;

export class Container {
  // TODO: store providers by token id: { factory, lifetime }, and cache singleton instances

  // TODO: register a provider. T comes from the token, so the factory must return a T. Default lifetime: singleton.
  register<T>(token: Token<T>, factory: Factory<T>, lifetime: Lifetime = "singleton"): this {
    return this;
  }

  // TODO: singleton -> build once and reuse; transient -> build on every call.
  // An unregistered token throws new Error(\`no provider for \${token.name}\`).
  resolve<T>(token: Token<T>): T {
    throw new Error("TODO");
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Container, token } from "./main.ts";

interface Counter {
  next(): number;
}
const COUNTER = token<Counter>("Counter");
const NAME = token<string>("Name");
const GREETING = token<string>("Greeting");

const makeCounter = (): Counter => {
  let n = 0;
  return { next: () => ++n };
};

test("resolve returns what the factory built", () => {
  const container = new Container().register(NAME, () => "Asha");
  assert.equal(container.resolve(NAME), "Asha");
});

test("singletons are built once, transients every time", () => {
  let builds = 0;
  const container = new Container()
    .register(COUNTER, () => {
      builds++;
      return makeCounter();
    })
    .register(NAME, () => \`n\${++builds}\`, "transient");
  assert.equal(container.resolve(COUNTER), container.resolve(COUNTER));
  assert.equal(builds, 1);
  assert.notEqual(container.resolve(NAME), container.resolve(NAME));
  assert.equal(builds, 3);
});

test("factories receive the container to resolve their own dependencies", () => {
  const container = new Container()
    .register(NAME, () => "Asha")
    .register(GREETING, (c) => \`Hello, \${c.resolve(NAME)}!\`);
  assert.equal(container.resolve(GREETING), "Hello, Asha!");
});

test("an unregistered token throws a readable error", () => {
  assert.throws(() => new Container().resolve(NAME), { message: "no provider for Name" });
});

test("two tokens with the same name are different tokens", () => {
  const other = token<string>("Name");
  const container = new Container().register(NAME, () => "a");
  assert.throws(() => container.resolve(other));
});

test("the token decides the type", () => {
  const container = new Container();
  // @ts-expect-error the NAME token is for strings, not numbers
  container.register(NAME, () => 42);
  container.register(NAME, () => "ok");
  // @ts-expect-error resolve returns a string, not a number
  const n: number = container.resolve(NAME);
  void n;
});`,
          hints: [
            "Keep two `Map<symbol, ...>`: one for providers (`{ factory, lifetime }`), one for singleton instances. Key them by `token.id`, because two tokens may share a name.",
            "Store factories loosely (`Factory<unknown>`) and cast the result once in `resolve`: `as T`.",
            "For singletons, check `singletons.has(token.id)` before calling the factory, so a factory that returns `undefined` is still cached.",
          ],
          solution: `export type Token<T> = { readonly name: string; readonly id: symbol; readonly __type?: T };
export const token = <T>(name: string): Token<T> => ({ name, id: Symbol(name) });

export type Lifetime = "singleton" | "transient";
export type Factory<T> = (container: Container) => T;
type Provider = { factory: Factory<unknown>; lifetime: Lifetime };

export class Container {
  private readonly providers = new Map<symbol, Provider>();
  private readonly singletons = new Map<symbol, unknown>();

  register<T>(token: Token<T>, factory: Factory<T>, lifetime: Lifetime = "singleton"): this {
    this.providers.set(token.id, { factory, lifetime });
    return this;
  }

  resolve<T>(token: Token<T>): T {
    const provider = this.providers.get(token.id);
    if (!provider) throw new Error(\`no provider for \${token.name}\`);
    if (provider.lifetime === "transient") return provider.factory(this) as T;
    if (!this.singletons.has(token.id)) this.singletons.set(token.id, provider.factory(this));
    return this.singletons.get(token.id) as T;
  }
}`,
          explain: "The public signatures carry the type safety (`Token<T>` in, `Factory<T>` in, `T` out) and the internals are loosely typed behind them, with one cast at the boundary. Keying by a unique `symbol` rather than the name prevents accidental collisions. This is the same shape as a Nest provider registry in about twenty lines.",
        },
        {
          id: "provide",
          title: "Type a factory provider from its tokens",
          task: "NestJS lets you write `{ provide, useFactory: (a, b) => ..., inject: [A, B] }`. Implement the type `Resolved<Deps>` so that the factory in `provide(token, deps, factory)` receives one correctly typed argument per dependency token, in order. The checks below the marker must compile.",
          check: "types",
          starterErrors: ["TS2344","TS18046","TS2345"],
          starter: `type Token<T> = { readonly name: string; readonly __type?: T };
declare function token<T>(name: string): Token<T>;

interface Config {
  databaseUrl: string;
}
interface Logger {
  info(message: string): void;
}
interface Db {
  query(sql: string): Promise<unknown[]>;
}

const CONFIG = token<Config>("Config");
const LOGGER = token<Logger>("Logger");
const DB = token<Db>("Db");

type Provider<T> = { token: Token<T>; deps: readonly Token<unknown>[]; factory: (...args: never[]) => T };

// TODO: turn a tuple of tokens into the tuple of the types they carry:
// Resolved<[Token<Config>, Token<Logger>]> is [Config, Logger]
type Resolved<Deps extends readonly Token<unknown>[]> = unknown[];

// Like Nest's { provide, useFactory, inject: [...] }: the factory receives one argument per dependency token.
declare function provide<T, const Deps extends readonly Token<unknown>[]>(
  token: Token<T>,
  deps: Deps,
  factory: (...args: Resolved<Deps>) => T,
): Provider<T>;

declare function connect(url: string, logger: Logger): Db;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const dbProvider = provide(DB, [CONFIG, LOGGER], (config, logger) => {
  type _config = Expect<Equal<typeof config, Config>>;
  type _logger = Expect<Equal<typeof logger, Logger>>;
  return connect(config.databaseUrl, logger);
});
type _provides = Expect<Equal<typeof dbProvider, Provider<Db>>>;

const noDeps = provide(CONFIG, [], () => ({ databaseUrl: "postgres://localhost/app" }));
void noDeps;

// @ts-expect-error the factory must return a Logger, not a string
provide(LOGGER, [CONFIG], (config) => config.databaseUrl);

// @ts-expect-error the factory asks for two dependencies but only one token is listed
provide(DB, [CONFIG], (config, logger) => connect(config.databaseUrl, logger));

// @ts-expect-error the dependencies are given in the order Logger, Config
provide(DB, [LOGGER, CONFIG], (config, logger) => connect(config.databaseUrl, logger));`,
          hints: [
            "A mapped type over a tuple type maps each element: `{ [K in keyof Deps]: ... }` gives a tuple again.",
            "Read the type out of a token with `Deps[K] extends Token<infer T> ? T : never`.",
            "`const Deps` makes the array literal a readonly tuple, so add `-readonly` in the mapped type to get a plain tuple usable as rest parameters.",
          ],
          solution: `type Token<T> = { readonly name: string; readonly __type?: T };
declare function token<T>(name: string): Token<T>;

interface Config {
  databaseUrl: string;
}
interface Logger {
  info(message: string): void;
}
interface Db {
  query(sql: string): Promise<unknown[]>;
}

const CONFIG = token<Config>("Config");
const LOGGER = token<Logger>("Logger");
const DB = token<Db>("Db");

type Provider<T> = { token: Token<T>; deps: readonly Token<unknown>[]; factory: (...args: never[]) => T };

// TODO: turn a tuple of tokens into the tuple of the types they carry:
// Resolved<[Token<Config>, Token<Logger>]> is [Config, Logger]
type Resolved<Deps extends readonly Token<unknown>[]> = { -readonly [K in keyof Deps]: Deps[K] extends Token<infer T> ? T : never };

// Like Nest's { provide, useFactory, inject: [...] }: the factory receives one argument per dependency token.
declare function provide<T, const Deps extends readonly Token<unknown>[]>(
  token: Token<T>,
  deps: Deps,
  factory: (...args: Resolved<Deps>) => T,
): Provider<T>;

declare function connect(url: string, logger: Logger): Db;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

const dbProvider = provide(DB, [CONFIG, LOGGER], (config, logger) => {
  type _config = Expect<Equal<typeof config, Config>>;
  type _logger = Expect<Equal<typeof logger, Logger>>;
  return connect(config.databaseUrl, logger);
});
type _provides = Expect<Equal<typeof dbProvider, Provider<Db>>>;

const noDeps = provide(CONFIG, [], () => ({ databaseUrl: "postgres://localhost/app" }));
void noDeps;

// @ts-expect-error the factory must return a Logger, not a string
provide(LOGGER, [CONFIG], (config) => config.databaseUrl);

// @ts-expect-error the factory asks for two dependencies but only one token is listed
provide(DB, [CONFIG], (config, logger) => connect(config.databaseUrl, logger));

// @ts-expect-error the dependencies are given in the order Logger, Config
provide(DB, [LOGGER, CONFIG], (config, logger) => connect(config.databaseUrl, logger));`,
          explain: "Mapped types applied to a tuple are homomorphic: they keep the tuple's length and order and transform each element. That is how a list of tokens becomes the list of the types they carry, and why the compiler rejects a swapped order or a missing dependency. NestJS's own `inject: [...]` is untyped, so this is something you gain by writing the container yourself.",
        },
        {
          id: "cycles",
          title: "Cycle detection and test overrides",
          task: "Extend the container. `resolve` must detect circular dependencies and throw `circular dependency: A -> B -> A` (a shared dependency in a diamond is not a cycle, and a failed resolve must not corrupt later ones). `override(token, factory)` replaces an existing provider, keeps its lifetime, and clears cached singletons so earlier-built services pick up the replacement.",
          check: "test",
          starter: `export type Token<T> = { readonly name: string; readonly id: symbol; readonly __type?: T };
export const token = <T>(name: string): Token<T> => ({ name, id: Symbol(name) });

export type Lifetime = "singleton" | "transient";
export type Factory<T> = (container: Container) => T;
type Provider = { factory: Factory<unknown>; lifetime: Lifetime };

export class Container {
  private readonly providers = new Map<symbol, Provider>();
  private readonly singletons = new Map<symbol, unknown>();

  register<T>(token: Token<T>, factory: Factory<T>, lifetime: Lifetime = "singleton"): this {
    this.providers.set(token.id, { factory, lifetime });
    return this;
  }

  // TODO: replace the provider for \`token\` (it must already exist, otherwise throw \`no provider for \${token.name}\`)
  // and forget every cached singleton, so that services built earlier are rebuilt with the replacement.
  override<T>(token: Token<T>, factory: Factory<T>): this {
    throw new Error("TODO");
  }

  // TODO: detect cycles. Keep a stack of the tokens being resolved right now; asking for one that is
  // already on the stack throws new Error(\`circular dependency: \${names.join(" -> ")}\`),
  // for example "circular dependency: A -> B -> A". The stack must be cleaned up even when a factory throws.
  resolve<T>(token: Token<T>): T {
    const provider = this.providers.get(token.id);
    if (!provider) throw new Error(\`no provider for \${token.name}\`);
    if (provider.lifetime === "transient") return provider.factory(this) as T;
    if (!this.singletons.has(token.id)) this.singletons.set(token.id, provider.factory(this));
    return this.singletons.get(token.id) as T;
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Container, token } from "./main.ts";

interface Logger {
  info(message: string): void;
}
interface Mailer {
  send(to: string): string;
}

const A = token<string>("A");
const B = token<string>("B");
const C = token<string>("C");
const D = token<string>("D");

test("a cycle is reported with its path", () => {
  const container = new Container()
    .register(A, (c) => c.resolve(B))
    .register(B, (c) => c.resolve(A));
  assert.throws(() => container.resolve(A), { message: "circular dependency: A -> B -> A" });
});

test("a provider that needs itself is a cycle too", () => {
  const container = new Container().register(A, (c) => c.resolve(A));
  assert.throws(() => container.resolve(A), { message: "circular dependency: A -> A" });
});

test("a shared dependency (diamond) is not a cycle", () => {
  const container = new Container()
    .register(A, (c) => \`\${c.resolve(B)}+\${c.resolve(C)}\`)
    .register(B, (c) => \`b(\${c.resolve(D)})\`)
    .register(C, (c) => \`c(\${c.resolve(D)})\`)
    .register(D, () => "d", "transient");
  assert.equal(container.resolve(A), "b(d)+c(d)");
});

test("the container still works after a failed resolve", () => {
  const container = new Container()
    .register(A, (c) => c.resolve(B))
    .register(B, (c) => c.resolve(A))
    .register(C, () => "fine")
    .register(D, () => {
      throw new Error("boom");
    });
  assert.throws(() => container.resolve(A), { message: "circular dependency: A -> B -> A" });
  assert.throws(() => container.resolve(A), { message: "circular dependency: A -> B -> A" });
  assert.throws(() => container.resolve(D), { message: "boom" });
  assert.equal(container.resolve(C), "fine");
  assert.throws(() => container.resolve(D), { message: "boom" });
});

const LOGGER = token<Logger>("Logger");
const MAILER = token<Mailer>("Mailer");

function buildContainer(sent: string[]): Container {
  return new Container()
    .register(LOGGER, () => ({ info: () => {} }))
    .register(MAILER, () => ({ send: (to) => \`smtp:\${to}\` }))
    .register(A, (c) => {
      const mailer = c.resolve(MAILER);
      c.resolve(LOGGER).info("building A");
      sent.push("built");
      return mailer.send("asha");
    });
}

test("override swaps a provider and rebuilds what was already resolved", () => {
  const sent: string[] = [];
  const container = buildContainer(sent);
  assert.equal(container.resolve(A), "smtp:asha");
  container.override(MAILER, () => ({ send: (to) => \`fake:\${to}\` }));
  assert.equal(container.resolve(A), "fake:asha");
  assert.deepEqual(sent, ["built", "built"]);
});

test("override keeps the lifetime and needs an existing provider", () => {
  let builds = 0;
  const container = new Container().register(A, () => \`a\${++builds}\`, "transient");
  container.override(A, () => \`x\${++builds}\`);
  assert.notEqual(container.resolve(A), container.resolve(A));
  assert.throws(() => container.override(B, () => "b"), { message: "no provider for B" });
});

test("override is typed by the token as well", () => {
  const container = buildContainer([]);
  // @ts-expect-error a Mailer needs a send method
  container.override(MAILER, () => ({ info: () => {} }));
});`,
          hints: [
            "Keep a stack (array) of tokens currently being resolved. If the requested token is already on it, the cycle is `[...stack, token]`.",
            "Push before calling the factory and pop in a `finally` block, so a throwing factory does not leave the token stuck on the stack.",
            "A diamond resolves the same token twice, but never while it is already on the stack, so a stack (not a \"seen\" set) is the right structure.",
          ],
          solution: `export type Token<T> = { readonly name: string; readonly id: symbol; readonly __type?: T };
export const token = <T>(name: string): Token<T> => ({ name, id: Symbol(name) });

export type Lifetime = "singleton" | "transient";
export type Factory<T> = (container: Container) => T;
type Provider = { factory: Factory<unknown>; lifetime: Lifetime };

export class Container {
  private readonly providers = new Map<symbol, Provider>();
  private readonly singletons = new Map<symbol, unknown>();
  private readonly resolving: Token<unknown>[] = [];

  register<T>(token: Token<T>, factory: Factory<T>, lifetime: Lifetime = "singleton"): this {
    this.providers.set(token.id, { factory, lifetime });
    return this;
  }

  override<T>(token: Token<T>, factory: Factory<T>): this {
    const existing = this.providers.get(token.id);
    if (!existing) throw new Error(\`no provider for \${token.name}\`);
    this.providers.set(token.id, { factory, lifetime: existing.lifetime });
    this.singletons.clear();
    return this;
  }

  resolve<T>(token: Token<T>): T {
    const provider = this.providers.get(token.id);
    if (!provider) throw new Error(\`no provider for \${token.name}\`);
    if (this.resolving.some((t) => t.id === token.id)) {
      const names = [...this.resolving, token].map((t) => t.name);
      throw new Error(\`circular dependency: \${names.join(" -> ")}\`);
    }
    this.resolving.push(token);
    try {
      if (provider.lifetime === "transient") return provider.factory(this) as T;
      if (!this.singletons.has(token.id)) this.singletons.set(token.id, provider.factory(this));
      return this.singletons.get(token.id) as T;
    } finally {
      this.resolving.pop();
    }
  }
}`,
          explain: "Without detection a cycle ends in a `RangeError: Maximum call stack size exceeded` that says nothing about which classes are involved. Tracking the resolution stack gives a precise path, and `finally` keeps the container usable afterwards. `override` is the test-double hook: clearing the singleton cache models what Nest's `overrideProvider` does, which is to build the module with the replacement in place from the start.",
        },
      ],
      interview: [
        { q: "Why does NestJS need `@Inject(TOKEN)` for interfaces but not for classes?", a: "Dependency injection needs a runtime key. A class exists at runtime, and with `emitDecoratorMetadata` TypeScript records constructor parameter types as class references in `design:paramtypes` (read through `reflect-metadata`), so Nest can look the class up. Interfaces and type aliases are erased and the metadata falls back to `Object`, so you provide a string, symbol or class token and name it explicitly with `@Inject`." },
        { q: "What is a captive dependency and how do you avoid it?", a: "A longer-lived provider holding a shorter-lived one: for example a singleton service that keeps a request-scoped or per-user object. It then reuses stale state across requests, or leaks data between users. Keep singletons stateless or dependent only on other singletons, pass per-request data as method arguments, and in Nest remember that request scope propagates up to every provider that injects a request-scoped one." },
        { q: "How does DI help you test, and what would you avoid?", a: "Classes depend on small interfaces, so a test passes an in-memory fake or an object literal (or overrides one provider in the testing module) and the unit runs without a database, network or real clock. Avoid `new` of collaborators inside methods, module-level singletons, and reading `process.env` or `Date.now()` directly in business logic; inject them as a `Config` or `Clock` instead." },
      ],
    },
    {
      id: "decorators-metadata",
      title: "Decorators & metadata",
      summary: "TC39 standard decorators in TypeScript 5+ and their context types, typed @log, @memoize-style and @validate decorators, and how NestJS uses the legacy form with reflect-metadata.",
      minutes: 45,
      theory: [
        { type: "p", text: "A **decorator** is a function applied to a class or class member when the class is *defined*. It receives the thing being decorated and may return a replacement. NestJS, Angular and TypeORM are built on them: `@Controller`, `@Get`, `@Injectable`, `@Entity`. TypeScript 5 added support for the **standard (TC39) decorators**, which differ from the older `experimentalDecorators` form that those frameworks still use." },
        { type: "warn", text: "Node's type stripping removes types but does **not** transform decorators, so a `.ts` file with `@decorator` does not run under `node main.ts`. Compile with `tsc`, or run through `tsx`, SWC or esbuild. That is why every challenge in this lesson is checked by the compiler only (`npx tsc --noEmit`)." },
        { type: "p", text: "Every standard decorator is called as `decorator(value, context)`. The `context` object says what is being decorated, and its **type** is how you constrain a decorator: a parameter typed `ClassMethodDecoratorContext` makes the decorator valid on methods only. Generic parameters (`This`, `Args`, `Return`) let it preserve the exact signature of whatever it wraps." },
        { type: "code", label: "the six kinds and their context types", code: `// Each kind receives (value, context) and the context type says what it decorates:
//   class     (target: Class,   context: ClassDecoratorContext<Class>)                    -> Class | void
//   method    (target: Method,  context: ClassMethodDecoratorContext<This, Method>)       -> Method | void
//   getter    (target: Getter,  context: ClassGetterDecoratorContext<This, Value>)        -> Getter | void
//   setter    (target: Setter,  context: ClassSetterDecoratorContext<This, Value>)        -> Setter | void
//   field     (target: undefined, context: ClassFieldDecoratorContext<This, Value>)       -> (initial: Value) => Value | void
//   accessor  (target: ClassAccessorDecoratorTarget<This, Value>, context: ClassAccessorDecoratorContext<This, Value>)
//                                                                                        -> ClassAccessorDecoratorResult | void
//
// Every context has: kind, name, static, private, access, addInitializer(fn), metadata.
function register(_target: undefined, context: ClassFieldDecoratorContext) {
  context.addInitializer(function () { /* runs for each instance, \`this\` is the instance */ });
}` },
        { type: "list", items: [
            "**Class** decorators may return a subclass or just register the class (a DI container, a route table).",
            "**Method** decorators return a replacement function. Type its `this` and `...args` so the original signature survives.",
            "**Field** decorators run an initializer per instance and may transform the initial value; they cannot see the instance.",
            "**`accessor`** (auto-accessor) fields give a decorator real `get` and `set` hooks, which fields do not. This is what reactive libraries use.",
            "`context.addInitializer(fn)` runs setup code per instance (or per class), and `context.metadata` is shared bookkeeping for the class.",
          ] },
        { type: "p", text: "`@retry(3)` is not a decorator. It is a call that **returns** one. A factory takes options and returns the decorator function, so write `function retry(times: number) { return function (target, context) { ... } }`. Types from the factory's arguments (`Args`, a path literal) flow into the returned decorator and can constrain the method it is applied to, which is how typed `@validate(check)` works below." },
        { type: "tip", text: "Evaluation order surprises people: decorator **expressions** are evaluated top to bottom, but the decorators are **applied** bottom to top, closest to the member first. With `@a @b method()`, `b` wraps the method and `a` wraps the result of `b`." },
        { type: "p", text: "NestJS compiles with `experimentalDecorators` and `emitDecoratorMetadata`. Legacy decorators have a different signature `(target, key, descriptor)` and add **parameter decorators** (`@Body()`, `@Param(\"id\")`). With `emitDecoratorMetadata`, tsc also writes `design:paramtypes`, `design:type` and `design:returntype` for decorated members, and the `reflect-metadata` package stores them. Nest reads that metadata at startup to build the route table, inject dependencies and know the DTO class for validation." },
        { type: "code", label: "legacy configuration and signature", code: `// tsconfig for STANDARD decorators (TS 5+): nothing special.
{ "compilerOptions": { "target": "ES2022", "strict": true } }

// tsconfig for LEGACY decorators (what NestJS, TypeORM and Angular compile with):
{ "compilerOptions": { "experimentalDecorators": true, "emitDecoratorMetadata": true } }

// Legacy signature: (target, propertyKey, descriptor). Different shape, different types.
function legacyLog(target: object, key: string, descriptor: PropertyDescriptor) {
  const original = descriptor.value;
  descriptor.value = function (...args: unknown[]) { return original.apply(this, args); };
}
// Legacy also has PARAMETER decorators (@Body(), @Param("id")); standard decorators do not.` },
        { type: "code", label: "how NestJS controllers use them", code: `import "reflect-metadata";                    // polyfills Reflect.defineMetadata / getMetadata

@Controller("users")                          // NestJS: class decorator stores the route prefix
export class UsersController {
  constructor(private readonly users: UsersService) {}   // emitDecoratorMetadata -> design:paramtypes

  @Get(":id")                                 // method decorator stores { method: GET, path: ":id" }
  @UseGuards(AuthGuard)
  findOne(@Param("id") id: string, @Query() query: ListQuery) {     // parameter decorators record argument positions
    return this.users.find(id);
  }

  @Post()
  @HttpCode(201)
  create(@Body() dto: CreateUserDto) {        // dto's class is saved as design:paramtypes for ValidationPipe
    return this.users.create(dto);
  }
}

// What @Get really does (simplified, legacy decorators):
export function Get(path = ""): MethodDecorator {
  return (target, key) => {
    const routes = Reflect.getMetadata("routes", target.constructor) ?? [];
    Reflect.defineMetadata("routes", [...routes, { method: "GET", path, handler: key }], target.constructor);
  };
}
// At bootstrap Nest scans the class, reads those entries, and registers the routes on Express or Fastify.` },
        { type: "warn", text: "Metadata emission only works for **classes**. A DTO typed as an `interface` or a type alias is erased to `Object`, so `ValidationPipe` cannot validate it. Use a class with `class-validator` decorators, and keep `import type` away from classes you inject." },
      ],
      example: {
        title: "log, retry, sealed and trimmed",
        code: `// Standard (TC39) decorators: no experimentalDecorators flag needed. Node cannot run them yet,
// so this lesson is checked by the compiler only: \`npx tsc --noEmit\`.

// A method decorator: receives the original method and a typed context, returns a replacement.
function log<This, Args extends unknown[], Return>(
  target: (this: This, ...args: Args) => Return,
  context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Return>,
) {
  const name = String(context.name);
  return function (this: This, ...args: Args): Return {
    console.log(\`-> \${name}(\${args.map(String).join(", ")})\`);
    const result = target.call(this, ...args);
    console.log(\`<- \${name} = \${String(result)}\`);
    return result;
  };
}

// A decorator factory: a function that takes options and returns the decorator.
function retry(times: number) {
  return function <This, Args extends unknown[], Return>(
    target: (this: This, ...args: Args) => Promise<Return>,
    _context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Promise<Return>>,
  ) {
    return async function (this: This, ...args: Args): Promise<Return> {
      let lastError: unknown;
      for (let attempt = 1; attempt <= times; attempt++) {
        try {
          return await target.call(this, ...args);
        } catch (error: unknown) {
          lastError = error;
        }
      }
      throw lastError;
    };
  };
}

// A class decorator: may return a replacement class, or just register or freeze it.
function sealed<T extends abstract new (...args: never[]) => object>(target: T, _context: ClassDecoratorContext<T>): void {
  Object.freeze(target);
  Object.freeze(target.prototype);
}

// A field decorator: returns an initializer that can transform the starting value.
function trimmed<This>(_target: undefined, _context: ClassFieldDecoratorContext<This, string>) {
  return function (this: This, initial: string): string {
    return initial.trim();
  };
}

@sealed
class PaymentGateway {
  @trimmed currency = "  INR ";

  @log
  fee(amount: number, percent: number): number {
    return Math.round((amount * percent) / 100);
  }

  @retry(3)
  async charge(orderId: string): Promise<string> {
    return \`charged \${orderId}\`;
  }
}

// The decorated methods keep their exact signatures:
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type _fee = Expect<Equal<Parameters<PaymentGateway["fee"]>, [amount: number, percent: number]>>;
type _charge = Expect<Equal<ReturnType<PaymentGateway["charge"]>, Promise<string>>>;

// and misuse is rejected by the context type:
class Misuse {
  // @ts-expect-error @log decorates methods only, not fields
  @log notAMethod = 1;
}

const gateway = new PaymentGateway();
console.log(gateway.currency, gateway.fee(2000, 3));`,
        check: "types",
        notes: [
          "This file is checked with `npx tsc --noEmit` only. Node cannot run it, but it is valid under the strict tsconfig with no `experimentalDecorators`.",
          "`log` takes `This`, `Args` and `Return` as generics so the replacement function keeps the original signature. The `type _fee` / `type _charge` lines prove that `Parameters` and `ReturnType` still see the original types.",
          "`@log` on a field is rejected because the decorator's `context` parameter is a `ClassMethodDecoratorContext`. That is the whole trick for restricting where a decorator can be used.",
        ],
      },
      challenges: [
        {
          id: "timed",
          title: "An async-only method decorator",
          task: "`timed` has a signature of `(unknown, unknown)`, so it decorates anything. Give it a real generic signature: it must decorate **methods that return a Promise** and nothing else, and the decorated method must keep its parameters and return type. The `@ts-expect-error` lines prove that a sync method and a field are rejected.",
          check: "types",
          starterErrors: ["TS2578"],
          starter: `// TODO: @timed measures an async method and returns its result unchanged.
// Give it a real signature so that it can ONLY decorate methods that return a Promise.
function timed(target: unknown, context: unknown): void {
  console.log("decorated", context);
}

class Api {
  @timed
  async fetchUser(id: number): Promise<string> {
    return \`user-\${id}\`;
  }

  @timed
  async listIds(): Promise<number[]> {
    return [1, 2, 3];
  }

  // @ts-expect-error @timed is for async methods: this one returns a plain number
  @timed
  count(): number {
    return 3;
  }

  // @ts-expect-error @timed decorates methods, not fields
  @timed
  cache = new Map<string, string>();
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _fetch = Expect<Equal<Parameters<Api["fetchUser"]>, [id: number]>>;
type _list = Expect<Equal<ReturnType<Api["listIds"]>, Promise<number[]>>>;`,
          hints: [
            "A method decorator is generic over the receiver and the arguments: `<This, Args extends unknown[], Return>`.",
            "Type `target` as `(this: This, ...args: Args) => Promise<Return>` and `context` as `ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Promise<Return>>`.",
            "Return a replacement `async function (this: This, ...args: Args): Promise<Return>` that calls `target.call(this, ...args)`.",
          ],
          solution: `function timed<This, Args extends unknown[], Return>(
  target: (this: This, ...args: Args) => Promise<Return>,
  context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Promise<Return>>,
) {
  const name = String(context.name);
  return async function (this: This, ...args: Args): Promise<Return> {
    const started = performance.now();
    try {
      return await target.call(this, ...args);
    } finally {
      console.log(\`\${name} took \${(performance.now() - started).toFixed(1)}ms\`);
    }
  };
}

class Api {
  @timed
  async fetchUser(id: number): Promise<string> {
    return \`user-\${id}\`;
  }

  @timed
  async listIds(): Promise<number[]> {
    return [1, 2, 3];
  }

  // @ts-expect-error @timed is for async methods: this one returns a plain number
  @timed
  count(): number {
    return 3;
  }

  // @ts-expect-error @timed decorates methods, not fields
  @timed
  cache = new Map<string, string>();
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _fetch = Expect<Equal<Parameters<Api["fetchUser"]>, [id: number]>>;
type _list = Expect<Equal<ReturnType<Api["listIds"]>, Promise<number[]>>>;`,
          explain: "The decorated method is matched against `target`'s type, so a method returning `number` does not satisfy `Promise<Return>` and a field does not satisfy a method context at all. Threading `This`, `Args` and `Return` through the replacement function means callers see exactly the original signature, which the `Parameters` and `ReturnType` checks verify.",
        },
        {
          id: "clamp",
          title: "An accessor decorator for numbers",
          task: "Write `@clamp(min, max)` as a factory returning an accessor decorator. It keeps the initial value and every assigned value within `[min, max]`, and it only accepts `accessor` properties of type `number`. Strings and plain fields must be rejected.",
          check: "types",
          starterErrors: ["TS2578"],
          starter: `// TODO: @clamp(min, max) keeps a numeric \`accessor\` property within [min, max], both for the
// initial value and for every later assignment. It must accept number accessors only.
function clamp(min: number, max: number) {
  return function (target: unknown, context: unknown): void {
    console.log("clamp", min, max, context);
  };
}

class CartLine {
  @clamp(1, 10)
  accessor quantity = 1;

  // @ts-expect-error @clamp needs a number accessor, and this one holds a string
  @clamp(1, 10)
  accessor sku = "A-1";

  // @ts-expect-error @clamp needs the \`accessor\` keyword: it cannot decorate a plain field
  @clamp(1, 10)
  discountPercent = 0;
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _quantity = Expect<Equal<CartLine["quantity"], number>>;

const line = new CartLine();
line.quantity = 99;
// @ts-expect-error quantity is a number
line.quantity = "many";`,
          hints: [
            "An accessor decorator has the signature `(target: ClassAccessorDecoratorTarget<This, number>, context: ClassAccessorDecoratorContext<This, number>)`, generic over `This`.",
            "Return a `ClassAccessorDecoratorResult<This, number>`: an object with optional `get`, `set` and `init` functions.",
            "`init(value)` transforms the initial value; `set` calls `target.set.call(this, limited)`; `get` calls `target.get.call(this)`.",
          ],
          solution: `function clamp(min: number, max: number) {
  const limit = (value: number): number => Math.min(max, Math.max(min, value));
  return function <This>(
    target: ClassAccessorDecoratorTarget<This, number>,
    _context: ClassAccessorDecoratorContext<This, number>,
  ): ClassAccessorDecoratorResult<This, number> {
    return {
      get(this: This): number {
        return target.get.call(this);
      },
      set(this: This, value: number): void {
        target.set.call(this, limit(value));
      },
      init(value: number): number {
        return limit(value);
      },
    };
  };
}

class CartLine {
  @clamp(1, 10)
  accessor quantity = 1;

  // @ts-expect-error @clamp needs a number accessor, and this one holds a string
  @clamp(1, 10)
  accessor sku = "A-1";

  // @ts-expect-error @clamp needs the \`accessor\` keyword: it cannot decorate a plain field
  @clamp(1, 10)
  discountPercent = 0;
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _quantity = Expect<Equal<CartLine["quantity"], number>>;

const line = new CartLine();
line.quantity = 99;
// @ts-expect-error quantity is a number
line.quantity = "many";`,
          explain: "Plain fields have no get/set hooks, which is why the standard introduced the `accessor` keyword. Typing the target and context with `number` makes the decorator reject a `string` accessor, and a plain field gets a field context that does not match. Using `init` as well as `set` ensures the starting value is clamped too.",
        },
        {
          id: "validate",
          title: "A typed decorator factory: @validate",
          task: "`@validate(check)` should run `check` on the method's arguments first and throw a `RangeError` with the returned message, if any. Make the factory generic over the check's parameter list so that **`check` must take the method's parameters** (a wrong parameter type or too many parameters is a compile error), and the method keeps its signature.",
          check: "types",
          starterErrors: ["TS2345"],
          starter: `// TODO: a decorator FACTORY. @validate(check) runs \`check\` on the method's arguments before the method;
// if \`check\` returns a message the call throws a RangeError with it, otherwise the method runs.
// \`check\` must take exactly the method's parameters, and the method's signature must be preserved.
function validate(check: (...args: unknown[]) => string | undefined) {
  return function <This, Args extends unknown[], Return>(
    target: (this: This, ...args: Args) => Return,
    _context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Return>,
  ) {
    return function (this: This, ...args: Args): Return {
      const problem = check(...args);
      if (problem !== undefined) throw new RangeError(problem);
      return target.call(this, ...args);
    };
  };
}

class Account {
  balance = 100;

  @validate((amount: number) => (amount > 0 ? undefined : "amount must be positive"))
  withdraw(amount: number): number {
    this.balance -= amount;
    return this.balance;
  }

  @validate((from: string, to: string) => (from === to ? "cannot transfer to the same account" : undefined))
  transfer(from: string, to: string, amount: number = 0): string {
    return \`\${from} -> \${to}: \${amount}\`;
  }

  // @ts-expect-error the check takes a string but the method takes a number
  @validate((id: string) => (id ? undefined : "id is required"))
  close(id: number): void {}

  // @ts-expect-error the check expects two arguments but the method takes one
  @validate((a: number, b: number) => (a < b ? undefined : "bad range"))
  setLimit(limit: number): void {}
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _withdraw = Expect<Equal<Account["withdraw"], (amount: number) => number>>;`,
          hints: [
            "The factory should be generic over the arguments of the check: `function validate<Args extends unknown[]>(check: (...args: Args) => string | undefined)`.",
            "The inner decorator then requires `target: (this: This, ...args: Args) => Return`, so `Args` has to match the method.",
            "Give the explicit parameter types in the check: `(amount: number) => ...`. TypeScript cannot infer them, because the factory is called before the method is known.",
          ],
          solution: `// TODO: a decorator FACTORY. @validate(check) runs \`check\` on the method's arguments before the method;
// if \`check\` returns a message the call throws a RangeError with it, otherwise the method runs.
// \`check\` must take exactly the method's parameters, and the method's signature must be preserved.
function validate<Args extends unknown[]>(check: (...args: Args) => string | undefined) {
  return function <This, Return>(
    target: (this: This, ...args: Args) => Return,
    _context: ClassMethodDecoratorContext<This, (this: This, ...args: Args) => Return>,
  ) {
    return function (this: This, ...args: Args): Return {
      const problem = check(...args);
      if (problem !== undefined) throw new RangeError(problem);
      return target.call(this, ...args);
    };
  };
}

class Account {
  balance = 100;

  @validate((amount: number) => (amount > 0 ? undefined : "amount must be positive"))
  withdraw(amount: number): number {
    this.balance -= amount;
    return this.balance;
  }

  @validate((from: string, to: string) => (from === to ? "cannot transfer to the same account" : undefined))
  transfer(from: string, to: string, amount: number = 0): string {
    return \`\${from} -> \${to}: \${amount}\`;
  }

  // @ts-expect-error the check takes a string but the method takes a number
  @validate((id: string) => (id ? undefined : "id is required"))
  close(id: number): void {}

  // @ts-expect-error the check expects two arguments but the method takes one
  @validate((a: number, b: number) => (a < b ? undefined : "bad range"))
  setLimit(limit: number): void {}
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _withdraw = Expect<Equal<Account["withdraw"], (amount: number) => number>>;`,
          explain: "Generics in a factory flow into the decorator it returns, so one type parameter (`Args`) ties the check to the method. With `unknown[]` the good usages failed (a check taking `number` is not assignable to one taking `unknown`), and with `Args` the good usages compile while the mismatched `close` and `setLimit` are rejected. The replacement function is checked against the original method, so a check that expects two arguments makes a replacement that demands two, which a one-parameter method cannot be replaced by (error `TS1270`). A method may take extra **optional** parameters, as `transfer` does.",
        },
        {
          id: "routes",
          title: "NestJS-style @Controller and @Get, typed",
          task: "Implement `Controller(prefix)` (classes only) and `Get(path)` (methods only). `Get` records the route in `context.metadata.routes`, and the method it decorates may only take `{ params }` typed from the path literal, so a handler that asks for a param the path does not declare is a compile error. Guard `context.metadata`, which is `undefined` where `Symbol.metadata` is not available.",
          check: "types",
          starterErrors: ["TS2578"],
          starter: `type ParamsOf<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\` ? Param | ParamsOf<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Param}\` ? Param
  : never;
type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };

type RouteDefinition = { method: "GET" | "POST"; path: string; handler: string | symbol };

// TODO: NestJS-style decorators, typed.
//  - @Controller("/prefix") decorates CLASSES only and stores the prefix in context.metadata.
//  - @Get(path) decorates METHODS only. The method receives ONE argument { params }, where params is typed
//    from the path literal; a method that needs params the path does not declare must be rejected.
//    It records { method: "GET", path, handler: context.name } in context.metadata.routes.
function Controller(prefix: string) {
  return function (target: unknown, context: unknown): void {};
}

function Get(path: string) {
  return function (target: unknown, context: unknown): void {};
}

@Controller("/users")
class UsersController {
  @Get("/:id")
  show(request: { params: { id: string } }): string {
    return \`user \${request.params.id}\`;
  }

  @Get("/:id/posts/:postId")
  async post(request: { params: { id: string; postId: string } }): Promise<string> {
    return \`\${request.params.id}/\${request.params.postId}\`;
  }

  @Get("/")
  list(): string[] {
    return [];
  }

  // @ts-expect-error the path declares \`id\`, the method asks for \`userId\`
  @Get("/:id")
  rename(request: { params: { userId: string } }): void {}

  // @ts-expect-error @Get decorates methods, not fields
  @Get("/stats")
  stats = 0;
}

class Misplaced {
  // @ts-expect-error @Controller decorates classes, not methods
  @Controller("/oops")
  method(): void {}
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _params = Expect<Equal<RouteParams<"/:id/posts/:postId">, { id: string; postId: string }>>;`,
          hints: [
            "Make `Get` generic over the literal path (`<const Path extends string>`) and reuse `RouteParams<Path>` from the lesson on typed routes.",
            "Describe the allowed method as `(this: This, request: { params: RouteParams<Path> }) => unknown` and use it for both `target` and the `ClassMethodDecoratorContext`.",
            "A handler that takes fewer parameters is fine (`list()`), one that needs a missing param is not, because parameters are checked contravariantly.",
            "`Controller` takes `ClassDecoratorContext<T>` with `T extends abstract new (...args: never[]) => object`, which a method does not satisfy.",
          ],
          solution: `type ParamsOf<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\` ? Param | ParamsOf<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Param}\` ? Param
  : never;
type RouteParams<Path extends string> = { [K in ParamsOf<Path>]: string };

type RouteDefinition = { method: "GET" | "POST"; path: string; handler: string | symbol };

// TODO: NestJS-style decorators, typed.
//  - @Controller("/prefix") decorates CLASSES only and stores the prefix in context.metadata.
//  - @Get(path) decorates METHODS only. The method receives ONE argument { params }, where params is typed
//    from the path literal; a method that needs params the path does not declare must be rejected.
//    It records { method: "GET", path, handler: context.name } in context.metadata.routes.
function Controller(prefix: string) {
  return function <T extends abstract new (...args: never[]) => object>(_target: T, context: ClassDecoratorContext<T>): void {
    const metadata = context.metadata; // undefined where Symbol.metadata is not available
    if (metadata) metadata.prefix = prefix;
  };
}

type RouteMethod<This, Path extends string> = (this: This, request: { params: RouteParams<Path> }) => unknown;

function Get<const Path extends string>(path: Path) {
  return function <This>(
    _target: RouteMethod<This, Path>,
    context: ClassMethodDecoratorContext<This, RouteMethod<This, Path>>,
  ): void {
    const metadata = context.metadata;
    if (!metadata) return;
    const routes = (metadata.routes ??= []) as RouteDefinition[];
    routes.push({ method: "GET", path, handler: context.name });
  };
}

@Controller("/users")
class UsersController {
  @Get("/:id")
  show(request: { params: { id: string } }): string {
    return \`user \${request.params.id}\`;
  }

  @Get("/:id/posts/:postId")
  async post(request: { params: { id: string; postId: string } }): Promise<string> {
    return \`\${request.params.id}/\${request.params.postId}\`;
  }

  @Get("/")
  list(): string[] {
    return [];
  }

  // @ts-expect-error the path declares \`id\`, the method asks for \`userId\`
  @Get("/:id")
  rename(request: { params: { userId: string } }): void {}

  // @ts-expect-error @Get decorates methods, not fields
  @Get("/stats")
  stats = 0;
}

class Misplaced {
  // @ts-expect-error @Controller decorates classes, not methods
  @Controller("/oops")
  method(): void {}
}

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _params = Expect<Equal<RouteParams<"/:id/posts/:postId">, { id: string; postId: string }>>;`,
          explain: "This is the part of NestJS you can type with standard decorators: the context type restricts placement, and the factory's generic path literal restricts the handler signature, something Nest's `@Get(\":id\")` plus `@Param(\"id\")` cannot check. The metadata object is the standard replacement for `Reflect.defineMetadata`: one `routes` array per class, readable through `Symbol.metadata`.",
        },
      ],
      interview: [
        { q: "What is the difference between standard (TC39) decorators and `experimentalDecorators`?", a: "Standard decorators (TypeScript 5+, no flag) are called as `(value, context)` with a typed context object, support classes, methods, accessors, fields and the `accessor` keyword, and have no parameter decorators and no built-in metadata emission. Legacy decorators are called as `(target, key, descriptor)`, include parameter decorators, and with `emitDecoratorMetadata` emit `design:*` metadata. NestJS, Angular and TypeORM still compile with the legacy form." },
        { q: "How does NestJS know what to inject into a constructor or how to validate a DTO?", a: "`@Injectable()` (or any decorator) on a class triggers `emitDecoratorMetadata`, so tsc writes the constructor parameter types and the types of decorated members as runtime values under `design:paramtypes` and related keys. The `reflect-metadata` package stores them, and Nest and `class-validator` read them at bootstrap. Interfaces and type aliases leave no runtime value, so they need explicit tokens or must be classes." },
        { q: "Why can't you run a file that uses decorators with `node main.ts`?", a: "Node's type stripping only deletes type syntax and does not transform anything. Decorators are new syntax that Node's parser does not support, and parameter properties and enums are also not erasable. Compile first (`tsc`, SWC, esbuild) or use a runner like `tsx` or `ts-node`. In Nest the build step is `nest build` (tsc or SWC)." },
      ],
    },
    {
      id: "database-row-types",
      title: "Typing the database layer",
      summary: "Row types, snake_case to camelCase mapping types, derived DTOs, branded ids, a generic repository, typed filters and cursor pagination, and how Prisma, Drizzle and TypeORM do it.",
      minutes: 45,
      theory: [
        { type: "p", text: "The database is the biggest source of data your types cannot see. A query returns rows whose shape is decided by SQL text and the schema, so TypeScript can only know what you **tell** it, or what a tool generates. The goal of this lesson: describe rows once, map them into domain types in one place, derive every DTO from there, and keep the compiler on your side when you write repositories." },
        { type: "code", label: "typing query results", code: `// node-postgres: rows come back as \`any\`-ish objects. Say what they are, once.
type UserRow = {
  id: number;
  email: string;
  display_name: string;
  created_at: string;          // timestamps arrive as strings (or Date, depending on the driver's type parsers)
  deleted_at: string | null;   // NULL columns are \`| null\`, not optional
};

const { rows } = await pool.query<UserRow>("SELECT id, email, display_name, created_at, deleted_at FROM users WHERE id = $1", [id]);
const row = rows[0];            // UserRow | undefined under noUncheckedIndexedAccess, UserRow otherwise: check it
// The generic is a promise, not a proof: if the SELECT list and UserRow disagree, nothing warns you.
// Select the columns you name (never SELECT *), and keep the query next to its row type.` },
        { type: "list", items: [
            "**Row type**: exactly what the driver returns (`snake_case`, `string` timestamps, `null` for NULL).",
            "**Domain type**: what your code wants (`camelCase`, `Date`, branded ids, no leaked columns).",
            "**DTOs**: the shapes crossing the API boundary, **derived** from the domain type with `Pick`, `Omit` and `Partial` so they cannot drift.",
            "One mapper function (`toUser(row)`) is the only place that knows both shapes. Keep the cast or conversion there.",
          ] },
        { type: "code", label: "deriving DTOs", code: `type User = { id: UserId; email: string; displayName: string; passwordHash: string; createdAt: Date };

type CreateUserInput = Omit<User, "id" | "createdAt" | "passwordHash"> & { password: string };
type UpdateUserInput = Partial<Pick<User, "email" | "displayName">>;     // PATCH: any subset
type PublicUser      = Omit<User, "passwordHash">;                       // what the API may return
type UserSummary     = Pick<User, "id" | "displayName">;                 // list views
type RequireFields<T, K extends keyof T> = T & Required<Pick<T, K>>;     // make some optional keys required
type Writable<T> = { -readonly [K in keyof T]: T[K] };

// Rule of thumb: ONE source of truth (the domain type or the row type), everything else derived.
// When a column is added, the compiler lists every DTO and mapper that needs a decision.` },
        { type: "code", label: "CamelCase and Camelize", code: `// snake_case -> camelCase, at the type level (key remapping with \`as\` + a recursive template literal type)
type CamelCase<S extends string> =
  S extends \`\${infer Head}_\${infer Tail}\` ? \`\${Head}\${Capitalize<CamelCase<Tail>>}\` : S;

type Camelize<T> = { [K in keyof T as K extends string ? CamelCase<K> : K]: T[K] };

type A = CamelCase<"last_login_at">;        // "lastLoginAt"
type B = Camelize<{ display_name: string }>; // { displayName: string }

// Prisma does this with @map("display_name") in the schema, Drizzle with column names in the table
// definition, TypeORM with @Column({ name: "display_name" }), and node-postgres users with a mapper
// or the \`pg-camelcase\`-style result transform.` },
        { type: "p", text: "Every table's id is a number or a UUID string, so `findUser(orderId)` compiles by default and returns the wrong row (or none) at runtime. A **brand** adds a phantom property that exists only in the type: `number & { __brand: \"UserId\" }`. A plain number is no longer accepted where a `UserId` is required, and ids from different tables cannot be mixed up." },
        { type: "code", label: "brands", code: `type Brand<T, Name extends string> = T & { readonly __brand: Name };
type UserId = Brand<number, "UserId">;
type OrderId = Brand<number, "OrderId">;

declare function getOrder(id: OrderId): Order;
getOrder(userId);     // error TS2345: UserId is not assignable to OrderId, although both are numbers
getOrder(42);         // error: a raw number is not an OrderId either

// The brand is a compile-time label: nothing exists at runtime. Create branded values in ONE place
// (the repository, or a parse function after validation) with a single cast: \`n as UserId\`.
// With Zod: z.number().brand<"UserId">()` },
        { type: "p", text: "`Repository<T extends { id: unknown }>` can be typed so that the methods follow from `T`: `findById(id: T[\"id\"])`, `insert(input: Omit<T, \"id\">)` (the database generates the id), `update(id, patch: Partial<Omit<T, \"id\">>)` (the id is immutable) and `find(where: Partial<T>)` (only real columns, with the right value types). The same generic class then serves every table and the compiler checks each call site." },
        { type: "warn", text: "Do not promise more than you implement. `Partial<T>` filters only express equality. Ranges, `IN` lists, `OR` and joins need a richer filter type (or a query builder such as Kysely or Drizzle). A generic repository that tries to be an ORM tends to become a worse one; keep it for simple lookups and write explicit query methods for the rest." },
        { type: "p", text: "A `Page<T>` type with `items` and a nullable `nextCursor` makes the end of the data explicit. Branding the cursor (`Cursor`) stops callers from passing arbitrary strings, and decoding it validates input that came from a client." },
        { type: "code", label: "how Prisma, Drizzle and TypeORM type this", code: `// Prisma: the types are GENERATED from schema.prisma, including select/include shapes.
const user = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true } });
//    ^ { id: number; email: string } | null   (only the selected fields)
type UserWithPosts = Prisma.UserGetPayload<{ include: { posts: true } }>;

// Drizzle: the table definition IS the type.
export const users = pgTable("users", { id: serial("id").primaryKey(), displayName: text("display_name").notNull() });
type UserRow = typeof users.$inferSelect;     // { id: number; displayName: string }
type NewUser = typeof users.$inferInsert;     // { displayName: string; id?: number }

// TypeORM: the entity class is the type, columns are declared with decorators.
@Entity("users")
export class UserEntity {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "display_name" }) displayName!: string;
}
const repo = dataSource.getRepository(UserEntity);   // Repository<UserEntity>: findOneBy({ id }), save(...)

// Raw SQL (pg, postgres.js, Kysely): you write the row type, or generate it from the DB (kysely-codegen, pgtyped).` },
      ],
      example: {
        title: "Rows, domain types, DTOs and a generic repository",
        code: `// --- branded ids: a UserId is a number, but not every number is a UserId ---
type Brand<T, Name extends string> = T & { readonly __brand: Name };
type UserId = Brand<number, "UserId">;
type PostId = Brand<number, "PostId">;
const userId = (n: number) => n as UserId;
const postId = (n: number) => n as PostId;

// --- what the driver returns: snake_case, strings for timestamps, null for missing ---
type UserRow = {
  id: number;
  email: string;
  display_name: string;
  password_hash: string;
  created_at: string;
  deleted_at: string | null;
};

// --- what the application uses ---
type User = {
  id: UserId;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAt: Date;
  deletedAt: Date | null;
};

function toUser(row: UserRow): User {
  return {
    id: userId(row.id),
    email: row.email,
    displayName: row.display_name,
    passwordHash: row.password_hash,
    createdAt: new Date(row.created_at),
    deletedAt: row.deleted_at === null ? null : new Date(row.deleted_at),
  };
}

// --- DTOs derived from the domain type, never written twice ---
type CreateUserDto = Pick<User, "email" | "displayName"> & { password: string };
type UpdateUserDto = Partial<Pick<User, "email" | "displayName">>;
type PublicUser = Omit<User, "passwordHash" | "deletedAt">;

const toPublic = ({ passwordHash: _hash, deletedAt: _deleted, ...rest }: User): PublicUser => rest;

// --- a generic repository over an in-memory store ---
type Entity = { id: number };
type Where<T> = Partial<T>;

class InMemoryRepository<T extends Entity> {
  private readonly rows = new Map<T["id"], T>();
  private nextId = 1;
  private readonly makeId: (n: number) => T["id"];

  constructor(makeId: (n: number) => T["id"]) {
    this.makeId = makeId;
  }

  insert(input: Omit<T, "id">): T {
    const row = { ...input, id: this.makeId(this.nextId++) } as T;
    this.rows.set(row.id, row);
    return row;
  }

  findById(id: T["id"]): T | undefined {
    return this.rows.get(id);
  }

  update(id: T["id"], patch: Partial<Omit<T, "id">>): T | undefined {
    const current = this.rows.get(id);
    if (!current) return undefined;
    const next = { ...current, ...patch };
    this.rows.set(id, next);
    return next;
  }

  find(where: Where<T> = {}): T[] {
    const entries = Object.entries(where) as [keyof T, unknown][];
    return [...this.rows.values()].filter((row) => entries.every(([key, value]) => row[key] === value));
  }
}

type Post = { id: PostId; authorId: UserId; title: string; published: boolean };

const users = new InMemoryRepository<User>(userId);
const posts = new InMemoryRepository<Post>(postId);

const row: UserRow = {
  id: 7,
  email: "asha@example.com",
  display_name: "Asha",
  password_hash: "x1",
  created_at: "2025-03-01T10:00:00.000Z",
  deleted_at: null,
};
const imported = toUser(row);
console.log(imported.displayName, imported.createdAt.toISOString());
console.log(JSON.stringify(toPublic(imported)));

const asha = users.insert({ email: "a@example.com", displayName: "Asha", passwordHash: "h", createdAt: new Date(0), deletedAt: null });
const ravi = users.insert({ email: "r@example.com", displayName: "Ravi", passwordHash: "h", createdAt: new Date(0), deletedAt: null });
posts.insert({ authorId: asha.id, title: "Hello", published: true });
posts.insert({ authorId: asha.id, title: "Draft", published: false });
posts.insert({ authorId: ravi.id, title: "Notes", published: true });

console.log(posts.find({ authorId: asha.id }).map((p) => p.title));
console.log(posts.find({ published: true }).length);
console.log(users.update(ravi.id, { displayName: "Ravi K" })?.displayName);

const misuse = () => {
  // @ts-expect-error a PostId is not a UserId, even though both are numbers
  users.findById(posts.find()[0]!.id);
  // @ts-expect-error id cannot be set through update()
  users.update(asha.id, { id: userId(99) });
  // @ts-expect-error \`nickname\` is not a column of User
  users.find({ nickname: "Asha" });
};
void misuse;`,
        output: `Asha 2025-03-01T10:00:00.000Z
{"id":7,"email":"asha@example.com","displayName":"Asha","createdAt":"2025-03-01T10:00:00.000Z"}
[ 'Hello', 'Draft' ]
2
Ravi K`,
        notes: [
          "`toUser` is the only function that knows both `UserRow` and `User`. It parses timestamps into `Date`, turns `null` into `null` (not `undefined`) and brands the id.",
          "`InMemoryRepository<T>` serves both `User` and `Post`. The `@ts-expect-error` lines show the three protections: ids of different tables do not mix, `id` cannot be passed to `update`, and `find` accepts only real columns.",
          "`makeId` is passed in so the repository can create the right branded id without knowing about `UserId`. In a real repository the database generates the id and the mapper brands it.",
        ],
      },
      challenges: [
        {
          id: "camel-keys",
          title: "CamelCase keys at the type level",
          task: "Implement `CamelCase<S>` (turn `snake_case` string literal types into `camelCase`) and `Camelize<T>` (rename every key of an object type, keeping the value types). The checks below the marker must compile.",
          check: "types",
          starterErrors: ["TS2344","TS2551"],
          starter: `// TODO: "created_at" -> "createdAt", "last_login_at" -> "lastLoginAt", "email" -> "email"
type CamelCase<S extends string> = S;

// TODO: rename every key of T with CamelCase (key remapping with \`as\`), keeping each value type
type Camelize<T> = T;

type UserRow = {
  id: number;
  email: string;
  display_name: string;
  last_login_at: string | null;
  is_active: boolean;
};

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _one = Expect<Equal<CamelCase<"email">, "email">>;
type _two = Expect<Equal<CamelCase<"created_at">, "createdAt">>;
type _three = Expect<Equal<CamelCase<"last_login_at">, "lastLoginAt">>;
type _four = Expect<Equal<CamelCase<"a_b_c_d">, "aBCD">>;

type _user = Expect<
  Equal<
    Camelize<UserRow>,
    { id: number; email: string; displayName: string; lastLoginAt: string | null; isActive: boolean }
  >
>;

declare const user: Camelize<UserRow>;
const name: string = user.displayName;
// @ts-expect-error the snake_case key is gone
user.display_name;
void name;`,
          hints: [
            "Test `S` against a template literal with an underscore: `${infer Head}_${infer Tail}`. Build `${Head}${Capitalize<CamelCase<Tail>>}` when it matches. Without an underscore the string is returned unchanged.",
            "Key remapping uses `as`: `{ [K in keyof T as ...]: T[K] }`. `keyof T` can include numbers and symbols, so only rename keys that are strings.",
            "The renamed key is `K extends string ? CamelCase<K> : K`.",
          ],
          solution: `type CamelCase<S extends string> = S extends \`\${infer Head}_\${infer Tail}\` ? \`\${Head}\${Capitalize<CamelCase<Tail>>}\` : S;

type Camelize<T> = { [K in keyof T as K extends string ? CamelCase<K> : K]: T[K] };

type UserRow = {
  id: number;
  email: string;
  display_name: string;
  last_login_at: string | null;
  is_active: boolean;
};

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _one = Expect<Equal<CamelCase<"email">, "email">>;
type _two = Expect<Equal<CamelCase<"created_at">, "createdAt">>;
type _three = Expect<Equal<CamelCase<"last_login_at">, "lastLoginAt">>;
type _four = Expect<Equal<CamelCase<"a_b_c_d">, "aBCD">>;

type _user = Expect<
  Equal<
    Camelize<UserRow>,
    { id: number; email: string; displayName: string; lastLoginAt: string | null; isActive: boolean }
  >
>;

declare const user: Camelize<UserRow>;
const name: string = user.displayName;
// @ts-expect-error the snake_case key is gone
user.display_name;
void name;`,
          explain: "The recursion handles any number of words: `a_b_c_d` becomes `a` + `B` + `C` + `D`, because each recursive result is capitalised before it is appended. `as` in a mapped type lets you compute the new key while `T[K]` still reads the value type from the original key, so `string | null` survives untouched.",
        },
        {
          id: "map-rows",
          title: "Map rows at runtime",
          task: "Make `toCamel` convert a snake_case key at runtime, `camelizeRow` build a new object with converted keys (values unchanged), and `camelizeRows` convert a whole result set. The types are given: `camelizeRow` returns `Camelize<R>`, so callers get typed camelCase properties and typos such as `customer_id` are compile errors.",
          starter: `type CamelCase<S extends string> = S extends \`\${infer Head}_\${infer Tail}\` ? \`\${Head}\${Capitalize<CamelCase<Tail>>}\` : S;
type Camelize<T> = { [K in keyof T as K extends string ? CamelCase<K> : K]: T[K] };

type OrderRow = {
  id: number;
  customer_id: number;
  total_paise: number;
  shipping_address: string | null;
  created_at: string;
};

// TODO: "customer_id" -> "customerId", "shipping_address" -> "shippingAddress", "id" -> "id"
function toCamel(key: string): string {
  return key;
}

// TODO: a new object with every key converted by toCamel and the values untouched.
// The return type promises the camelCase shape, so the one cast belongs here.
function camelizeRow<R extends Record<string, unknown>>(row: R): Camelize<R> {
  return row as Camelize<R>;
}

// TODO: convert every row
function camelizeRows<R extends Record<string, unknown>>(rows: readonly R[]): Camelize<R>[] {
  return [];
}

const rows: OrderRow[] = [
  { id: 1, customer_id: 7, total_paise: 49900, shipping_address: "12 MG Road", created_at: "2025-01-05" },
  { id: 2, customer_id: 9, total_paise: 1500, shipping_address: null, created_at: "2025-01-06" },
];

const orders = camelizeRows(rows);
for (const order of orders) {
  console.log(\`\${order.id}: customer \${order.customerId} paid \${order.totalPaise} to \${order.shippingAddress ?? "pickup"}\`);
}
console.log(Object.keys(camelizeRow(rows[0]!)).join(","));

const typo = () =>
  // @ts-expect-error the camelCase type has no snake_case keys
  orders[0]!.customer_id;
void typo;`,
          expected: `1: customer 7 paid 49900 to 12 MG Road
2: customer 9 paid 1500 to pickup
id,customerId,totalPaise,shippingAddress,createdAt`,
          hints: [
            "A regular expression with a callback does it: `key.replace(/_([a-z0-9])/g, (_match, char: string) => char.toUpperCase())`.",
            "Build a `Record<string, unknown>` from `Object.entries(row)` and cast it once at the end: `as Camelize<R>`.",
            "`camelizeRows` is `rows.map((row) => camelizeRow(row))`.",
          ],
          solution: `type CamelCase<S extends string> = S extends \`\${infer Head}_\${infer Tail}\` ? \`\${Head}\${Capitalize<CamelCase<Tail>>}\` : S;
type Camelize<T> = { [K in keyof T as K extends string ? CamelCase<K> : K]: T[K] };

type OrderRow = {
  id: number;
  customer_id: number;
  total_paise: number;
  shipping_address: string | null;
  created_at: string;
};

function toCamel(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_match, char: string) => char.toUpperCase());
}

function camelizeRow<R extends Record<string, unknown>>(row: R): Camelize<R> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) result[toCamel(key)] = value;
  return result as Camelize<R>;
}

function camelizeRows<R extends Record<string, unknown>>(rows: readonly R[]): Camelize<R>[] {
  return rows.map((row) => camelizeRow(row));
}

const rows: OrderRow[] = [
  { id: 1, customer_id: 7, total_paise: 49900, shipping_address: "12 MG Road", created_at: "2025-01-05" },
  { id: 2, customer_id: 9, total_paise: 1500, shipping_address: null, created_at: "2025-01-06" },
];

const orders = camelizeRows(rows);
for (const order of orders) {
  console.log(\`\${order.id}: customer \${order.customerId} paid \${order.totalPaise} to \${order.shippingAddress ?? "pickup"}\`);
}
console.log(Object.keys(camelizeRow(rows[0]!)).join(","));

const typo = () =>
  // @ts-expect-error the camelCase type has no snake_case keys
  orders[0]!.customer_id;
void typo;`,
          explain: "The compiler cannot connect a runtime loop to a computed type, so the cast is placed in the one function whose job is to guarantee the shape. Everything that calls it gets full type checking. If `toCamel` and `CamelCase` disagree (for example on digits), only a test or a run like this one will catch it, which is why the output check matters.",
        },
        {
          id: "repository",
          title: "A generic repository with branded ids",
          task: "Implement `InMemoryRepository<T>`: `insert` (sequential ids from `makeId`, input not mutated), `findById`, `update` (merge into a new object, `undefined` if missing), `delete` (boolean) and `find(where)` (equality on every given field, no filter returns all). The tests prove with `@ts-expect-error` that ids of different tables, a supplied id, an `id` patch and unknown or mistyped filter keys are all rejected.",
          check: "test",
          starter: `export type Entity = { id: number };

export class InMemoryRepository<T extends Entity> {
  private readonly rows = new Map<T["id"], T>();
  private nextId = 1;
  private readonly makeId: (n: number) => T["id"];

  constructor(makeId: (n: number) => T["id"]) {
    this.makeId = makeId;
  }

  // TODO: assign the next id (1, 2, 3...) with makeId, store and return the new row. Do not mutate \`input\`.
  insert(input: Omit<T, "id">): T {
    throw new Error("TODO");
  }

  // TODO: the row, or undefined
  findById(id: T["id"]): T | undefined {
    throw new Error("TODO");
  }

  // TODO: merge the patch into a NEW object, store and return it; undefined when the row does not exist
  update(id: T["id"], patch: Partial<Omit<T, "id">>): T | undefined {
    throw new Error("TODO");
  }

  // TODO: remove the row; true when something was removed
  delete(id: T["id"]): boolean {
    throw new Error("TODO");
  }

  // TODO: every row (insertion order) whose fields equal all the given ones; no filter -> all rows
  find(where: Partial<T> = {}): T[] {
    throw new Error("TODO");
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryRepository } from "./main.ts";

type Brand<T, Name extends string> = T & { readonly __brand: Name };
type UserId = Brand<number, "UserId">;
type PostId = Brand<number, "PostId">;
const userId = (n: number) => n as UserId;
const postId = (n: number) => n as PostId;

type User = { id: UserId; email: string; active: boolean };
type Post = { id: PostId; authorId: UserId; title: string };

test("insert assigns sequential ids and leaves the input alone", () => {
  const users = new InMemoryRepository<User>(userId);
  const input = { email: "a@x.com", active: true };
  const first = users.insert(input);
  const second = users.insert({ email: "b@x.com", active: false });
  assert.equal(first.id, 1);
  assert.equal(second.id, 2);
  assert.deepEqual(input, { email: "a@x.com", active: true });
});

test("findById and delete", () => {
  const users = new InMemoryRepository<User>(userId);
  const asha = users.insert({ email: "a@x.com", active: true });
  assert.deepEqual(users.findById(asha.id), asha);
  assert.equal(users.findById(userId(99)), undefined);
  assert.equal(users.delete(asha.id), true);
  assert.equal(users.delete(asha.id), false);
  assert.equal(users.findById(asha.id), undefined);
});

test("update merges into a new object and keeps the id", () => {
  const users = new InMemoryRepository<User>(userId);
  const before = users.insert({ email: "a@x.com", active: true });
  const after = users.update(before.id, { active: false });
  assert.deepEqual(after, { id: before.id, email: "a@x.com", active: false });
  assert.notEqual(after, before);
  assert.equal(before.active, true);
  assert.deepEqual(users.findById(before.id), after);
  assert.equal(users.update(userId(42), { active: false }), undefined);
});

test("find filters by equality on every given field", () => {
  const posts = new InMemoryRepository<Post>(postId);
  posts.insert({ authorId: userId(1), title: "A" });
  posts.insert({ authorId: userId(2), title: "B" });
  posts.insert({ authorId: userId(1), title: "C" });
  assert.deepEqual(posts.find({ authorId: userId(1) }).map((p) => p.title), ["A", "C"]);
  assert.deepEqual(posts.find({ authorId: userId(1), title: "C" }).map((p) => p.id), [3]);
  assert.equal(posts.find().length, 3);
  assert.equal(posts.find({}).length, 3);
  assert.equal(posts.find({ title: "nope" }).length, 0);
});

test("the types keep tables apart and protect the id", () => {
  const users = new InMemoryRepository<User>(userId);
  const posts = new InMemoryRepository<Post>(postId);
  const asha = users.insert({ email: "a@x.com", active: true });
  const post = posts.insert({ authorId: asha.id, title: "Hi" });
  const misuse = () => {
    // @ts-expect-error a PostId is not a UserId
    users.findById(post.id);
    // @ts-expect-error a raw number is not a UserId
    users.findById(1);
    // @ts-expect-error the id is generated, not supplied
    users.insert({ id: userId(5), email: "x", active: true });
    // @ts-expect-error id cannot be changed through update
    users.update(asha.id, { id: userId(9) });
    // @ts-expect-error \`nickname\` is not a column of User
    users.find({ nickname: "Asha" });
    // @ts-expect-error \`active\` is a boolean
    users.find({ active: "yes" });
  };
  void misuse;
});`,
          hints: [
            "`insert`: `{ ...input, id: this.makeId(this.nextId++) } as T`. The cast is needed because TypeScript cannot prove that `Omit<T, \"id\"> & { id }` is a `T`.",
            "`update` must create a new object (`{ ...current, ...patch }`) and store it, rather than mutating `current`.",
            "For `find`, take `Object.entries(where)` and keep rows where `row[key] === value` for every entry.",
          ],
          solution: `export type Entity = { id: number };

export class InMemoryRepository<T extends Entity> {
  private readonly rows = new Map<T["id"], T>();
  private nextId = 1;
  private readonly makeId: (n: number) => T["id"];

  constructor(makeId: (n: number) => T["id"]) {
    this.makeId = makeId;
  }

  insert(input: Omit<T, "id">): T {
    const row = { ...input, id: this.makeId(this.nextId++) } as T;
    this.rows.set(row.id, row);
    return row;
  }

  findById(id: T["id"]): T | undefined {
    return this.rows.get(id);
  }

  update(id: T["id"], patch: Partial<Omit<T, "id">>): T | undefined {
    const current = this.rows.get(id);
    if (!current) return undefined;
    const next: T = { ...current, ...patch };
    this.rows.set(id, next);
    return next;
  }

  delete(id: T["id"]): boolean {
    return this.rows.delete(id);
  }

  find(where: Partial<T> = {}): T[] {
    const conditions = Object.entries(where) as [keyof T, unknown][];
    return [...this.rows.values()].filter((row) => conditions.every(([key, value]) => row[key] === value));
  }
}`,
          explain: "All the safety is in the signatures: `T[\"id\"]` ties ids to the table, `Omit<T, \"id\">` removes the generated column from inserts, and `Partial<T>` limits filters to real columns with the right types. The implementation is loosely typed in two places (`as T` and the entries cast), but those are confined to the class, and callers need no casts.",
        },
        {
          id: "paginate",
          title: "Cursor pagination with typed filters",
          task: "Implement `encodeCursor`, `decodeCursor` and `paginate`. A cursor is the last id, base64url encoded; decoding anything that is not a non-negative integer throws `RangeError(\"invalid cursor\")`. `paginate` validates `limit` (integer 1 to 100, else `RangeError(\"invalid limit\")`), filters by `where`, orders by id, returns the rows after the cursor, and sets `nextCursor` only when more rows remain. Never mutate the input.",
          check: "test",
          starter: `export type Brand<T, Name extends string> = T & { readonly __brand: Name };
export type Cursor = Brand<string, "Cursor">;

export type PageRequest = { limit: number; after?: Cursor };
export type Page<T> = { items: T[]; nextCursor: Cursor | null };

// TODO: an opaque cursor for a row id: the id as text, base64url-encoded
export function encodeCursor(id: number): Cursor {
  throw new Error("TODO");
}

// TODO: the inverse. Anything that does not decode to a non-negative integer throws new RangeError("invalid cursor").
export function decodeCursor(cursor: Cursor): number {
  throw new Error("TODO");
}

// TODO: keyset pagination over rows ordered by id ascending.
//  1. limit must be an integer from 1 to 100, else throw new RangeError("invalid limit")
//  2. keep rows matching every field of \`where\` (equality), sorted by id
//  3. when \`after\` is given, keep only rows with an id greater than the cursor's id
//  4. return up to \`limit\` items; nextCursor is the cursor of the last item when more rows remain, otherwise null
// Do not mutate \`rows\`.
export function paginate<T extends { id: number }>(rows: readonly T[], request: PageRequest, where: Partial<T> = {}): Page<T> {
  throw new Error("TODO");
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeCursor, encodeCursor, paginate } from "./main.ts";
import type { Cursor } from "./main.ts";

type Order = { id: number; customerId: number; status: "open" | "paid" };
const orders: Order[] = [5, 3, 1, 4, 2, 6, 7].map((id) => ({ id, customerId: id % 2, status: id < 5 ? "open" : "paid" }));

test("cursors round-trip and are opaque", () => {
  const cursor = encodeCursor(42);
  assert.equal(decodeCursor(cursor), 42);
  assert.notEqual(cursor as string, "42");
});

test("bad cursors are rejected", () => {
  for (const bad of ["", "!!!", Buffer.from("abc").toString("base64url"), Buffer.from("-3").toString("base64url")]) {
    assert.throws(() => decodeCursor(bad as Cursor), { name: "RangeError", message: "invalid cursor" });
  }
});

test("pages walk the rows in id order", () => {
  const first = paginate(orders, { limit: 3 });
  assert.deepEqual(first.items.map((o) => o.id), [1, 2, 3]);
  assert.ok(first.nextCursor);
  const second = paginate(orders, { limit: 3, after: first.nextCursor });
  assert.deepEqual(second.items.map((o) => o.id), [4, 5, 6]);
  const third = paginate(orders, { limit: 3, after: second.nextCursor! });
  assert.deepEqual(third.items.map((o) => o.id), [7]);
  assert.equal(third.nextCursor, null);
});

test("the last full page has no next cursor", () => {
  const page = paginate(orders, { limit: 7 });
  assert.equal(page.items.length, 7);
  assert.equal(page.nextCursor, null);
  assert.deepEqual(paginate([], { limit: 5 }), { items: [], nextCursor: null });
});

test("where filters before paging and the input is not mutated", () => {
  const snapshot = orders.map((o) => o.id);
  const page = paginate(orders, { limit: 2 }, { status: "paid" });
  assert.deepEqual(page.items.map((o) => o.id), [5, 6]);
  assert.deepEqual(paginate(orders, { limit: 5, after: page.nextCursor! }, { status: "paid" }).items.map((o) => o.id), [7]);
  assert.deepEqual(orders.map((o) => o.id), snapshot);
});

test("limits are validated", () => {
  for (const limit of [0, -1, 1.5, 101, Number.NaN]) {
    assert.throws(() => paginate(orders, { limit }), { name: "RangeError", message: "invalid limit" });
  }
});

test("the types protect cursors and filters", () => {
  const misuse = () => {
    // @ts-expect-error a plain string is not a Cursor
    paginate(orders, { limit: 2, after: "abc" });
    // @ts-expect-error \`total\` is not a field of Order
    paginate(orders, { limit: 2 }, { total: 5 });
    // @ts-expect-error status is "open" | "paid"
    paginate(orders, { limit: 2 }, { status: "shipped" });
  };
  void misuse;
});`,
          hints: [
            "`Buffer.from(String(id)).toString(\"base64url\")` encodes; `Buffer.from(cursor, \"base64url\").toString()` decodes. Check the text with `/^\\d+$/`.",
            "Filter by `where`, then by `row.id > afterId`, then sort a copy (the filtered array is already a copy) and slice `limit` rows.",
            "There is a next page when the matching rows are more than the returned ones. That is the same as fetching `limit + 1` from a database.",
          ],
          solution: `export type Brand<T, Name extends string> = T & { readonly __brand: Name };
export type Cursor = Brand<string, "Cursor">;

export type PageRequest = { limit: number; after?: Cursor };
export type Page<T> = { items: T[]; nextCursor: Cursor | null };

const MAX_LIMIT = 100;

export function encodeCursor(id: number): Cursor {
  return Buffer.from(String(id)).toString("base64url") as Cursor;
}

export function decodeCursor(cursor: Cursor): number {
  const text = Buffer.from(cursor, "base64url").toString();
  if (!/^\\d+$/.test(text)) throw new RangeError("invalid cursor");
  return Number(text);
}

export function paginate<T extends { id: number }>(rows: readonly T[], request: PageRequest, where: Partial<T> = {}): Page<T> {
  const { limit, after } = request;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) throw new RangeError("invalid limit");
  const conditions = Object.entries(where) as [keyof T, unknown][];
  const afterId = after === undefined ? 0 : decodeCursor(after);
  const matching = rows
    .filter((row) => conditions.every(([key, value]) => row[key] === value))
    .filter((row) => row.id > afterId)
    .sort((a, b) => a.id - b.id);
  const items = matching.slice(0, limit);
  const last = items.at(-1);
  const hasMore = matching.length > items.length;
  return { items, nextCursor: hasMore && last ? encodeCursor(last.id) : null };
}`,
          explain: "Keyset pagination stays fast and stable on large tables because the query is `WHERE id > $cursor ORDER BY id LIMIT n`, with no skipped rows. The `Cursor` brand makes `after: \"abc\"` a compile error, `Partial<T>` makes the filter a typed subset of the row, and `decodeCursor` validates the one input that actually comes from a client.",
        },
      ],
      interview: [
        { q: "How do you type the result of a SQL query in Node, and what are the limits?", a: "With a generic on the driver call (`pool.query<UserRow>(...)`) or a generated type from Prisma, Drizzle, Kysely or pgtyped. A hand-written row type is a promise: the compiler cannot compare it with the SELECT list, so keep the query and type together, select explicit columns, and prefer tools that generate types from the schema or the query. Map rows into domain types in one function." },
        { q: "What are branded (nominal) types for, and what do they cost?", a: "They stop values of the same primitive type from being mixed up, such as a `UserId` and an `OrderId`, by intersecting with a phantom property. At runtime they are plain numbers or strings. The cost is that creating one needs a cast, so mint them only at boundaries (mapping a row, validating input) and keep those spots few." },
        { q: "Offset or cursor pagination, and why?", a: "Offset (`LIMIT n OFFSET m`) is simple and allows jumping to a page, but it scans and discards `m` rows and shows duplicates or gaps when rows are inserted. Keyset pagination (`WHERE id > $last ORDER BY id LIMIT n+1`) is index-friendly, stable, and fits infinite scroll and APIs; the cost is no random page access and needing a unique, ordered key. Return an opaque, validated cursor and a nullable `nextCursor`." },
      ],
    },
  ],
};

export default level;
