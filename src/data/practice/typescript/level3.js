// TypeScript · Level 3 — Utility & mapped types. Schema: see src/data/practice/index.js.
// Mostly type-level: "types" challenges carry their own compile-time checks (Equal / Expect and
// @ts-expect-error) below a marker comment; runnable ones use "output" / "test".
const level = {
  id: "ts-type-system",
  title: "Utility & mapped types",
  summary: "The built-in utility types, keyof / typeof / indexed access, mapped and conditional types, infer and template literal types: the type-level toolbox.",
  lessons: [
    {
      id: "utility-types",
      title: "Built-in utility types",
      summary: "Partial, Pick, Omit, Record, Exclude, ReturnType and friends: derive new types from existing ones instead of copy-pasting them.",
      minutes: 30,
      theory: [
        { type: "p", text: "A **utility type** is a generic type from TypeScript's standard library that takes a type and returns a transformed one. They exist so you declare a shape **once** (the `User` interface, the function, the constant) and derive every variant from it. When the source changes, every derived type changes with it. Copy-pasted shapes drift apart silently." },
        { type: "code", label: "the object-shape utilities", code: `interface User { id: number; name: string; email?: string }

type A = Partial<User>;            // { id?: number; name?: string; email?: string }
type B = Required<User>;           // { id: number; name: string; email: string }
type C = Readonly<User>;           // every property readonly
type D = Pick<User, "id" | "name">;  // { id: number; name: string }
type E = Omit<User, "id">;         // { name: string; email?: string }
type F = Record<"a" | "b", number>;  // { a: number; b: number }` },
        { type: "p", text: "These all describe the same trick: take the keys of a type and rebuild an object type from them. You will write them yourself with mapped types in lesson 3. For now, learn what each one is for." },
        { type: "p", text: "**Building DTOs.** This is where backend engineers use them daily. The database row is the source of truth; the request and response shapes are derived from it." },
        { type: "code", label: "one model, several shapes", code: `interface User { id: number; name: string; email: string; passwordHash: string }

type CreateUserInput = Omit<User, "id" | "passwordHash"> & { password: string };
type UpdateUserInput = Partial<Pick<User, "name" | "email">>;  // PATCH body
type PublicUser      = Omit<User, "passwordHash">;              // API response
type UsersById       = Record<number, PublicUser>;` },
        { type: "warn", text: "`Omit` does **not** check that the keys exist: `Omit<User, \"idd\">` compiles and silently omits nothing. `Pick<User, \"idd\">` is an error. When a typo would be dangerous (for example leaking `passwordHash`), prefer `Pick` with the fields you do want, or define a strict version: `type StrictOmit<T, K extends keyof T> = Omit<T, K>`." },
        { type: "code", label: "Exclude, Extract, NonNullable", code: `type Status = "pending" | "active" | "deleted";

type Live    = Exclude<Status, "deleted">;           // "pending" | "active"
type Gone    = Extract<Status, "deleted" | "other">; // "deleted"
type Present = NonNullable<string | null | undefined>; // string` },
        { type: "p", text: "`Exclude<U, X>` removes members of the union `U` that are assignable to `X`; `Extract<U, X>` keeps only those. `NonNullable<T>` is `Exclude<T, null | undefined>`. They work on **unions**, not on object keys." },
        { type: "code", label: "ReturnType, Parameters, Awaited, InstanceType", code: `async function fetchUser(id: number, withPosts = false) {
  return { id, name: "Asha", posts: withPosts ? ["hello"] : [] };
}

type Args    = Parameters<typeof fetchUser>;               // [id: number, withPosts?: boolean]
type Pending = ReturnType<typeof fetchUser>;               // Promise<{ id: number; ... }>
type Loaded  = Awaited<ReturnType<typeof fetchUser>>;      // { id: number; name: string; posts: string[] }

class Cache { items = new Map<string, string>(); }
type CacheInstance = InstanceType<typeof Cache>;           // Cache` },
        { type: "tip", text: "These take a **type**, but a function or class is a **value**. Use `typeof fetchUser` to get the type of the value. `ReturnType<fetchUser>` is an error; `ReturnType<typeof fetchUser>` is what you want. This is how you type \"whatever this function returns\" without writing the type out." },
        { type: "list", items: [
            "`Readonly<T>` is **shallow**: nested objects and arrays stay mutable. Deep versions come with mapped types in lesson 3.",
            "`Record<string, V>` is a dictionary with any string key. `Record<Union, V>` forces **every** member of the union to be present, which is a cheap exhaustiveness check.",
            "`Partial<T>` turns `name: string` into `name?: string`. By default an optional property also accepts an explicit `undefined`; with `exactOptionalPropertyTypes` on, it does not.",
            "`Awaited<T>` unwraps nested promises recursively, which is what `await` does.",
          ] },
      ],
      example: {
        title: "DTOs derived from one model",
        code: `interface User {
  id: number;
  name: string;
  email: string;
  role: "admin" | "member";
}

type CreateUserInput = Omit<User, "id">;
type UpdateUserInput = Partial<CreateUserInput>;

let nextId = 1;

function createUser(input: CreateUserInput): User {
  return { id: nextId++, ...input };
}

function updateUser(user: User, patch: UpdateUserInput): User {
  return { ...user, ...patch };
}

// whatever createUser returns, without writing it out again
type Created = ReturnType<typeof createUser>;

const asha: Created = createUser({ name: "Asha", email: "asha@example.com", role: "member" });
const promoted = updateUser(asha, { role: "admin" });

// @ts-expect-error the server generates the id, so the input type has none
const rejected: CreateUserInput = { id: 9, name: "Ravi", email: "ravi@example.com", role: "member" };

console.log(asha.id, asha.role);
console.log(promoted.id, promoted.role);`,
        output: `1 member
1 admin`,
        notes: [
          "`CreateUserInput` is `User` minus `id`, and `UpdateUserInput` is that with every field optional. Add a field to `User` and both follow.",
          "The spread `{ ...user, ...patch }` is typed as a `User` because every property in `patch` is optional or already a `User` property.",
        ],
      },
      challenges: [
        {
          id: "derive-dtos",
          title: "Derive the DTOs",
          task: "Every DTO below is currently just `User`. Rewrite each one **using utility types on `User`** so the checks below the marker compile: no repeating field names you can derive.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `interface User {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
}

type CreateUserInput = User;   // everything the client sends: no id, no createdAt
type UpdateUserInput = User;   // PATCH body: only name and email, both optional
type PublicUser = User;        // API response: never includes passwordHash
type FrozenUser = User;        // a PublicUser nobody may mutate

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<CreateUserInput, { name: string; email: string; passwordHash: string }>>;
type _t2 = Expect<Equal<UpdateUserInput, { name?: string; email?: string }>>;
type _t3 = Expect<Equal<PublicUser, { id: number; name: string; email: string; createdAt: Date }>>;
type _t4 = Expect<Equal<FrozenUser, { readonly id: number; readonly name: string; readonly email: string; readonly createdAt: Date }>>;`,
          hints: [
            "`Omit<User, \"a\" | \"b\">` removes several keys at once; `Pick` keeps only the ones you list.",
            "`UpdateUserInput` is `Partial` of a `Pick`. Order matters: pick first, then make it optional.",
            "`FrozenUser` is `Readonly` of `PublicUser`. You can reference one derived type from another.",
          ],
          solution: `interface User {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
}

type CreateUserInput = Omit<User, "id" | "createdAt">;
type UpdateUserInput = Partial<Pick<User, "name" | "email">>;
type PublicUser = Omit<User, "passwordHash">;
type FrozenUser = Readonly<PublicUser>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<CreateUserInput, { name: string; email: string; passwordHash: string }>>;
type _t2 = Expect<Equal<UpdateUserInput, { name?: string; email?: string }>>;
type _t3 = Expect<Equal<PublicUser, { id: number; name: string; email: string; createdAt: Date }>>;
type _t4 = Expect<Equal<FrozenUser, { readonly id: number; readonly name: string; readonly email: string; readonly createdAt: Date }>>;`,
          explain: "Each DTO is a small expression on `User`, so adding a column to `User` flows into the DTOs automatically (and a column that must never leave the server, like `passwordHash`, is excluded in exactly one place). `Equal` is the standard exact-type comparison: a plain assignability check would pass for `Partial<User>` too, but `Equal` also demands the optionality and readonly flags match.",
        },
        {
          id: "typed-pick",
          title: "A typed pick() and omit()",
          task: "Implement `pick(obj, keys)` and `omit(obj, keys)` so the return types are precise: `pick` returns `Pick<T, K>` and `omit` returns `Omit<T, K>`. Then the usage below compiles, and a wrong key is a compile error.",
          starterErrors: ["TS2339", "TS2578"],
          starter: `function pick(obj: object, keys: string[]): object {
  return {};
}

function omit(obj: object, keys: string[]): object {
  return {};
}

const user = { id: 7, name: "Asha", email: "asha@example.com", passwordHash: "x9f" };

const summary = pick(user, ["id", "name"]);
console.log(summary.name.toUpperCase(), summary.id + 1);

const safe = omit(user, ["passwordHash"]);
console.log(JSON.stringify(safe));

// @ts-expect-error "age" is not a key of user
pick(user, ["age"]);`,
          expected: `ASHA 8
{"id":7,"name":"Asha","email":"asha@example.com"}`,
          hints: [
            "Make the function generic: `<T extends object, K extends keyof T>`. `keys` is then `K[]`.",
            "`pick` returns `Pick<T, K>`; build it by looping over `keys` and copying `obj[key]` into a result object.",
            "TypeScript cannot prove a loop-built object matches `Pick<T, K>`. A single cast (`as Pick<T, K>`) on the result is the normal, accepted way to say it. For `omit`, `K extends keyof T` and `Omit<T, K>`.",
          ],
          solution: `function pick<T extends object, K extends keyof T>(obj: T, keys: K[]): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    result[key] = obj[key];
  }
  return result;
}

function omit<T extends object, K extends keyof T>(obj: T, keys: K[]): Omit<T, K> {
  const result = { ...obj };
  for (const key of keys) {
    delete result[key];
  }
  return result;
}

const user = { id: 7, name: "Asha", email: "asha@example.com", passwordHash: "x9f" };

const summary = pick(user, ["id", "name"]);
console.log(summary.name.toUpperCase(), summary.id + 1);

const safe = omit(user, ["passwordHash"]);
console.log(JSON.stringify(safe));

// @ts-expect-error "age" is not a key of user
pick(user, ["age"]);`,
          explain: "`K extends keyof T` ties the key list to the object: TypeScript infers `K` as the union of the literal keys you passed (`\"id\" | \"name\"`), so `Pick<T, K>` is exactly that slice. A `Record<string, unknown>` signature would accept anything and lose the types. Lodash's `_.pick` is typed this way.",
        },
        {
          id: "derive-from-code",
          title: "Derive types from values",
          task: "Replace each `unknown` with a utility type built from the existing values, so every check compiles. Do not write the result types out by hand.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type Status = "pending" | "active" | "suspended" | "deleted";

async function loadAccount(id: number, includeAudit = false) {
  return { id, plan: "gold" as "basic" | "gold", audit: includeAudit ? ["created"] : [] };
}

class RateLimiter {
  hits = 0;
  hit() { this.hits++; }
}

type LiveStatus = unknown;        // Status without "deleted"
type BlockedStatus = unknown;     // only "suspended" | "deleted"
type LoadArgs = unknown;          // the parameter list of loadAccount
type Account = unknown;           // the resolved value of loadAccount(...)
type Limiter = unknown;           // an instance of RateLimiter
type Present = unknown;           // string | null | undefined, minus the empties

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<LiveStatus, "pending" | "active" | "suspended">>;
type _t2 = Expect<Equal<BlockedStatus, "suspended" | "deleted">>;
type _t3 = Expect<Equal<LoadArgs, [id: number, includeAudit?: boolean]>>;
type _t4 = Expect<Equal<Account, { id: number; plan: "basic" | "gold"; audit: string[] }>>;
type _t5 = Expect<Equal<Limiter, RateLimiter>>;`,
          hints: [
            "`Exclude<Status, \"deleted\">` removes members; `Extract<Status, \"suspended\" | \"deleted\">` keeps them.",
            "Functions and classes are values, so use `typeof loadAccount` and `typeof RateLimiter` inside the utility type.",
            "`loadAccount` is async, so `ReturnType` gives a `Promise`. Wrap it: `Awaited<ReturnType<typeof loadAccount>>`. The last one is `NonNullable<string | null | undefined>`.",
          ],
          solution: `type Status = "pending" | "active" | "suspended" | "deleted";

async function loadAccount(id: number, includeAudit = false) {
  return { id, plan: "gold" as "basic" | "gold", audit: includeAudit ? ["created"] : [] };
}

class RateLimiter {
  hits = 0;
  hit() { this.hits++; }
}

type LiveStatus = Exclude<Status, "deleted">;
type BlockedStatus = Extract<Status, "suspended" | "deleted">;
type LoadArgs = Parameters<typeof loadAccount>;
type Account = Awaited<ReturnType<typeof loadAccount>>;
type Limiter = InstanceType<typeof RateLimiter>;
type Present = NonNullable<string | null | undefined>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<LiveStatus, "pending" | "active" | "suspended">>;
type _t2 = Expect<Equal<BlockedStatus, "suspended" | "deleted">>;
type _t3 = Expect<Equal<LoadArgs, [id: number, includeAudit?: boolean]>>;
type _t4 = Expect<Equal<Account, { id: number; plan: "basic" | "gold"; audit: string[] }>>;
type _t5 = Expect<Equal<Limiter, RateLimiter>>;`,
          explain: "The important habit: types come from **values** with `typeof`, then utility types reshape them. `Awaited<ReturnType<typeof fn>>` is the idiom for \"what an async function resolves to\". Because nothing is written twice, changing `loadAccount`'s return value updates `Account` with no other edit.",
        },
        {
          id: "my-utilities",
          title: "Re-implement the utilities",
          task: "Write your own `MyPartial`, `MyRequired`, `MyReadonly`, `MyPick`, `MyRecord` and `MyOmit`. A mapped type has the shape `{ [P in Keys]: Type }`; `keyof T` gives the keys of `T`, and `T[P]` the type at key `P`. The checks compare yours against the shapes the built-ins produce.",
          check: "types",
          starterErrors: ["TS2344", "TS2578"],
          starter: `type MyPartial<T> = T;                              // every property optional
type MyRequired<T> = T;                             // every property required
type MyReadonly<T> = T;                             // every property readonly
type MyPick<T, K extends keyof T> = T;              // only the keys K
type MyRecord<K extends PropertyKey, V> = {};       // an object with keys K, all of type V
type MyOmit<T, K extends PropertyKey> = T;          // T without the keys K (reuse MyPick and Exclude)

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

interface Todo { title: string; done?: boolean; readonly id: number }

type _t1 = Expect<Equal<MyPartial<Todo>, { title?: string; done?: boolean; readonly id?: number }>>;
type _t2 = Expect<Equal<MyRequired<Todo>, { title: string; done: boolean; readonly id: number }>>;
type _t3 = Expect<Equal<MyReadonly<Todo>, { readonly title: string; readonly done?: boolean; readonly id: number }>>;
type _t4 = Expect<Equal<MyPick<Todo, "title" | "done">, { title: string; done?: boolean }>>;
type _t5 = Expect<Equal<MyRecord<"a" | "b", number>, { a: number; b: number }>>;
type _t6 = Expect<Equal<MyOmit<Todo, "done">, { title: string; readonly id: number }>>;

const todo: MyReadonly<Todo> = { title: "write tests", id: 1 };
// @ts-expect-error readonly properties cannot be assigned
todo.title = "other";
// @ts-expect-error "nope" is not a key of Todo
type _bad = MyPick<Todo, "nope">;`,
          hints: [
            "`MyPartial<T> = { [P in keyof T]?: T[P] }`. Because you map over `keyof T` directly, optional and readonly flags of `T` are preserved (that is called a homomorphic mapped type).",
            "To remove a flag, prefix it with a minus: `-?` and `-readonly`. `MyRequired` is `{ [P in keyof T]-?: T[P] }`.",
            "`MyPick<T, K extends keyof T> = { [P in K]: T[P] }`, `MyRecord<K, V> = { [P in K]: V }`, and `MyOmit<T, K> = MyPick<T, Exclude<keyof T, K>>`. Add `extends keyof T` where the checks demand it.",
          ],
          solution: `type MyPartial<T> = { [P in keyof T]?: T[P] };
type MyRequired<T> = { [P in keyof T]-?: T[P] };
type MyReadonly<T> = { readonly [P in keyof T]: T[P] };
type MyPick<T, K extends keyof T> = { [P in K]: T[P] };
type MyRecord<K extends PropertyKey, V> = { [P in K]: V };
type MyOmit<T, K extends PropertyKey> = MyPick<T, Exclude<keyof T, K>>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

interface Todo { title: string; done?: boolean; readonly id: number }

type _t1 = Expect<Equal<MyPartial<Todo>, { title?: string; done?: boolean; readonly id?: number }>>;
type _t2 = Expect<Equal<MyRequired<Todo>, { title: string; done: boolean; readonly id: number }>>;
type _t3 = Expect<Equal<MyReadonly<Todo>, { readonly title: string; readonly done?: boolean; readonly id: number }>>;
type _t4 = Expect<Equal<MyPick<Todo, "title" | "done">, { title: string; done?: boolean }>>;
type _t5 = Expect<Equal<MyRecord<"a" | "b", number>, { a: number; b: number }>>;
type _t6 = Expect<Equal<MyOmit<Todo, "done">, { title: string; readonly id: number }>>;

const todo: MyReadonly<Todo> = { title: "write tests", id: 1 };
// @ts-expect-error readonly properties cannot be assigned
todo.title = "other";
// @ts-expect-error "nope" is not a key of Todo
type _bad = MyPick<Todo, "nope">;`,
          explain: "Every object utility is a one-line mapped type. `MyPick` constrains `K extends keyof T` (so typos are errors, unlike `Omit`), and `MyOmit` is built from it by picking everything that is not excluded. Note `MyOmit` takes `K extends PropertyKey`, exactly like the real `Omit`, which is why `Omit<T, \"typo\">` is silent. Being able to write these from memory is a common interview question.",
        },
      ],
      interview: [
        { q: "What is the difference between `Pick` and `Omit`, and which is safer?", a: "`Pick<T, K>` keeps the listed keys and requires them to exist on `T`; `Omit<T, K>` removes them but accepts any key, so a typo silently omits nothing. When leaking a field would be dangerous, an allow-list with `Pick` fails loudly on a typo, while `Omit` is an easy deny-list that can fail open." },
        { q: "How do you get the type of what an async function resolves to?", a: "`Awaited<ReturnType<typeof fn>>`. `typeof fn` takes the type of the function value, `ReturnType` gives its return type (a `Promise<X>`), and `Awaited` unwraps promises recursively to `X`." },
        { q: "Is `Readonly<T>` deep?", a: "No. It only marks the top-level properties readonly, so `Readonly<{ tags: string[] }>` still lets you `push` to `tags`. For nested data you need a recursive mapped type (or `as const` for literals), and at runtime `Object.freeze` is shallow too." },
      ],
    },
    {
      id: "keyof-typeof-indexed",
      title: "keyof, typeof & indexed access",
      summary: "Turn runtime values and object shapes into types: keyof, typeof in a type position, T[K], T[number] and as const.",
      minutes: 30,
      theory: [
        { type: "p", text: "Three small operators do most of the type-level work in everyday TypeScript. `keyof T` produces the **keys** of a type as a union, `typeof value` produces the **type of a value** (in a type position), and `T[K]` looks up the **type of a property**. Combined with `as const`, they let a single runtime constant be the source of truth for both your code and your types." },
        { type: "code", label: "keyof", code: `interface User { id: number; name: string; active: boolean }

type UserKey = keyof User;   // "id" | "name" | "active"

function setField<K extends keyof User>(user: User, key: K, value: User[K]) {
  user[key] = value;          // value must match the type of that key
}` },
        { type: "p", text: "`K extends keyof User` is the most common constraint in the language. It says \"the second argument must be one of the first argument's keys\", and it is what powers typed `get`, `pick` and `pluck` helpers." },
        { type: "p", text: "**typeof in a type position.** JavaScript's `typeof x` returns a string at runtime. In a **type** position TypeScript's `typeof x` instead returns the compile-time type of the variable `x`. This is how you reach the type of a constant, a function, or a class without writing it twice." },
        { type: "code", label: "typeof in types", code: `const defaults = { retries: 3, region: "ap-south-1" };

type Defaults = typeof defaults;        // { retries: number; region: string }
type DefaultKey = keyof typeof defaults; // "retries" | "region"` },
        { type: "warn", text: "`keyof Defaults` works on a type, but `keyof defaults` is an error: `defaults` is a value. For a value you always write `keyof typeof defaults`. Also, `typeof` in a type position only accepts an identifier or property access (`typeof obj.a`); `typeof getConfig()` is a syntax error." },
        { type: "p", text: "**Indexed access types.** `T[K]` is the type you get by reading property `K` of `T`. `K` can be a union (`User[\"id\" | \"name\"]` is `number | string`), and `T[keyof T]` is the union of **all** value types. For arrays and tuples, `T[number]` is the type of an element." },
        { type: "code", label: "indexed access", code: `type Id = User["id"];                       // number
type IdOrName = User["id" | "name"];        // number | string
type Values<T> = T[keyof T];                // union of every property type

type Row = (typeof rows)[number];           // element type of an array value
type Cell = [string, number][1];            // number (tuple position)` },
        { type: "p", text: "**as const: values become literal types.** Without help, TypeScript widens `[\"dev\", \"prod\"]` to `string[]`. `as const` freezes the literal: the array becomes a **readonly tuple** of literal types, and objects get `readonly` properties with literal values. Then `(typeof ENVS)[number]` is the union `\"dev\" | \"prod\"` and your list of valid values lives in exactly one place." },
        { type: "code", label: "one constant, both runtime and type", code: `const ENVS = ["dev", "staging", "prod"] as const;
type Env = (typeof ENVS)[number];            // "dev" | "staging" | "prod"

function isEnv(value: string): value is Env {
  return (ENVS as readonly string[]).includes(value);   // runtime validation uses the same list
}

const FLAGS = { beta: true, dark: false } as const;
type Flag = keyof typeof FLAGS;              // "beta" | "dark"` },
        { type: "tip", text: "`Object.keys(obj)` returns `string[]`, not `(keyof T)[]`, because an object may have extra keys at runtime. When you know the shape is exact, cast once: `(Object.keys(obj) as (keyof typeof obj)[])`. Do not sprinkle `any` instead." },
        { type: "list", items: [
            "`keyof` on a type with a string index signature (`{ [k: string]: V }`) gives `string | number`, because object keys are coerced to strings.",
            "`keyof` of a union is the keys they have **in common**; `keyof (A | B)` is `keyof A & keyof B`.",
            "`T[K]` needs `K extends keyof T`, otherwise it is an error. That constraint is what makes helper functions type-safe.",
          ] },
      ],
      example: {
        title: "One constant drives the types",
        code: `const ROLES = ["admin", "editor", "viewer"] as const;
type Role = (typeof ROLES)[number];

const PERMISSIONS = {
  admin: ["read", "write", "delete"],
  editor: ["read", "write"],
  viewer: ["read"],
} as const;

// every permission granted to any role
type Permission = (typeof PERMISSIONS)[Role][number];

function can(role: Role, permission: Permission): boolean {
  const granted: readonly string[] = PERMISSIONS[role];
  return granted.includes(permission);
}

function get<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

const limits = { maxItems: 50, label: "basic" };
const max = get(limits, "maxItems");     // number, not string | number
const label = get(limits, "label");      // string

for (const role of ROLES) {
  console.log(role, PERMISSIONS[role].length);
}
console.log(can("viewer", "write"), can("editor", "write"));
console.log(max + 1, label.toUpperCase());

// @ts-expect-error "owner" is not one of ROLES
const nobody: Role = "owner";`,
        output: `admin 3
editor 2
viewer 1
false true
51 BASIC`,
        notes: [
          "`Role` and `Permission` are never written out. Add `\"auditor\"` to `ROLES` or a new permission to the table and every function using them follows.",
          "`get(limits, \"maxItems\")` has the precise type `number`, because `K` is inferred as the literal `\"maxItems\"` and `T[\"maxItems\"]` is `number`.",
        ],
      },
      challenges: [
        {
          id: "derive-from-values",
          title: "Derive types from constants",
          task: "Replace each `unknown` with a type derived from the constants (`typeof`, `keyof`, `T[K]`, `T[number]`). Do not retype the literals by hand. `ValueOf` and `ElementOf` are generic helpers you define once and reuse.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `const ENVIRONMENTS = ["dev", "staging", "prod"] as const;
const config = { host: "localhost", port: 5432, ssl: false } as const;
const users = [
  { id: 1, name: "Asha" },
  { id: 2, name: "Ravi" },
];

type ValueOf<T> = unknown;                       // the union of T's property types
type ElementOf<T extends readonly unknown[]> = unknown;  // the element type of an array or tuple

type Environment = unknown;   // "dev" | "staging" | "prod"
type ConfigKey = unknown;     // "host" | "port" | "ssl"
type Port = unknown;          // the type of config.port
type ConfigValue = unknown;   // every value config can hold
type Row = unknown;           // one element of users

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<Environment, "dev" | "staging" | "prod">>;
type _t2 = Expect<Equal<ConfigKey, "host" | "port" | "ssl">>;
type _t3 = Expect<Equal<Port, 5432>>;
type _t4 = Expect<Equal<ConfigValue, "localhost" | 5432 | false>>;
type _t5 = Expect<Equal<Row, { id: number; name: string }>>;
type _t6 = Expect<Equal<ValueOf<{ a: 1; b: "x" }>, 1 | "x">>;
type _t7 = Expect<Equal<ElementOf<readonly ["a", "b"]>, "a" | "b">>;
type _t8 = Expect<Equal<ElementOf<number[]>, number>>;`,
          hints: [
            "Values need `typeof` to become types: `typeof config` is the object's type, and `keyof typeof config` its keys.",
            "`T[K]` indexes a type: `(typeof config)[\"port\"]`. A union of all of them is `T[keyof T]`.",
            "Arrays and tuples are indexed with `number`: `(typeof ENVIRONMENTS)[number]`. Generalise it as `T[number]` for `ElementOf`.",
          ],
          solution: `const ENVIRONMENTS = ["dev", "staging", "prod"] as const;
const config = { host: "localhost", port: 5432, ssl: false } as const;
const users = [
  { id: 1, name: "Asha" },
  { id: 2, name: "Ravi" },
];

type ValueOf<T> = T[keyof T];
type ElementOf<T extends readonly unknown[]> = T[number];

type Environment = ElementOf<typeof ENVIRONMENTS>;
type ConfigKey = keyof typeof config;
type Port = (typeof config)["port"];
type ConfigValue = ValueOf<typeof config>;
type Row = ElementOf<typeof users>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<Environment, "dev" | "staging" | "prod">>;
type _t2 = Expect<Equal<ConfigKey, "host" | "port" | "ssl">>;
type _t3 = Expect<Equal<Port, 5432>>;
type _t4 = Expect<Equal<ConfigValue, "localhost" | 5432 | false>>;
type _t5 = Expect<Equal<Row, { id: number; name: string }>>;
type _t6 = Expect<Equal<ValueOf<{ a: 1; b: "x" }>, 1 | "x">>;
type _t7 = Expect<Equal<ElementOf<readonly ["a", "b"]>, "a" | "b">>;
type _t8 = Expect<Equal<ElementOf<number[]>, number>>;`,
          explain: "`as const` is what makes `Port` the literal `5432` and `Environment` a union of literals; without it `config.port` would be plain `number`. `users` has no `as const`, so `Row` is the widened `{ id: number; name: string }`. `ElementOf<T extends readonly unknown[]>` accepts both mutable arrays and the readonly tuples `as const` produces.",
        },
        {
          id: "pluck-index-by",
          title: "Typed pluck and indexBy",
          task: "Make `pluck(items, key)` return an array of that property's type, and `indexBy(items, key)` return a `Map` from that property's value to the item. The call sites must compile without casts, and an unknown key must be a compile error.",
          starterErrors: ["TS18046", "TS2339", "TS2578"],
          starter: `function pluck(items: Record<string, unknown>[], key: string): unknown[] {
  return items.map((item) => item[key]);
}

function indexBy(items: Record<string, unknown>[], key: string): Map<unknown, unknown> {
  return new Map(items.map((item) => [item[key], item]));
}

const users = [
  { id: 1, name: "Asha", active: true },
  { id: 2, name: "Ravi", active: false },
  { id: 3, name: "Meera", active: true },
];

console.log(pluck(users, "name").map((name) => name.toUpperCase()).join(", "));
console.log(pluck(users, "id").reduce((sum, id) => sum + id, 0));

const byId = indexBy(users, "id");
console.log(byId.get(2)?.name);

// @ts-expect-error "age" is not a key of the user objects
pluck(users, "age");`,
          expected: `ASHA, RAVI, MEERA
6
Ravi`,
          hints: [
            "Generic over the item and the key: `<T, K extends keyof T>(items: T[], key: K)`.",
            "`pluck` returns `T[K][]`, and `indexBy` returns `Map<T[K], T>`.",
            "`new Map(items.map(...))` needs tuples; annotate the callback's return type as `[T[K], T]` so TypeScript does not infer an array.",
          ],
          solution: `function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {
  return items.map((item) => item[key]);
}

function indexBy<T, K extends keyof T>(items: T[], key: K): Map<T[K], T> {
  return new Map(items.map((item): [T[K], T] => [item[key], item]));
}

const users = [
  { id: 1, name: "Asha", active: true },
  { id: 2, name: "Ravi", active: false },
  { id: 3, name: "Meera", active: true },
];

console.log(pluck(users, "name").map((name) => name.toUpperCase()).join(", "));
console.log(pluck(users, "id").reduce((sum, id) => sum + id, 0));

const byId = indexBy(users, "id");
console.log(byId.get(2)?.name);

// @ts-expect-error "age" is not a key of the user objects
pluck(users, "age");`,
          explain: "`T` is inferred from the array and `K` from the string literal, so `T[K]` resolves to exactly `string` for `\"name\"` and `number` for `\"id\"`. That is why `.toUpperCase()` and `.reduce` compile with no casts. The `Record<string, unknown>` version loses everything: every result is `unknown`, and `\"age\"` would be accepted.",
        },
        {
          id: "status-codes",
          title: "A lookup table that defines its own type",
          task: "`STATUS_TEXT` is the single source of truth. Export `StatusCode` (the union of its keys), `statusText(code)` (returning the **exact** text type for that code, like `\"Not Found\"` for `404`) and `isStatusCode(value)`, a type guard for plain numbers. Adding a row to the table must update the types.",
          check: "test",
          starterErrors: ["TS2322", "TS2578"],
          starter: `export const STATUS_TEXT = {
  200: "OK",
  301: "Moved Permanently",
  404: "Not Found",
  500: "Internal Server Error",
} as const;

export type StatusCode = number;   // TODO: derive from STATUS_TEXT

export function statusText(code: StatusCode): string {
  return "";                       // TODO
}

export function isStatusCode(value: number): boolean {
  return false;                    // TODO: make it a type guard
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { statusText, isStatusCode } from "./main.ts";

test("statusText returns the exact literal", () => {
  const notFound: "Not Found" = statusText(404);
  const ok: "OK" = statusText(200);
  assert.equal(notFound, "Not Found");
  assert.equal(ok, "OK");
});

test("isStatusCode narrows a plain number", () => {
  const input: number = 500;
  if (isStatusCode(input)) {
    const text: "OK" | "Moved Permanently" | "Not Found" | "Internal Server Error" = statusText(input);
    assert.equal(text, "Internal Server Error");
  } else {
    assert.fail("500 is a known status code");
  }
  assert.equal(isStatusCode(201), false);
});

test("unknown codes are a compile error", () => {
  // @ts-expect-error 201 is not in the table
  statusText(201);
});`,
          hints: [
            "`keyof typeof STATUS_TEXT` is the union of the keys: `200 | 301 | 404 | 500`.",
            "For the exact text, make `statusText` generic: `<C extends StatusCode>(code: C): (typeof STATUS_TEXT)[C]`.",
            "A type guard returns `value is StatusCode`. At runtime `value in STATUS_TEXT` does the check.",
          ],
          solution: `export const STATUS_TEXT = {
  200: "OK",
  301: "Moved Permanently",
  404: "Not Found",
  500: "Internal Server Error",
} as const;

export type StatusCode = keyof typeof STATUS_TEXT;

export function statusText<C extends StatusCode>(code: C): (typeof STATUS_TEXT)[C] {
  return STATUS_TEXT[code];
}

export function isStatusCode(value: number): value is StatusCode {
  return value in STATUS_TEXT;
}`,
          explain: "`as const` keeps the keys as the numeric literals `200 | 301 | ...` and the values as string literals, so `keyof typeof` and `(typeof STATUS_TEXT)[C]` are both exact. The guard bridges the world of untyped input (a number from a socket) and the typed world: after `isStatusCode(input)` the compiler lets you call `statusText(input)`. This is the standard way to validate untrusted data against a constant table.",
        },
        {
          id: "get-in",
          title: "Type-safe nested access",
          task: "Write `getIn(obj, ...path)` for paths one, two and three keys deep. Each key must be constrained by the type reached so far, and the result must have the type at the end of the path. Use **overload signatures** for the typed API and one loose implementation signature.",
          starterErrors: ["TS2571", "TS2578"],
          starter: `function getIn(obj: unknown, ...path: string[]): unknown {
  return path.reduce<unknown>((current, key) => (current as Record<string, unknown>)[key], obj);
}

const settings = {
  name: "api",
  server: { port: 8080, tls: { enabled: true, cert: "server.pem" } },
};

console.log(getIn(settings, "name").toUpperCase());
console.log(getIn(settings, "server", "port") + 1);
console.log(getIn(settings, "server", "tls", "cert").length);

// @ts-expect-error "host" is not a key of settings.server
getIn(settings, "server", "host");`,
          expected: `API
8081
10`,
          hints: [
            "One overload per depth. For two keys: `<T, K1 extends keyof T, K2 extends keyof T[K1]>(obj: T, k1: K1, k2: K2): T[K1][K2]`.",
            "Add the one-key and three-key overloads the same way (`K3 extends keyof T[K1][K2]`, returning `T[K1][K2][K3]`).",
            "Callers only see the overloads. The implementation signature, `(obj: unknown, ...path: string[]): unknown`, is checked loosely and is not part of the public API.",
          ],
          solution: `function getIn<T, K1 extends keyof T>(obj: T, k1: K1): T[K1];
function getIn<T, K1 extends keyof T, K2 extends keyof T[K1]>(obj: T, k1: K1, k2: K2): T[K1][K2];
function getIn<T, K1 extends keyof T, K2 extends keyof T[K1], K3 extends keyof T[K1][K2]>(
  obj: T,
  k1: K1,
  k2: K2,
  k3: K3,
): T[K1][K2][K3];
function getIn(obj: unknown, ...path: PropertyKey[]): unknown {
  return path.reduce<unknown>((current, key) => (current as Record<PropertyKey, unknown>)[key], obj);
}

const settings = {
  name: "api",
  server: { port: 8080, tls: { enabled: true, cert: "server.pem" } },
};

console.log(getIn(settings, "name").toUpperCase());
console.log(getIn(settings, "server", "port") + 1);
console.log(getIn(settings, "server", "tls", "cert").length);

// @ts-expect-error "host" is not a key of settings.server
getIn(settings, "server", "host");`,
          explain: "Each later key is constrained by the type reached so far (`K2 extends keyof T[K1]`), so the compiler walks the object type as you type the path, and an autocomplete list shows only valid keys. Real libraries (lodash `get`, form libraries) cap this at a few levels with overloads, or use template-literal path strings, which you will meet in the last lesson of this level. The loose implementation signature is a known caveat: the compiler does not verify that the implementation honours the overloads, so keep it small.",
        },
      ],
      interview: [
        { q: "What does `keyof typeof obj` mean, and why is the `typeof` needed?", a: "`typeof obj` in a type position gives the compile-time type of the variable `obj`; `keyof` then yields that type's keys as a union of string literals. `keyof obj` alone is an error because `obj` is a value, and `keyof` only operates on types." },
        { q: "How do you turn an array of strings into a union type?", a: "Declare it `as const` so it becomes a readonly tuple of literals, then index with `number`: `const ROLES = [\"a\", \"b\"] as const; type Role = (typeof ROLES)[number];`. The array stays the single source of truth for both the runtime check and the type." },
        { q: "Why is `Object.keys(obj)` typed `string[]` instead of `(keyof T)[]`?", a: "Because TypeScript's object types are open: a value of type `{ a: number }` may have extra properties at runtime (structural typing). Returning `keyof T` would be unsound. If you know the object is exact you cast once, or you iterate a known key list instead." },
      ],
    },
    {
      id: "mapped-types",
      title: "Mapped types",
      summary: "Loop over the keys of a type to build a new one: modifiers, key remapping with as, filtering by value type, and why homomorphic mapped types keep optionality.",
      minutes: 35,
      theory: [
        { type: "p", text: "A **mapped type** builds a new object type by looping over a set of keys, the way a `for...in` loop builds an object. The syntax is `{ [K in Keys]: ValueType }`, where `K` takes each key in `Keys` in turn and the value type may use `K`. `Partial`, `Readonly`, `Pick` and `Record` from the last lesson are each one line of this." },
        { type: "code", label: "the basic shape", code: `type Flags<T> = { [K in keyof T]: boolean };

interface Features { search: string; export: number }
type FeatureFlags = Flags<Features>;     // { search: boolean; export: boolean }

type Direction = "up" | "down";
type Moves = { [D in Direction]: number };  // { up: number; down: number }` },
        { type: "p", text: "**Homomorphic mapped types keep modifiers.** When the key set is written exactly `keyof T` (or `keyof` of a type parameter), TypeScript knows the new type is a transformation of `T` and **copies the optional (`?`) and `readonly` flags** from each property. That is why `Partial<T>` and friends round-trip so cleanly, and why `{ [K in keyof T]: string }` keeps `name?: string` optional. Such mapped types are called **homomorphic**." },
        { type: "code", label: "optional is kept only for keyof T", code: `interface User { id: number; nick?: string }

type Same     = { [K in keyof User]: string };    // { id: string; nick?: string }   (nick still optional)
type Lost     = { [K in "id" | "nick"]: string }; // { id: string; nick: string }    (plain union: flags lost)
type AlsoLost = Record<keyof User, string>;       // { id: string; nick: string }    (Record is not homomorphic)` },
        { type: "warn", text: "`Record<keyof T, X>` looks equivalent to `{ [K in keyof T]: X }` but is **not**: it drops optional and readonly. If you want to preserve the shape of `T`, write the mapped type with `keyof T` directly." },
        { type: "p", text: "**Modifiers: add or remove ? and readonly.** Prefix a modifier with `+` (default) to add it or `-` to remove it. `-?` makes properties required (and strips the `undefined` that optionality added), and `-readonly` makes them writable." },
        { type: "code", label: "modifiers", code: `type Mutable<T>  = { -readonly [K in keyof T]: T[K] };
type Concrete<T> = { [K in keyof T]-?: T[K] };       // same as Required<T>
type Frozen<T>   = { +readonly [K in keyof T]+?: T[K] };` },
        { type: "p", text: "**Key remapping with as.** Since TypeScript 4.1 a mapped type can **rename** keys with `as`: `{ [K in keyof T as NewKey]: ... }`. The new key can be computed from `K` with template literals, and if `NewKey` is `never` the key is **dropped**. That gives you renaming and filtering in one construct." },
        { type: "code", label: "renaming and filtering", code: `// rename: name -> getName
type Getters<T> = {
  [K in keyof T as \`get\${Capitalize<string & K>}\`]: () => T[K];
};

// filter: keep only keys whose value type is V
type PickByType<T, V> = {
  [K in keyof T as T[K] extends V ? K : never]: T[K];
};

interface Product { name: string; price: number; sku: string }
type G = Getters<Product>;            // { getName: () => string; getPrice: () => number; getSku: () => string }
type Strings = PickByType<Product, string>;   // { name: string; sku: string }` },
        { type: "tip", text: "`string & K` appears in remapped keys because `keyof T` may include `number` and `symbol`, which `Capitalize` and template literals reject. Intersecting with `string` keeps only the string keys. You will see this idiom constantly." },
        { type: "list", items: [
            "On a **primitive**, a homomorphic mapped type returns the primitive unchanged: `Partial<string>` is `string`. This is what lets a recursive `DeepReadonly` work without a base case.",
            "On an **array or tuple**, a homomorphic mapped type maps the elements and keeps the array shape: `Readonly<string[]>` is `readonly string[]`.",
            "On a **union**, a homomorphic mapped type distributes over each member.",
            "A mapped type can also loop over a union of objects with `as`: `{ [E in Event as E[\"type\"]]: E }` turns a discriminated union into a lookup table keyed by `type`.",
          ] },
      ],
      example: {
        title: "A form state derived from the model",
        code: `interface Settings {
  theme: "light" | "dark";
  fontSize: number;
  autosave: boolean;
}

type Field<V> = { value: V; dirty: boolean };
type FormState<T> = { [K in keyof T]: Field<T[K]> };

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

function initialState(settings: Settings): FormState<Settings> {
  return {
    theme: { value: settings.theme, dirty: false },
    fontSize: { value: settings.fontSize, dirty: false },
    autosave: { value: settings.autosave, dirty: false },
  };
}

const defaults: Readonly<Settings> = { theme: "light", fontSize: 14, autosave: true };
const form = initialState(defaults);

form.fontSize = { value: 18, dirty: true };

// @ts-expect-error fontSize is a Field<number>, so a string value is rejected
const wrong: FormState<Settings>["fontSize"] = { value: "big", dirty: true };

// Mutable strips readonly again, so a copy of the defaults can be edited
const draft: Mutable<Readonly<Settings>> = { ...defaults };
draft.theme = "dark";

console.log(form.fontSize.value, form.fontSize.dirty, form.theme.dirty);
console.log(draft.theme, defaults.theme);`,
        output: `18 true false
dark light`,
        notes: [
          "`FormState<Settings>` has one `Field<...>` per setting and the right value type in each, derived rather than written by hand. Add `language: string` to `Settings` and the compiler immediately demands it in `initialState`.",
          "`Mutable<Readonly<Settings>>` strips `readonly` again, so the copy can be edited while `defaults` stays protected. Indexing a mapped type (`FormState<Settings>[\"fontSize\"]`) gives you the type of a single field.",
        ],
      },
      challenges: [
        {
          id: "modifiers",
          title: "Flip the modifiers",
          task: "Write `Nullable`, `Mutable`, `Concrete` and `Flags` as mapped types over `keyof T`, so the compiler's checks below the marker pass. `Nullable` adds `| null` to each value, `Mutable` removes `readonly`, `Concrete` removes `?`, and `Flags` replaces each value with `boolean`. All must keep the modifiers they are not asked to change.",
          check: "types",
          starterErrors: ["TS2344", "TS2540", "TS2578"],
          starter: `type Nullable<T> = T;
type Mutable<T> = T;
type Concrete<T> = T;
type Flags<T> = T;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

interface Profile { readonly id: number; name: string; bio?: string }

type _t1 = Expect<Equal<Nullable<Profile>, { readonly id: number | null; name: string | null; bio?: string | null }>>;
type _t2 = Expect<Equal<Mutable<Profile>, { id: number; name: string; bio?: string }>>;
type _t3 = Expect<Equal<Concrete<Profile>, { readonly id: number; name: string; bio: string }>>;
type _t4 = Expect<Equal<Flags<Profile>, { readonly id: boolean; name: boolean; bio?: boolean }>>;

const p: Mutable<Profile> = { id: 1, name: "Asha" };
p.id = 2;
// @ts-expect-error bio is still optional in Mutable, but required in Concrete
const c: Concrete<Profile> = { id: 1, name: "Asha" };`,
          hints: [
            "All four start from `{ [K in keyof T]: ... }`. Because the key set is `keyof T`, optional and readonly flags carry over automatically.",
            "`Nullable`: value `T[K] | null`. `Flags`: value `boolean`.",
            "`Mutable` needs `-readonly` before the bracket, `Concrete` needs `-?` after it: `{ -readonly [K in keyof T]: T[K] }`, `{ [K in keyof T]-?: T[K] }`.",
          ],
          solution: `type Nullable<T> = { [K in keyof T]: T[K] | null };
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Concrete<T> = { [K in keyof T]-?: T[K] };
type Flags<T> = { [K in keyof T]: boolean };

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

interface Profile { readonly id: number; name: string; bio?: string }

type _t1 = Expect<Equal<Nullable<Profile>, { readonly id: number | null; name: string | null; bio?: string | null }>>;
type _t2 = Expect<Equal<Mutable<Profile>, { id: number; name: string; bio?: string }>>;
type _t3 = Expect<Equal<Concrete<Profile>, { readonly id: number; name: string; bio: string }>>;
type _t4 = Expect<Equal<Flags<Profile>, { readonly id: boolean; name: boolean; bio?: boolean }>>;

const p: Mutable<Profile> = { id: 1, name: "Asha" };
p.id = 2;
// @ts-expect-error bio is still optional in Mutable, but required in Concrete
const c: Concrete<Profile> = { id: 1, name: "Asha" };`,
          explain: "The fact that `Nullable` and `Flags` kept `readonly id` and `bio?` without any extra code is the homomorphic rule at work: the mapping is over `keyof T`, so TypeScript copies the flags. Only `-readonly` and `-?` take them away. If you had written `Record<keyof T, boolean>` for `Flags`, the `_t4` check would fail because `Record` drops them.",
        },
        {
          id: "validators",
          title: "A validator for every field",
          task: "Define `Validators<T>`: an object with one predicate per key of `T`, each receiving a value of **that key's type**. Then use it in `validate`, which returns the names of the fields that fail. Forgetting a validator, or writing one for the wrong type, must be a compile error.",
          starterErrors: ["TS7053", "TS7006", "TS2578"],
          starter: `type Validators<T> = {};   // TODO: one (value) => boolean per key of T

function validate<T>(input: T, validators: Validators<T>): string[] {
  const failures: string[] = [];
  for (const key of Object.keys(validators)) {
    if (!validators[key](input[key])) failures.push(key);
  }
  return failures;
}

interface Signup { email: string; age: number; acceptedTerms: boolean }

const signupRules: Validators<Signup> = {
  email: (value) => value.includes("@"),
  age: (value) => value >= 18,
  acceptedTerms: (value) => value === true,
};

console.log(validate({ email: "asha@example.com", age: 30, acceptedTerms: true }, signupRules));
console.log(validate({ email: "nope", age: 12, acceptedTerms: true }, signupRules));

// @ts-expect-error acceptedTerms has no validator
const incomplete: Validators<Signup> = {
  email: (value) => value.includes("@"),
  age: (value) => value >= 18,
};`,
          expected: `[]
[ 'email', 'age' ]`,
          hints: [
            "`{ [K in keyof T]: (value: T[K]) => boolean }`. Inside the mapped type `T[K]` is the value type for the current key.",
            "`Object.keys` returns `string[]`, so indexing with those strings fails. Iterate `(Object.keys(validators) as (keyof T)[])`.",
            "Return the failing keys as strings: `String(key)`, since a `keyof T` can be a number or symbol.",
          ],
          solution: `type Validators<T> = { [K in keyof T]: (value: T[K]) => boolean };

function validate<T>(input: T, validators: Validators<T>): string[] {
  const failures: string[] = [];
  for (const key of Object.keys(validators) as (keyof T)[]) {
    if (!validators[key](input[key])) failures.push(String(key));
  }
  return failures;
}

interface Signup { email: string; age: number; acceptedTerms: boolean }

const signupRules: Validators<Signup> = {
  email: (value) => value.includes("@"),
  age: (value) => value >= 18,
  acceptedTerms: (value) => value === true,
};

console.log(validate({ email: "asha@example.com", age: 30, acceptedTerms: true }, signupRules));
console.log(validate({ email: "nope", age: 12, acceptedTerms: true }, signupRules));

// @ts-expect-error acceptedTerms has no validator
const incomplete: Validators<Signup> = {
  email: (value) => value.includes("@"),
  age: (value) => value >= 18,
};`,
          explain: "The mapped type ties each rule to its field: `value` in the `age` rule is contextually typed `number`, so `value >= 18` compiles, and `value.includes` is only available in the `email` rule. Because the mapped type is required (not `Partial`), omitting a key is an error. The cast on `Object.keys` is the one honest place where the compiler cannot know the object has no extra keys.",
        },
        {
          id: "remap-keys",
          title: "Rename and filter keys with as",
          task: "Write `Getters<T>` (`name` becomes `getName: () => string`), `Setters<T>` (`name` becomes `setName: (value: string) => void`) and `PickByType<T, V>` (keep only properties whose value type is assignable to `V`) with `as` key remapping.",
          check: "types",
          starterErrors: ["TS2344", "TS2339"],
          starter: `type Getters<T> = {};
type Setters<T> = {};
type PickByType<T, V> = {};

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

interface Product { name: string; price: number; sku: string }

type _t1 = Expect<Equal<Getters<Product>, { getName: () => string; getPrice: () => number; getSku: () => string }>>;
type _t2 = Expect<Equal<Setters<Product>, { setName: (value: string) => void; setPrice: (value: number) => void; setSku: (value: string) => void }>>;
type _t3 = Expect<Equal<PickByType<Product, string>, { name: string; sku: string }>>;
type _t4 = Expect<Equal<PickByType<Product, number>, { price: number }>>;
type _t5 = Expect<Equal<PickByType<Product, boolean>, {}>>;

declare const getters: Getters<Product>;
const label: string = getters.getName();
// @ts-expect-error there is no plain "name" key any more
getters.name;`,
          hints: [
            "The `as` clause computes the new key. Write a template literal type there: the text `get` followed by `Capitalize<string & K>` in a `${ }` slot. The value part is still written in terms of the original `K`.",
            "`Setters` is the same with `(value: T[K]) => void`.",
            "For `PickByType` the key becomes `never` (dropped) when the value does not match: `as T[K] extends V ? K : never`.",
          ],
          solution: `type Getters<T> = {
  [K in keyof T as \`get\${Capitalize<string & K>}\`]: () => T[K];
};
type Setters<T> = {
  [K in keyof T as \`set\${Capitalize<string & K>}\`]: (value: T[K]) => void;
};
type PickByType<T, V> = {
  [K in keyof T as T[K] extends V ? K : never]: T[K];
};

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

interface Product { name: string; price: number; sku: string }

type _t1 = Expect<Equal<Getters<Product>, { getName: () => string; getPrice: () => number; getSku: () => string }>>;
type _t2 = Expect<Equal<Setters<Product>, { setName: (value: string) => void; setPrice: (value: number) => void; setSku: (value: string) => void }>>;
type _t3 = Expect<Equal<PickByType<Product, string>, { name: string; sku: string }>>;
type _t4 = Expect<Equal<PickByType<Product, number>, { price: number }>>;
type _t5 = Expect<Equal<PickByType<Product, boolean>, {}>>;

declare const getters: Getters<Product>;
const label: string = getters.getName();
// @ts-expect-error there is no plain "name" key any more
getters.name;`,
          explain: "The `as` clause is evaluated per key: it can rename (template literal), keep (`K`) or drop (`never`). `string & K` narrows the key to its string part so `Capitalize` accepts it. `PickByType` uses a conditional type inside the key position; the next lesson covers conditional types properly. Notice that the original value type is still `T[K]`, since the remapping only affects the key.",
        },
        {
          id: "deep-readonly",
          title: "DeepReadonly and deepFreeze",
          task: "Export a recursive `DeepReadonly<T>` (readonly at every nesting level, including arrays) and `deepFreeze(value)`, which freezes the value and all nested objects at runtime and returns it typed as `DeepReadonly<T>`. The tests assert the runtime freezing and use `@ts-expect-error` to prove nested writes are compile errors.",
          check: "test",
          starterErrors: ["TS2578"],
          starter: `export type DeepReadonly<T> = T;   // TODO: readonly at every level

export function deepFreeze<T>(value: T): DeepReadonly<T> {
  return value;                       // TODO: freeze it, recursively
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { deepFreeze } from "./main.ts";

const config = deepFreeze({
  server: { host: "localhost", ports: [80, 443] },
  debug: false,
});

test("freezes every level at runtime", () => {
  assert.ok(Object.isFrozen(config));
  assert.ok(Object.isFrozen(config.server));
  assert.ok(Object.isFrozen(config.server.ports));
});

test("nested writes are compile errors", () => {
  assert.throws(() => {
    // @ts-expect-error host is readonly
    config.server.host = "example.com";
  }, TypeError);
  assert.throws(() => {
    // @ts-expect-error a readonly array has no push
    config.server.ports.push(8080);
  }, TypeError);
});

test("primitives pass through", () => {
  const n: number = deepFreeze(5);
  assert.equal(n, 5);
});`,
          hints: [
            "`type DeepReadonly<T> = { readonly [K in keyof T]: DeepReadonly<T[K]> }`. The mapped type is recursive.",
            "No base case is needed: a homomorphic mapped type applied to a primitive (like `number`) returns the primitive, and applied to an array it returns a readonly array.",
            "At runtime freeze the children first: `for (const child of Object.values(value)) deepFreeze(child)`, then `Object.freeze(value)`. Guard with `typeof value === \"object\" && value !== null`. One cast on the return is acceptable.",
          ],
          solution: `export type DeepReadonly<T> = { readonly [K in keyof T]: DeepReadonly<T[K]> };

export function deepFreeze<T>(value: T): DeepReadonly<T> {
  if (typeof value === "object" && value !== null) {
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
    Object.freeze(value);
  }
  return value as DeepReadonly<T>;
}`,
          explain: "Each level maps to a readonly version of itself, so `config.server.ports` becomes `readonly number[]` and `push` disappears from its type. The runtime half matters as much as the type half: `Readonly` is only a compile-time promise, and `Object.freeze` is shallow, so both must recurse. Children are frozen before the parent, and the cast is the one place we assert what the compiler cannot see. (Functions and class instances would need extra handling in a production version.)",
        },
      ],
      interview: [
        { q: "What is a homomorphic mapped type and why does it matter?", a: "A mapped type of the form `{ [K in keyof T]: ... }`. Because the keys come directly from `keyof T`, TypeScript copies each property's `?` and `readonly` modifiers into the result, and such a type distributes over unions and passes primitives through. `Record<keyof T, X>` or a hand-written key union does not preserve them." },
        { q: "How do you remove `readonly` or optionality from every property?", a: "With a minus modifier in a mapped type: `{ -readonly [K in keyof T]: T[K] }` and `{ [K in keyof T]-?: T[K] }`. The latter is how `Required<T>` is defined, and it also removes the `undefined` that optionality added." },
        { q: "How do you filter the keys of a type by the type of their values?", a: "Use key remapping with `as` and drop the keys you do not want by mapping them to `never`: `{ [K in keyof T as T[K] extends string ? K : never]: T[K] }`." },
      ],
    },
    {
      id: "conditional-types",
      title: "Conditional types",
      summary: "T extends U ? X : Y: type-level if/else, distribution over unions, how to switch it off, and the caveats of conditional return types.",
      minutes: 35,
      theory: [
        { type: "p", text: "A **conditional type** chooses between two types based on a relationship: `T extends U ? X : Y` reads \"if `T` is assignable to `U`, the result is `X`, otherwise `Y`\". It is an `if` expression that runs inside the compiler, and it is what lets a type depend on another type. `Exclude`, `Extract`, `NonNullable` and `ReturnType` are all conditional types." },
        { type: "code", label: "the basics", code: `type IsString<T> = T extends string ? true : false;

type A = IsString<"hi">;     // true  ("hi" is assignable to string)
type B = IsString<42>;       // false

// chain them like else-if
type Kind<T> = T extends string ? "text"
             : T extends number ? "number"
             : T extends boolean ? "flag"
             : "other";` },
        { type: "p", text: "**Distribution over unions.** When the type being checked is a **naked type parameter** (just `T`, not wrapped in anything) and you pass a union, the conditional is applied to **each member separately** and the results are unioned back together. This is called a *distributive* conditional type, and it is the single most important behaviour to understand." },
        { type: "code", label: "distribution", code: `type ToArray<T> = T extends unknown ? T[] : never;

type X = ToArray<string | number>;   // string[] | number[]   (one array type per member)

// how the compiler evaluates it:
//   ToArray<string> | ToArray<number>  ->  string[] | number[]` },
        { type: "p", text: "Distribution is why `Exclude<\"a\" | \"b\" | \"c\", \"a\">` works: each member is tested against `\"a\"`, the matching one becomes `never`, and `never` disappears from a union." },
        { type: "code", label: "Exclude, Extract and NonNullable by hand", code: `type MyExclude<T, U> = T extends U ? never : T;
type MyExtract<T, U> = T extends U ? T : never;
type MyNonNullable<T> = T extends null | undefined ? never : T;` },
        { type: "p", text: "**Turning distribution off.** Wrap **both** sides of `extends` in a one-element tuple, so `T` is no longer naked, and the union is checked as a whole." },
        { type: "code", label: "non-distributive", code: `type ToArrayWhole<T> = [T] extends [unknown] ? T[] : never;

type Y = ToArrayWhole<string | number>;   // (string | number)[]

// the classic use: detecting never
type IsNever<T> = [T] extends [never] ? true : false;` },
        { type: "warn", text: "`never` is the **empty union**, so a distributive conditional over `never` has nothing to distribute over and returns `never`, not the \"else\" branch. `type IsNever<T> = T extends never ? true : false` therefore returns `never` for `IsNever<never>`. Use `[T] extends [never]`. The same trap hits `IsString<never>`, and `boolean` is secretly `true | false`, so `IsString<boolean>` distributes too." },
        { type: "p", text: "**Conditional return types.** A return type can depend on the argument type: `function newId<K extends \"user\" | \"order\">(kind: K): IdOf<K>`. Callers get a precise result, but **inside** the function `K` is still unresolved, so the compiler cannot check that your `return` matches `IdOf<K>` and you need a cast. For anything non-trivial, **overloads** are the safer alternative: each signature is concrete, and only the one hidden implementation signature is loose." },
        { type: "code", label: "overloads vs conditional return", code: `// conditional: precise for callers, but the body needs "as"
type IdOf<K extends "user" | "order"> = K extends "user" ? number : string;
function newId<K extends "user" | "order">(kind: K): IdOf<K> {
  return (kind === "user" ? 1 : "ORD-1") as IdOf<K>;
}

// overloads: each signature is concrete
function parse(raw: string, asNumber: true): number;
function parse(raw: string, asNumber: false): string;
function parse(raw: string, asNumber: boolean): number | string {
  return asNumber ? Number(raw) : raw;
}` },
        { type: "tip", text: "The implementation signature of an overloaded function is **not visible to callers** and is not checked against the overloads beyond basic compatibility, so the compiler will not catch an implementation that returns the wrong thing for one overload. Keep the body small and test it." },
      ],
      example: {
        title: "A conditional return type, with compile-time proof",
        code: `type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type Kind = "user" | "order";
type IdOf<K extends Kind> = K extends "user" ? number : string;

function newId<K extends Kind>(kind: K): IdOf<K> {
  // the body cannot be checked against IdOf<K>, so one cast is needed
  return (kind === "user" ? 1001 : "ORD-1001") as IdOf<K>;
}

const userId = newId("user");
const orderId = newId("order");

type _userId = Expect<Equal<typeof userId, number>>;
type _orderId = Expect<Equal<typeof orderId, string>>;

// distributive: one array type per union member
type ToArray<T> = T extends unknown ? T[] : never;
type _each = Expect<Equal<ToArray<string | number>, string[] | number[]>>;

// non-distributive: the union is checked as a whole
type ToArrayWhole<T> = [T] extends [unknown] ? T[] : never;
type _whole = Expect<Equal<ToArrayWhole<string | number>, (string | number)[]>>;

console.log(userId + 1, orderId.toLowerCase());`,
        output: `1002 ord-1001`,
        notes: [
          "The `Expect<Equal<...>>` lines are the compiler checking itself: if `newId(\"user\")` were typed `string | number`, `tsc` would fail. They produce no runtime code.",
          "`ToArray` and `ToArrayWhole` differ only in `[T] extends [unknown]` versus `T extends unknown`, yet one yields two array types and the other one array of a union.",
        ],
      },
      challenges: [
        {
          id: "by-hand",
          title: "Exclude, Extract and NonNullable by hand",
          task: "Write `MyExclude`, `MyExtract` and `MyNonNullable` without using the built-ins. Each is a single distributive conditional type.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type MyExclude<T, U> = T;
type MyExtract<T, U> = T;
type MyNonNullable<T> = T;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<MyExclude<"a" | "b" | "c", "a" | "b">, "c">>;
type _t2 = Expect<Equal<MyExclude<string | number | boolean, string>, number | boolean>>;
type _t3 = Expect<Equal<MyExclude<{ kind: "a" } | { kind: "b" }, { kind: "a" }>, { kind: "b" }>>;
type _t4 = Expect<Equal<MyExtract<"a" | 1 | true, string | number>, "a" | 1>>;
type _t5 = Expect<Equal<MyExtract<string | (() => void), Function>, () => void>>;
type _t6 = Expect<Equal<MyNonNullable<string | null | undefined>, string>>;
type _t7 = Expect<Equal<MyExclude<never, string>, never>>;`,
          hints: [
            "`MyExclude<T, U> = T extends U ? never : T`. Because `T` is a naked type parameter, it is applied to each union member.",
            "`MyExtract` is the mirror image: keep `T` when it extends `U`, drop it otherwise.",
            "`MyNonNullable<T>` is `MyExclude<T, null | undefined>`, written out directly.",
          ],
          solution: `type MyExclude<T, U> = T extends U ? never : T;
type MyExtract<T, U> = T extends U ? T : never;
type MyNonNullable<T> = T extends null | undefined ? never : T;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<MyExclude<"a" | "b" | "c", "a" | "b">, "c">>;
type _t2 = Expect<Equal<MyExclude<string | number | boolean, string>, number | boolean>>;
type _t3 = Expect<Equal<MyExclude<{ kind: "a" } | { kind: "b" }, { kind: "a" }>, { kind: "b" }>>;
type _t4 = Expect<Equal<MyExtract<"a" | 1 | true, string | number>, "a" | 1>>;
type _t5 = Expect<Equal<MyExtract<string | (() => void), Function>, () => void>>;
type _t6 = Expect<Equal<MyNonNullable<string | null | undefined>, string>>;
type _t7 = Expect<Equal<MyExclude<never, string>, never>>;`,
          explain: "Exclusion works by mapping the unwanted members to `never`, which vanishes from a union, so there is no \"remove from union\" operation: you rewrite every member to itself or to `never`. `_t7` shows the other half of the story: a distributive conditional over `never` returns `never` because there is nothing to iterate.",
        },
        {
          id: "shape-checks",
          title: "Distribute, or don't",
          task: "Implement the five helpers. `IsArray` and `Flatten` and `ToArray` are distributive; `ToArrayWhole` and `IsNever` must **not** distribute. The checks include the traps: `IsArray<string[] | number>` is `boolean` (both answers), while `IsNever<never>` has to be `true`.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type IsArray<T> = false;       // true for arrays and readonly arrays and tuples
type Flatten<T> = T;            // the element type if T is an array, otherwise T itself
type ToArray<T> = T;            // T[] for each union member separately
type ToArrayWhole<T> = T;       // one array of the whole union
type IsNever<T> = false;        // true only for never

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<IsArray<string[]>, true>>;
type _t2 = Expect<Equal<IsArray<readonly [1, 2]>, true>>;
type _t3 = Expect<Equal<IsArray<string>, false>>;
type _t4 = Expect<Equal<IsArray<string[] | number>, boolean>>;
type _t5 = Expect<Equal<Flatten<string[]>, string>>;
type _t6 = Expect<Equal<Flatten<number>, number>>;
type _t7 = Expect<Equal<Flatten<(string | number)[] | boolean>, string | number | boolean>>;
type _t8 = Expect<Equal<ToArray<string | number>, string[] | number[]>>;
type _t9 = Expect<Equal<ToArrayWhole<string | number>, (string | number)[]>>;
type _t10 = Expect<Equal<IsNever<never>, true>>;
type _t11 = Expect<Equal<IsNever<string>, false>>;
type _t12 = Expect<Equal<IsNever<undefined>, false>>;`,
          hints: [
            "`IsArray<T> = T extends readonly unknown[] ? true : false`. A union input produces `true | false`, which is `boolean`.",
            "`Flatten<T> = T extends readonly unknown[] ? T[number] : T`. Indexing an array type with `number` gives its element type.",
            "To stop distribution, wrap both sides in a tuple: `[T] extends [never] ? true : false`. Use the same idea for `ToArrayWhole`.",
          ],
          solution: `type IsArray<T> = T extends readonly unknown[] ? true : false;
type Flatten<T> = T extends readonly unknown[] ? T[number] : T;
type ToArray<T> = T extends unknown ? T[] : never;
type ToArrayWhole<T> = [T] extends [unknown] ? T[] : never;
type IsNever<T> = [T] extends [never] ? true : false;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<IsArray<string[]>, true>>;
type _t2 = Expect<Equal<IsArray<readonly [1, 2]>, true>>;
type _t3 = Expect<Equal<IsArray<string>, false>>;
type _t4 = Expect<Equal<IsArray<string[] | number>, boolean>>;
type _t5 = Expect<Equal<Flatten<string[]>, string>>;
type _t6 = Expect<Equal<Flatten<number>, number>>;
type _t7 = Expect<Equal<Flatten<(string | number)[] | boolean>, string | number | boolean>>;
type _t8 = Expect<Equal<ToArray<string | number>, string[] | number[]>>;
type _t9 = Expect<Equal<ToArrayWhole<string | number>, (string | number)[]>>;
type _t10 = Expect<Equal<IsNever<never>, true>>;
type _t11 = Expect<Equal<IsNever<string>, false>>;
type _t12 = Expect<Equal<IsNever<undefined>, false>>;`,
          explain: "A plain `T extends ...` distributes, and `[T] extends [...]` does not. `IsNever` is the classic reason to know the difference: with a naked `T` the result for `never` would be `never`, not `true`. `Flatten` uses `T[number]` rather than `infer` here; the next lesson shows `infer` doing the same job and more.",
        },
        {
          id: "find-user-overloads",
          title: "A return type that depends on the options",
          task: "`findUser(id)` may return `undefined`, but `findUser(id, { required: true })` must return a plain `User` (and throw if none exists). Give it signatures so the tests' call sites type-check: a required lookup is a `User`, a normal lookup is `User | undefined`. Overloads or a conditional return type both work.",
          check: "test",
          starterErrors: ["TS2322"],
          starter: `export interface User { id: number; name: string }

const USERS: User[] = [
  { id: 1, name: "Asha" },
  { id: 2, name: "Ravi" },
];

export function findUser(id: number, options?: { required?: boolean }): User | undefined {
  return USERS.find((user) => user.id === id);   // TODO: throw when required and missing
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { findUser, type User } from "./main.ts";

test("a required lookup is a plain User", () => {
  const user: User = findUser(1, { required: true });
  assert.equal(user.name, "Asha");
});

test("a required lookup of a missing id throws", () => {
  assert.throws(() => findUser(99, { required: true }), /user 99 not found/);
});

test("an ordinary lookup may be undefined", () => {
  assert.equal(findUser(99), undefined);
  const maybe = findUser(2);
  // @ts-expect-error maybe could be undefined
  assert.equal(maybe.name, "Ravi");
  assert.equal(findUser(2, { required: false })?.name, "Ravi");
});`,
          hints: [
            "Put the specific overload first: `findUser(id: number, options: { required: true }): User;`, then `findUser(id: number, options?: { required?: boolean }): User | undefined;`.",
            "The implementation signature comes last and must be compatible with both: it returns `User | undefined`.",
            "Alternative: `function findUser<R extends boolean = false>(id: number, options?: { required: R }): R extends true ? User : User | undefined`, which needs a cast inside the body.",
          ],
          solution: `export interface User { id: number; name: string }

const USERS: User[] = [
  { id: 1, name: "Asha" },
  { id: 2, name: "Ravi" },
];

export function findUser(id: number, options: { required: true }): User;
export function findUser(id: number, options?: { required?: boolean }): User | undefined;
export function findUser(id: number, options: { required?: boolean } = {}): User | undefined {
  const user = USERS.find((candidate) => candidate.id === id);
  if (user === undefined && options.required) {
    throw new Error(\`user \${id} not found\`);
  }
  return user;
}`,
          explain: "Overload resolution picks the first signature that matches the call, so `{ required: true }` lands on the first one and the result is a plain `User`; anything else falls through to the second. The third signature is the implementation and is invisible to callers, which is also its danger: the compiler would accept a body that returned `undefined` for a required lookup. The generic conditional alternative gives the same call-site types but forces an `as` cast in the body, which is the same caveat in a different place.",
        },
        {
          id: "key-kinds",
          title: "Sort keys into kinds",
          task: "Write `FunctionKeys<T>` (keys whose values are functions), `DataOnly<T>` (the type without its methods), `OptionalKeys<T>` and `RequiredKeys<T>`. The usual pattern is a mapped type that maps each key to itself or to `never`, indexed by `[keyof T]` to collect the survivors into a union.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type FunctionKeys<T> = never;
type DataOnly<T> = T;
type OptionalKeys<T> = never;
type RequiredKeys<T> = never;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

interface Account {
  id: number;
  email: string;
  nickname?: string;
  lastLogin?: Date;
  save(): void;
  deactivate(reason: string): Promise<void>;
}

type _t1 = Expect<Equal<FunctionKeys<Account>, "save" | "deactivate">>;
type _t2 = Expect<Equal<DataOnly<Account>, { id: number; email: string; nickname?: string; lastLogin?: Date }>>;
type _t3 = Expect<Equal<OptionalKeys<Account>, "nickname" | "lastLogin">>;
type _t4 = Expect<Equal<RequiredKeys<Account>, "id" | "email" | "save" | "deactivate">>;
type _t5 = Expect<Equal<OptionalKeys<{ a: 1 }>, never>>;`,
          hints: [
            "`{ [K in keyof T]: T[K] extends Function ? K : never }[keyof T]` collects the keys that map to themselves. Add `-?` after the bracket so optional keys do not contribute `undefined`.",
            "`DataOnly<T> = Omit<T, FunctionKeys<T>>`.",
            "`OptionalKeys` relies on this fact: `{}` is assignable to `Pick<T, K>` only when `K` is optional. So the condition is `{} extends Pick<T, K> ? K : never`. `RequiredKeys` is everything else.",
          ],
          solution: `type FunctionKeys<T> = {
  [K in keyof T]-?: T[K] extends (...args: never[]) => unknown ? K : never;
}[keyof T];
type DataOnly<T> = Omit<T, FunctionKeys<T>>;
type OptionalKeys<T> = {
  [K in keyof T]-?: {} extends Pick<T, K> ? K : never;
}[keyof T];
type RequiredKeys<T> = Exclude<keyof T, OptionalKeys<T>>;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

interface Account {
  id: number;
  email: string;
  nickname?: string;
  lastLogin?: Date;
  save(): void;
  deactivate(reason: string): Promise<void>;
}

type _t1 = Expect<Equal<FunctionKeys<Account>, "save" | "deactivate">>;
type _t2 = Expect<Equal<DataOnly<Account>, { id: number; email: string; nickname?: string; lastLogin?: Date }>>;
type _t3 = Expect<Equal<OptionalKeys<Account>, "nickname" | "lastLogin">>;
type _t4 = Expect<Equal<RequiredKeys<Account>, "id" | "email" | "save" | "deactivate">>;
type _t5 = Expect<Equal<OptionalKeys<{ a: 1 }>, never>>;`,
          explain: "The \"map to key or never, then index by `keyof T`\" pattern is how you turn a per-key decision into a union of keys. `-?` matters: without it an optional property contributes `K | undefined` to the result. The `{} extends Pick<T, K>` trick works because an optional property can be omitted, so an empty object satisfies `Pick<T, K>` exactly when `K` is optional. These helpers are the base of most \"DTO from entity\" utilities.",
        },
      ],
      interview: [
        { q: "What is a distributive conditional type, and how do you opt out?", a: "A conditional type whose checked type is a naked type parameter (`T extends U ? X : Y`) is applied to each member of a union separately and the results are unioned. That is why `Exclude` works. To opt out, wrap both sides in tuples: `[T] extends [U] ? X : Y`, which checks the union as a whole." },
        { q: "Why does `type IsNever<T> = T extends never ? true : false` not work?", a: "`never` is the empty union, so the distributive conditional has no members to evaluate and the whole result is `never`, not `true`. Writing `[T] extends [never] ? true : false` stops the distribution and returns `true` for `never`." },
        { q: "What is the downside of a generic function with a conditional return type?", a: "Inside the body the type parameter is unresolved, so the compiler cannot verify the returned value against the conditional type and you need a cast. Overload signatures give callers the same precision, with a loose but small implementation signature that callers never see." },
      ],
    },
    {
      id: "infer-types",
      title: "Inferring with infer",
      summary: "Pull types out of other types: return types, parameters, promise values, tuple ends, array elements and generic arguments.",
      minutes: 35,
      theory: [
        { type: "p", text: "`infer` lets a conditional type **capture** part of the type it is matching, the way a capture group captures part of a string in a regex. You write a pattern in the `extends` clause, put `infer Name` where the interesting part sits, and use `Name` in the true branch. If the pattern does not match, you get the false branch." },
        { type: "code", label: "ReturnType and Parameters are two patterns", code: `type MyReturnType<F> = F extends (...args: any[]) => infer R ? R : never;
type MyParameters<F> = F extends (...args: infer A) => unknown ? A : never;

function greet(name: string, excited = false) { return \`hi \${name}\${excited ? "!" : ""}\`; }

type R = MyReturnType<typeof greet>;   // string
type P = MyParameters<typeof greet>;   // [name: string, excited?: boolean]` },
        { type: "p", text: "Read `F extends (...args: any[]) => infer R ? R : never` as: \"if `F` is a function, call whatever it returns `R` and give me `R`; otherwise `never`\"." },
        { type: "code", label: "matching shapes", code: `type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
type X = ElementOf<string[]>;                 // string

type First<T extends readonly unknown[]> = T extends readonly [infer F, ...unknown[]] ? F : never;
type Last<T extends readonly unknown[]>  = T extends readonly [...unknown[], infer L] ? L : never;
type Tail<T extends readonly unknown[]>  = T extends readonly [unknown, ...infer Rest] ? Rest : [];

type A = First<[1, 2, 3]>;   // 1
type B = Last<[1, 2, 3]>;    // 3
type C = Tail<[1, 2, 3]>;    // [2, 3]

// pull the argument out of a generic type
class Box<T> { constructor(public value: T) {} }
type Unbox<B> = B extends Box<infer U> ? U : B;
type S = Unbox<Box<string>>;                  // string` },
        { type: "p", text: "**Recursion.** A conditional type may refer to itself, so you can keep unwrapping or processing until a base case matches. `Awaited<T>` is exactly that: unwrap one `Promise`, recurse, and stop when the value is not promise-like." },
        { type: "code", label: "Awaited by hand", code: `type MyAwaited<T> = T extends PromiseLike<infer U> ? MyAwaited<U> : T;

type V = MyAwaited<Promise<Promise<number>>>;   // number

type Reverse<T extends unknown[]> = T extends [infer Head, ...infer Rest] ? [...Reverse<Rest>, Head] : [];
type W = Reverse<[1, 2, 3]>;                    // [3, 2, 1]` },
        { type: "p", text: "**Constraining what is inferred.** Since TypeScript 4.7 you can constrain an inferred variable: `infer N extends number`. If the captured type does not satisfy the constraint, the match fails and you get the false branch. Together with template literal types, this parses strings into numbers at compile time." },
        { type: "code", label: "infer ... extends", code: `type ParseInt<S extends string> = S extends \`\${infer N extends number}\` ? N : never;

type N1 = ParseInt<"42">;     // 42  (a number literal)
type N2 = ParseInt<"abc">;    // never` },
        { type: "p", text: "**Several candidates: union or intersection.** If the same `infer` variable appears in more than one place, TypeScript combines the candidates. In **covariant** positions (return types, properties) it makes a **union**; in **contravariant** positions (function parameters) it makes an **intersection**. That asymmetry is the whole trick behind `UnionToIntersection`." },
        { type: "code", label: "UnionToIntersection", code: `type UnionToIntersection<U> =
  (U extends unknown ? (arg: U) => void : never) extends (arg: infer I) => void ? I : never;

type M = UnionToIntersection<{ a: 1 } | { b: 2 }>;   // { a: 1 } & { b: 2 }` },
        { type: "warn", text: "`infer` is only legal in the `extends` clause of a conditional type and is only usable in its true branch. Also, when a function has **overloads**, `ReturnType` and `Parameters` look at the **last** overload signature only. Generic functions are inferred with their constraints (`unknown`), not their call-site types." },
      ],
      example: {
        title: "Parameters and Awaited at work",
        code: `type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type MyAwaited<T> = T extends PromiseLike<infer U> ? MyAwaited<U> : T;

async function loadUser(id: number) {
  return { id, name: \`user-\${id}\` };
}

type LoadUserArgs = Parameters<typeof loadUser>;
type LoadedUser = MyAwaited<ReturnType<typeof loadUser>>;

type _args = Expect<Equal<LoadUserArgs, [id: number]>>;
type _user = Expect<Equal<LoadedUser, { id: number; name: string }>>;
type _nested = Expect<Equal<MyAwaited<Promise<Promise<string[]>>>, string[]>>;

// call fn later with arguments checked against fn's own signature
function defer<F extends (...args: any[]) => unknown>(fn: F, ...args: Parameters<F>): () => ReturnType<F> {
  return () => fn(...args) as ReturnType<F>;
}

const later = defer(loadUser, 7);

// @ts-expect-error loadUser wants a number, not a string
defer(loadUser, "7");

const user: LoadedUser = await later();
console.log(user.name);`,
        output: `user-7`,
        notes: [
          "`defer` has no idea what function it will get, yet `defer(loadUser, 7)` is checked: `Parameters<F>` extracts the argument list from the actual `F`.",
          "`ReturnType<F>` is the `Promise` that `loadUser` returns, so `await later()` yields the `LoadedUser` object.",
        ],
      },
      challenges: [
        {
          id: "reimplement",
          title: "Re-implement the function utilities",
          task: "Write `MyReturnType`, `MyParameters`, `MyAwaited` and `ConstructorArgs` (the parameter tuple of a class constructor) with `infer`. The checks cover functions, async functions, nested promises and classes.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type MyReturnType<F> = never;
type MyParameters<F> = never;
type MyAwaited<T> = T;
type ConstructorArgs<C> = never;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

function add(a: number, b: number) { return a + b; }
async function fetchName(id: number) { return \`user-\${id}\`; }
class Pool { constructor(readonly size: number, readonly label?: string) {} }

type _t1 = Expect<Equal<MyReturnType<typeof add>, number>>;
type _t2 = Expect<Equal<MyReturnType<typeof fetchName>, Promise<string>>>;
type _t3 = Expect<Equal<MyParameters<typeof add>, [a: number, b: number]>>;
type _t4 = Expect<Equal<MyAwaited<ReturnType<typeof fetchName>>, string>>;
type _t5 = Expect<Equal<MyAwaited<Promise<Promise<number[]>>>, number[]>>;
type _t6 = Expect<Equal<MyAwaited<string>, string>>;
type _t7 = Expect<Equal<ConstructorArgs<typeof Pool>, [size: number, label?: string]>>;`,
          hints: [
            "A function pattern: `F extends (...args: any[]) => infer R ? R : never`. For parameters, infer the argument list instead: `(...args: infer A) => unknown`.",
            "`MyAwaited` calls itself: `T extends PromiseLike<infer U> ? MyAwaited<U> : T`.",
            "A constructor type is written `new (...args: any[]) => unknown`; infer its arguments with `new (...args: infer A) => unknown`.",
          ],
          solution: `type MyReturnType<F> = F extends (...args: any[]) => infer R ? R : never;
type MyParameters<F> = F extends (...args: infer A) => unknown ? A : never;
type MyAwaited<T> = T extends PromiseLike<infer U> ? MyAwaited<U> : T;
type ConstructorArgs<C> = C extends new (...args: infer A) => unknown ? A : never;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

function add(a: number, b: number) { return a + b; }
async function fetchName(id: number) { return \`user-\${id}\`; }
class Pool { constructor(readonly size: number, readonly label?: string) {} }

type _t1 = Expect<Equal<MyReturnType<typeof add>, number>>;
type _t2 = Expect<Equal<MyReturnType<typeof fetchName>, Promise<string>>>;
type _t3 = Expect<Equal<MyParameters<typeof add>, [a: number, b: number]>>;
type _t4 = Expect<Equal<MyAwaited<ReturnType<typeof fetchName>>, string>>;
type _t5 = Expect<Equal<MyAwaited<Promise<Promise<number[]>>>, number[]>>;
type _t6 = Expect<Equal<MyAwaited<string>, string>>;
type _t7 = Expect<Equal<ConstructorArgs<typeof Pool>, [size: number, label?: string]>>;`,
          explain: "Each utility is a pattern with one capture. `MyParameters` infers a whole **tuple** (labelled `[a: number, b: number]`) because the captured thing is a rest parameter. `MyAwaited` is the standard example of a recursive conditional type, with the non-promise case as the base. `ConstructorArgs` is the sibling of `Parameters` for classes; `InstanceType` is the same trick infering the return side of `new (...) => infer I`.",
        },
        {
          id: "tuple-ends",
          title: "Take tuples apart",
          task: "Write `First`, `Last`, `Tail`, `ElementOf` and a recursive `Reverse` for tuples. Use `infer` with rest patterns (`[infer Head, ...infer Rest]`). An empty tuple has no first or last element, so those give `never`.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type First<T extends unknown[]> = never;
type Last<T extends unknown[]> = never;
type Tail<T extends unknown[]> = never;
type ElementOf<T> = never;
type Reverse<T extends unknown[]> = T;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<First<[1, 2, 3]>, 1>>;
type _t2 = Expect<Equal<First<[]>, never>>;
type _t3 = Expect<Equal<Last<["a", "b", "c"]>, "c">>;
type _t4 = Expect<Equal<Last<[]>, never>>;
type _t5 = Expect<Equal<Tail<[1, 2, 3]>, [2, 3]>>;
type _t6 = Expect<Equal<Tail<[1]>, []>>;
type _t7 = Expect<Equal<ElementOf<string[]>, string>>;
type _t8 = Expect<Equal<ElementOf<(number | boolean)[]>, number | boolean>>;
type _t9 = Expect<Equal<Reverse<[1, 2, 3]>, [3, 2, 1]>>;
type _t10 = Expect<Equal<Reverse<[]>, []>>;`,
          hints: [
            "`First<T> = T extends [infer F, ...unknown[]] ? F : never`. `[]` does not match a pattern with a first element, so it falls through to `never`.",
            "`Last` is the mirror pattern: `[...unknown[], infer L]`. `Tail` captures the rest: `[unknown, ...infer Rest] ? Rest : []`.",
            "`Reverse<T> = T extends [infer Head, ...infer Rest] ? [...Reverse<Rest>, Head] : []`. Spread the recursive result, then append the head.",
          ],
          solution: `type First<T extends unknown[]> = T extends [infer F, ...unknown[]] ? F : never;
type Last<T extends unknown[]> = T extends [...unknown[], infer L] ? L : never;
type Tail<T extends unknown[]> = T extends [unknown, ...infer Rest] ? Rest : [];
type ElementOf<T> = T extends (infer E)[] ? E : never;
type Reverse<T extends unknown[]> = T extends [infer Head, ...infer Rest] ? [...Reverse<Rest>, Head] : [];

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<First<[1, 2, 3]>, 1>>;
type _t2 = Expect<Equal<First<[]>, never>>;
type _t3 = Expect<Equal<Last<["a", "b", "c"]>, "c">>;
type _t4 = Expect<Equal<Last<[]>, never>>;
type _t5 = Expect<Equal<Tail<[1, 2, 3]>, [2, 3]>>;
type _t6 = Expect<Equal<Tail<[1]>, []>>;
type _t7 = Expect<Equal<ElementOf<string[]>, string>>;
type _t8 = Expect<Equal<ElementOf<(number | boolean)[]>, number | boolean>>;
type _t9 = Expect<Equal<Reverse<[1, 2, 3]>, [3, 2, 1]>>;
type _t10 = Expect<Equal<Reverse<[]>, []>>;`,
          explain: "A tuple type is a list you can pattern-match like a Lisp cons cell: peel `Head` off the front with `[infer Head, ...infer Rest]`, or `Last` off the back with `[...infer Rest, infer Last]`. `Reverse` shows the standard recursion shape: handle the head, recurse on the rest, stop at `[]`. The compiler limits recursion depth (about 1000 levels with tail recursion, far fewer otherwise), so these are fine for small tuples, not for long ones.",
        },
        {
          id: "typed-invoke",
          title: "A typed RPC dispatcher",
          task: "`invoke(name, ...args)` calls one of the handlers by name. Make it generic so the **argument list** is checked against that handler's parameters and the result is the handler's **resolved** return type (an async handler's promise is unwrapped). The usage at the bottom must compile without casts, and a wrong call must be an error.",
          starterErrors: ["TS18046", "TS2578"],
          starter: `const handlers = {
  getUser: async (id: number) => ({ id, name: \`user-\${id}\` }),
  add: (a: number, b: number) => a + b,
  shout: (text: string, times = 2) => text.toUpperCase().repeat(times),
};

async function invoke(name: string, ...args: unknown[]): Promise<unknown> {
  const handler = (handlers as Record<string, (...handlerArgs: unknown[]) => unknown>)[name];
  return await handler(...args);
}

const user = await invoke("getUser", 7);
console.log(user.name);
console.log(await invoke("add", 2, 3));
console.log(await invoke("shout", "go"));
console.log(await invoke("shout", "ab", 3));

function neverCalled() {
  // @ts-expect-error add takes numbers
  invoke("add", "2", 3);
  // @ts-expect-error there is no handler called delete
  invoke("delete", 1);
}`,
          expected: `user-7
5
GOGO
ABABAB`,
          hints: [
            "Generic over the handler name: `<K extends keyof typeof handlers>(name: K, ...args: Parameters<(typeof handlers)[K]>)`.",
            "The return type is `Promise<Awaited<ReturnType<(typeof handlers)[K]>>>`. Name `type Handlers = typeof handlers` to keep it readable.",
            "Inside the body, `handlers[name]` is a union of all handlers and cannot be called with `args`. Store it in a loosely typed variable, `(...handlerArgs: any[]) => unknown`, call it, and cast the awaited result to the declared return type.",
          ],
          solution: `const handlers = {
  getUser: async (id: number) => ({ id, name: \`user-\${id}\` }),
  add: (a: number, b: number) => a + b,
  shout: (text: string, times = 2) => text.toUpperCase().repeat(times),
};

type Handlers = typeof handlers;

async function invoke<K extends keyof Handlers>(
  name: K,
  ...args: Parameters<Handlers[K]>
): Promise<Awaited<ReturnType<Handlers[K]>>> {
  const handler: (...handlerArgs: any[]) => unknown = handlers[name];
  return (await handler(...args)) as Awaited<ReturnType<Handlers[K]>>;
}

const user = await invoke("getUser", 7);
console.log(user.name);
console.log(await invoke("add", 2, 3));
console.log(await invoke("shout", "go"));
console.log(await invoke("shout", "ab", 3));

function neverCalled() {
  // @ts-expect-error add takes numbers
  invoke("add", "2", 3);
  // @ts-expect-error there is no handler called delete
  invoke("delete", 1);
}`,
          explain: "`K` is inferred from the first argument, and then `Parameters<Handlers[K]>` becomes the type of the rest parameters, so the compiler checks the remaining arguments against the chosen handler (including its optional `times`). The result type combines `ReturnType` and `Awaited` so sync and async handlers both resolve to their plain value. This is the shape of typed RPC and event-bus libraries (tRPC, typed emitters). The single cast in the body is the honest limit of what the compiler can prove about a lookup by a generic key.",
        },
        {
          id: "unwrap-and-intersect",
          title: "Unbox, parse and intersect",
          task: "Four `infer` exercises of rising difficulty: `Unbox` (the type inside a `Box`), `ArgOf` (the type of a callback's single argument), `ParseInt` (a numeric string literal to a number literal, with `infer ... extends`), and `UnionToIntersection`, which turns `A | B` into `A & B` using the contravariance trick from the theory.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `class Box<T> { constructor(public value: T) {} }

type Unbox<B> = never;
type ArgOf<F> = never;
type ParseInt<S extends string> = never;
type UnionToIntersection<U> = never;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<Unbox<Box<string>>, string>>;
type _t2 = Expect<Equal<Unbox<number>, number>>;
type _t3 = Expect<Equal<ArgOf<(event: { type: "click" }) => void>, { type: "click" }>>;
type _t4 = Expect<Equal<ArgOf<string>, never>>;
type _t5 = Expect<Equal<ParseInt<"42">, 42>>;
type _t6 = Expect<Equal<ParseInt<"abc">, never>>;
type _t7 = Expect<Equal<UnionToIntersection<{ a: 1 } | { b: 2 }>, { a: 1 } & { b: 2 }>>;
type _t8 = Expect<Equal<UnionToIntersection<{ id: number } | { name: string } | { tags: string[] }>, { id: number } & { name: string } & { tags: string[] }>>;`,
          hints: [
            "`Unbox<B> = B extends Box<infer U> ? U : B`: a non-box passes through. `ArgOf<F> = F extends (arg: infer A) => unknown ? A : never`. Anything that is not a function gives `never`.",
            "`ParseInt`: test `S` against a template literal type that is a single slot, `infer N extends number`, and return `N`. If the text can be read as a number literal, `N` is that literal type; otherwise `never`.",
            "`UnionToIntersection`: first make a union of functions `U extends unknown ? (arg: U) => void : never` (distribution), then infer a **single** argument type from that union with `extends (arg: infer I) => void ? I : never`. Contravariant candidates are intersected.",
          ],
          solution: `class Box<T> { constructor(public value: T) {} }

type Unbox<B> = B extends Box<infer U> ? U : B;
type ArgOf<F> = F extends (arg: infer A) => unknown ? A : never;
type ParseInt<S extends string> = S extends \`\${infer N extends number}\` ? N : never;
type UnionToIntersection<U> =
  (U extends unknown ? (arg: U) => void : never) extends (arg: infer I) => void ? I : never;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<Unbox<Box<string>>, string>>;
type _t2 = Expect<Equal<Unbox<number>, number>>;
type _t3 = Expect<Equal<ArgOf<(event: { type: "click" }) => void>, { type: "click" }>>;
type _t4 = Expect<Equal<ArgOf<string>, never>>;
type _t5 = Expect<Equal<ParseInt<"42">, 42>>;
type _t6 = Expect<Equal<ParseInt<"abc">, never>>;
type _t7 = Expect<Equal<UnionToIntersection<{ a: 1 } | { b: 2 }>, { a: 1 } & { b: 2 }>>;
type _t8 = Expect<Equal<UnionToIntersection<{ id: number } | { name: string } | { tags: string[] }>, { id: number } & { name: string } & { tags: string[] }>>;`,
          explain: "`UnionToIntersection` is the famous one: the first conditional distributes, turning each member `A` into a function `(arg: A) => void`. Matching that union of functions against `(arg: infer I) => void` forces one `I` that must work as the argument of **all** of them, i.e. an intersection, because function parameters are contravariant. Libraries use it to merge a union of plugin or event shapes into one type. `infer N extends number` makes the template literal try to read the text as a number and fail to match otherwise.",
        },
      ],
      interview: [
        { q: "How would you implement `ReturnType<T>` yourself?", a: "`type MyReturnType<F> = F extends (...args: any[]) => infer R ? R : never`. `infer R` captures whatever the function returns; if `F` is not a function the conditional falls to `never`. `Parameters` is the same with the argument list captured in place of the return type." },
        { q: "What happens when you use `ReturnType` on an overloaded function?", a: "Inference sees only the **last** overload signature, because that is the one used when matching a type against a single function type. If you need a specific overload you have to restate it as its own function type." },
        { q: "How does `UnionToIntersection` work?", a: "It first distributes over the union to build a union of functions `(arg: A) => void`, then infers one argument type from that union. Function parameters are contravariant, so the multiple inference candidates are combined as an intersection instead of a union, giving `A & B`." },
      ],
    },
    {
      id: "template-literal-types",
      title: "Template literal types",
      summary: "String types built from other string types: unions in templates, Capitalize and friends, Split / Join / CamelCase, event names and typed route params.",
      minutes: 35,
      theory: [
        { type: "p", text: "A **template literal type** has the same syntax as a JavaScript template string, but it builds a **string type**: the type written with backticks around `user-` and a `${number}` slot is the type of every string that starts with `user-` and ends in a number (see the code below). Put unions inside and you get every combination. Combined with `infer`, you can take strings apart at compile time." },
        { type: "code", label: "the basics", code: `type Greeting = \`hello \${string}\`;
const a: Greeting = "hello world";    // ok
// const b: Greeting = "bye world";   // error

type UserId = \`user-\${number}\`;
const id: UserId = "user-42";         // ok

// a pattern as an index signature
type DataAttrs = { [key: \`data-\${string}\`]: string };` },
        { type: "p", text: "**Unions multiply.** A union in a template distributes: the result is the cartesian product of all the unions inside. Two unions of 3 and 4 members make 12 strings." },
        { type: "code", label: "cartesian products", code: `type Method = "GET" | "POST";
type Resource = "users" | "orders";

type Endpoint = \`\${Method} /\${Resource}\`;
// "GET /users" | "GET /orders" | "POST /users" | "POST /orders"` },
        { type: "p", text: "**Intrinsic string types.** Four built-in types transform string literal types: `Uppercase<S>`, `Lowercase<S>`, `Capitalize<S>` (first letter up) and `Uncapitalize<S>`. They are implemented by the compiler itself, not in the library." },
        { type: "code", label: "event handler names", code: `type DomEvent = "click" | "focus" | "blur";
type HandlerName = \`on\${Capitalize<DomEvent>}\`;   // "onClick" | "onFocus" | "onBlur"

type Loud = Uppercase<"get-users">;              // "GET-USERS"` },
        { type: "p", text: "**Taking strings apart with infer.** In the pattern position of a conditional type, `infer` inside a template captures the part of the string it sits in. Each `infer` captures the **shortest** match up to the next literal text, except the last one, which takes the rest." },
        { type: "code", label: "Split, Join and CamelCase", code: `type Split<S extends string, D extends string> =
  S extends \`\${infer Head}\${D}\${infer Tail}\` ? [Head, ...Split<Tail, D>] : [S];

type Parts = Split<"a.b.c", ".">;          // ["a", "b", "c"]

type CamelCase<S extends string> =
  S extends \`\${infer Head}_\${infer Tail}\`
    ? \`\${Lowercase<Head>}\${Capitalize<CamelCase<Tail>>}\`
    : Lowercase<S>;

type C = CamelCase<"user_first_name">;      // "userFirstName"` },
        { type: "p", text: "**Remapping object keys.** Key remapping with `as` (previous lesson) accepts template literals, so you can rename every key of an object type. This is how typed event emitters, getter/setter generators and snake-to-camel DTOs are built." },
        { type: "code", label: "rename every key", code: `type CamelKeys<T> = { [K in keyof T as CamelCase<K & string>]: T[K] };

type Row = { user_id: number; first_name: string };
type Dto = CamelKeys<Row>;                  // { userId: number; firstName: string }` },
        { type: "code", label: "'/users/:id' to { id: string }", code: `type ParamNames<P extends string> =
  P extends \`\${string}:\${infer Name}/\${infer Rest}\` ? Name | ParamNames<\`/\${Rest}\`>
  : P extends \`\${string}:\${infer Name}\` ? Name
  : never;

type Params = ParamNames<"/users/:userId/posts/:postId">;   // "userId" | "postId"` },
        { type: "warn", text: "Template unions multiply quickly, and the compiler refuses unions of more than about 100,000 members (\"Expression produces a union type that is too complex\"). Also, the `${number}` slot accepts any string that parses as a number, including `\"1e3\"` and `\" 1 \"`; it is not \"digits only\". And all of this is checked at compile time only: a string coming from the network is just a `string` until you validate it." },
      ],
      example: {
        title: "String types that check themselves",
        code: `type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type Method = "GET" | "POST";
type Resource = "users" | "orders";
type Endpoint = \`\${Method} /\${Resource}\`;

type _endpoints = Expect<Equal<Endpoint, "GET /users" | "GET /orders" | "POST /users" | "POST /orders">>;

function request(endpoint: Endpoint): string {
  return \`-> \${endpoint}\`;
}

console.log(request("GET /users"));
console.log(request("POST /orders"));

// @ts-expect-error DELETE is not a Method
const rejected: Endpoint = "DELETE /users";

type DomEvent = "click" | "focus" | "blur";
type HandlerName = \`on\${Capitalize<DomEvent>}\`;

const handlers: Record<HandlerName, () => string> = {
  onClick: () => "clicked",
  onFocus: () => "focused",
  onBlur: () => "blurred",
};

for (const name of Object.keys(handlers) as HandlerName[]) {
  console.log(name, handlers[name]());
}

type Id<Prefix extends string> = \`\${Prefix}_\${number}\`;
const userId: Id<"usr"> = "usr_42";
// @ts-expect-error the suffix must be a number
const badId: Id<"usr"> = "usr_abc";
console.log(userId);`,
        output: `-> GET /users
-> POST /orders
onClick clicked
onFocus focused
onBlur blurred
usr_42`,
        notes: [
          "`Endpoint` has four members even though only two short unions were written, and `Record<HandlerName, ...>` forces a handler for every event, including one you add to `DomEvent` later.",
          "`Id<\"usr\">` accepts any `usr_` followed by a numeric string, so it checks the **format** of an identifier at compile time without a runtime cost.",
        ],
      },
      challenges: [
        {
          id: "build-strings",
          title: "Build string types",
          task: "Define the five types from the comments. They use templates, unions and the intrinsic `Capitalize` / `Lowercase`. The checks include strings that must be rejected.",
          check: "types",
          starterErrors: ["TS2344", "TS2578"],
          starter: `type HandlerName<E extends string> = string;   // "click" -> "onClick"
type Getter<K extends string> = string;        // "name" -> "getName"
type Endpoint = string;                        // "GET /users" | "GET /orders" | "POST /users" | "POST /orders"
type CssVar<Name extends string> = string;     // "Brand-Color" -> "--brand-color"
type Id<Prefix extends string> = string;       // "usr" -> usr_<number>, such as "usr_42"

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<HandlerName<"click" | "focus">, "onClick" | "onFocus">>;
type _t2 = Expect<Equal<Getter<"name">, "getName">>;
type _t3 = Expect<Equal<Endpoint, "GET /users" | "GET /orders" | "POST /users" | "POST /orders">>;
type _t4 = Expect<Equal<CssVar<"Brand-Color">, "--brand-color">>;

const ok: Id<"usr"> = "usr_42";
// @ts-expect-error the suffix must be a number
const notNumeric: Id<"usr"> = "usr_abc";
// @ts-expect-error wrong prefix
const wrongPrefix: Id<"usr"> = "ord_1";`,
          hints: [
            "Write a template literal type with the type parameter in a `${ }` slot, and wrap it in an intrinsic where needed: the text `on` followed by `Capitalize<E>`. A union `E` distributes automatically.",
            "`Endpoint` is a template with two slots: a union of methods, a space, a slash, then a union of resources. Declare the two unions first if you prefer.",
            "`CssVar` is the text `--` followed by `Lowercase<Name>`. `Id` is `Prefix`, an underscore, then a `${number}` slot.",
          ],
          solution: `type HandlerName<E extends string> = \`on\${Capitalize<E>}\`;
type Getter<K extends string> = \`get\${Capitalize<K>}\`;
type Endpoint = \`\${"GET" | "POST"} /\${"users" | "orders"}\`;
type CssVar<Name extends string> = \`--\${Lowercase<Name>}\`;
type Id<Prefix extends string> = \`\${Prefix}_\${number}\`;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<HandlerName<"click" | "focus">, "onClick" | "onFocus">>;
type _t2 = Expect<Equal<Getter<"name">, "getName">>;
type _t3 = Expect<Equal<Endpoint, "GET /users" | "GET /orders" | "POST /users" | "POST /orders">>;
type _t4 = Expect<Equal<CssVar<"Brand-Color">, "--brand-color">>;

const ok: Id<"usr"> = "usr_42";
// @ts-expect-error the suffix must be a number
const notNumeric: Id<"usr"> = "usr_abc";
// @ts-expect-error wrong prefix
const wrongPrefix: Id<"usr"> = "ord_1";`,
          explain: "A union placed inside a template distributes, which is why one `HandlerName<\"click\" | \"focus\">` produces both names and why `Endpoint` is a 2 x 2 product. `Id<\"usr\">` is not a finite union but a **pattern**: the compiler accepts any string matching the shape, so it is useful for validating formats such as ids and CSS variable names.",
        },
        {
          id: "split-join-camel",
          title: "Split, Join and CamelCase",
          task: "Implement `Split<S, D>` (string to tuple of parts), `Join<T, D>` (tuple of strings to string), `CamelCase<S>` (`snake_case` to `camelCase`) and `CamelKeys<T>` (rename every key of an object type with `CamelCase`). These are recursive conditional types with `infer` in templates.",
          check: "types",
          starterErrors: ["TS2344"],
          starter: `type Split<S extends string, D extends string> = string[];
type Join<T extends string[], D extends string> = string;
type CamelCase<S extends string> = string;
type CamelKeys<T> = T;

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<Split<"a.b.c", ".">, ["a", "b", "c"]>>;
type _t2 = Expect<Equal<Split<"abc", ".">, ["abc"]>>;
type _t3 = Expect<Equal<Split<"", ",">, [""]>>;
type _t4 = Expect<Equal<Join<["a", "b", "c"], "-">, "a-b-c">>;
type _t5 = Expect<Equal<Join<["solo"], "-">, "solo">>;
type _t6 = Expect<Equal<Join<[], "-">, "">>;
type _t7 = Expect<Equal<Join<Split<"2025-01-31", "-">, "/">, "2025/01/31">>;
type _t8 = Expect<Equal<CamelCase<"user_first_name">, "userFirstName">>;
type _t9 = Expect<Equal<CamelCase<"id">, "id">>;
type _t10 = Expect<Equal<CamelKeys<{ user_id: number; first_name: string }>, { userId: number; firstName: string }>>;`,
          hints: [
            "`Split`: test `S` against a template made of three slots, `infer Head`, then `D`, then `infer Tail`. If it matches, return `[Head, ...Split<Tail, D>]`; otherwise the whole string is the last part: `[S]`.",
            "`Join`: three cases. Empty tuple gives `\"\"`, one element gives that element, otherwise a template of `Head`, `D` and the recursive `Join<Rest, D>` after matching `[infer Head extends string, ...infer Rest extends string[]]`.",
            "`CamelCase`: split at the first `_` into `Head` and `Tail`, and build a template from `Lowercase<Head>` followed by `Capitalize<CamelCase<Tail>>`; if there is no `_`, the result is `Lowercase<S>`. `CamelKeys` is a mapped type with `as CamelCase<K & string>`.",
          ],
          solution: `type Split<S extends string, D extends string> =
  S extends \`\${infer Head}\${D}\${infer Tail}\` ? [Head, ...Split<Tail, D>] : [S];

type Join<T extends string[], D extends string> =
  T extends [] ? ""
  : T extends [infer Only extends string] ? Only
  : T extends [infer Head extends string, ...infer Rest extends string[]] ? \`\${Head}\${D}\${Join<Rest, D>}\`
  : string;

type CamelCase<S extends string> =
  S extends \`\${infer Head}_\${infer Tail}\`
    ? \`\${Lowercase<Head>}\${Capitalize<CamelCase<Tail>>}\`
    : Lowercase<S>;

type CamelKeys<T> = { [K in keyof T as CamelCase<K & string>]: T[K] };

// ---- checks: do not edit ----
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

type _t1 = Expect<Equal<Split<"a.b.c", ".">, ["a", "b", "c"]>>;
type _t2 = Expect<Equal<Split<"abc", ".">, ["abc"]>>;
type _t3 = Expect<Equal<Split<"", ",">, [""]>>;
type _t4 = Expect<Equal<Join<["a", "b", "c"], "-">, "a-b-c">>;
type _t5 = Expect<Equal<Join<["solo"], "-">, "solo">>;
type _t6 = Expect<Equal<Join<[], "-">, "">>;
type _t7 = Expect<Equal<Join<Split<"2025-01-31", "-">, "/">, "2025/01/31">>;
type _t8 = Expect<Equal<CamelCase<"user_first_name">, "userFirstName">>;
type _t9 = Expect<Equal<CamelCase<"id">, "id">>;
type _t10 = Expect<Equal<CamelKeys<{ user_id: number; first_name: string }>, { userId: number; firstName: string }>>;`,
          explain: "Strings behave like linked lists here: `infer Head` takes everything up to the first delimiter and `infer Tail` the rest, so recursion walks the string one segment at a time and the base case is \"no delimiter left\". `CamelCase` capitalises each recursive result so only the **first** word stays lower-case, and `CamelKeys` is the realistic use: typing the result of a database-row-to-DTO mapper. Real mappers still need a runtime implementation; the types only describe it.",
        },
        {
          id: "route-params",
          title: "Typed route parameters",
          task: "`matchRoute(pattern, url)` returns the captured parameters, or `null`. Give it a precise result type: `RouteParams<\"/users/:userId/posts/:postId\">` must be `{ userId: string; postId: string }`. Define `ParamNames` and `RouteParams`, and use them in the signature. A route with no parameters gives `{}`, and a misspelled parameter at the call site must be a compile error.",
          starterErrors: ["TS2578"],
          starter: `type RouteParams<Path extends string> = Record<string, string>;   // TODO: only the names in Path

function matchRoute<Path extends string>(pattern: Path, url: string): Record<string, string> | null {
  const patternParts = pattern.split("/");
  const urlParts = url.split("/");
  if (patternParts.length !== urlParts.length) return null;

  const params: Record<string, string> = {};
  for (const [index, part] of patternParts.entries()) {
    const actual = urlParts[index];
    if (part.startsWith(":")) {
      params[part.slice(1)] = actual;
    } else if (part !== actual) {
      return null;
    }
  }
  return params;
}

const match = matchRoute("/users/:userId/posts/:postId", "/users/42/posts/7");
if (match) {
  console.log(match.userId, match.postId);
}

console.log(matchRoute("/users/:id", "/orders/9"));

const profile = matchRoute("/users/:id", "/users/abc");
console.log(profile?.id.toUpperCase());

// @ts-expect-error the pattern has :id, not :name
console.log(profile?.name);`,
          expected: `42 7
null
ABC
undefined`,
          hints: [
            "`ParamNames<P>`: if `P` matches a template of any text, `:`, `infer Name`, `/` and `infer Rest`, the result is `Name | ParamNames<...>` applied to `/` plus `Rest`; else if it matches the same template ending after `infer Name`, it is `Name`; else `never`.",
            "`RouteParams<P> = { [K in ParamNames<P>]: string }`. With no names, the mapped type over `never` is `{}`.",
            "In `matchRoute`, return `RouteParams<Path> | null`, and cast the loop-built `params` object once: `params as RouteParams<Path>`.",
          ],
          solution: `type ParamNames<Path extends string> =
  Path extends \`\${string}:\${infer Name}/\${infer Rest}\` ? Name | ParamNames<\`/\${Rest}\`>
  : Path extends \`\${string}:\${infer Name}\` ? Name
  : never;

type RouteParams<Path extends string> = { [K in ParamNames<Path>]: string };

function matchRoute<Path extends string>(pattern: Path, url: string): RouteParams<Path> | null {
  const patternParts = pattern.split("/");
  const urlParts = url.split("/");
  if (patternParts.length !== urlParts.length) return null;

  const params: Record<string, string> = {};
  for (const [index, part] of patternParts.entries()) {
    const actual = urlParts[index];
    if (part.startsWith(":")) {
      params[part.slice(1)] = actual;
    } else if (part !== actual) {
      return null;
    }
  }
  return params as RouteParams<Path>;
}

const match = matchRoute("/users/:userId/posts/:postId", "/users/42/posts/7");
if (match) {
  console.log(match.userId, match.postId);
}

console.log(matchRoute("/users/:id", "/orders/9"));

const profile = matchRoute("/users/:id", "/users/abc");
console.log(profile?.id.toUpperCase());

// @ts-expect-error the pattern has :id, not :name
console.log(profile?.name);`,
          explain: "`Path` is inferred as the **literal** string you pass (not `string`), which is what lets the conditional type read it. `ParamNames` consumes one `:name` at a time and re-prepends the `/` to the rest so the same pattern applies to the next segment. This is how Express-style routers (and libraries like Hono and TanStack Router) type `req.params`. The cast is unavoidable because the compiler cannot connect a runtime loop to a computed key set.",
        },
        {
          id: "typed-dispatcher",
          title: "A typed event dispatcher",
          task: "Given an event map such as `{ login: { user: string }; resize: { width: number } }`, build `Handlers<Events>`: an object type with an `on<Event>` handler per event (`onLogin`, `onResize`), each receiving that event's payload. Then implement `createDispatcher(handlers)` whose `emit(name, payload)` checks the payload against the event and calls the matching handler if there is one.",
          check: "test",
          starterErrors: ["TS2339", "TS2578"],
          starter: `export type Handlers<Events> = Record<string, (payload: never) => void>;   // TODO: onLogin, onResize, ...

export function createDispatcher<Events>(handlers: Partial<Handlers<Events>>) {
  return {
    emit(name: string, payload: unknown): void {
      // TODO: call the handler for this event, if any
    },
  };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { createDispatcher } from "./main.ts";

interface AppEvents {
  login: { user: string };
  logout: undefined;
  resize: { width: number; height: number };
}

test("calls the matching handler with the payload", () => {
  const seen: string[] = [];
  const dispatcher = createDispatcher<AppEvents>({
    onLogin: (payload) => seen.push(payload.user),
    onResize: (payload) => seen.push(\`\${payload.width}x\${payload.height}\`),
  });
  dispatcher.emit("login", { user: "asha" });
  dispatcher.emit("resize", { width: 800, height: 600 });
  dispatcher.emit("logout", undefined);   // no onLogout handler: ignored
  assert.deepEqual(seen, ["asha", "800x600"]);
});

test("payloads and handler names are checked at compile time", () => {
  const dispatcher = createDispatcher<AppEvents>({});
  // @ts-expect-error user must be a string
  dispatcher.emit("login", { user: 1 });
  // @ts-expect-error there is no such event
  dispatcher.emit("nope", undefined);
  // @ts-expect-error onLogon is not a handler name
  createDispatcher<AppEvents>({ onLogon: () => {} });
});`,
          hints: [
            "A mapped type over `keyof Events & string` with an `as` clause: the new key is a template of the text `on` and `Capitalize<K>`, and the value is `(payload: Events[K]) => void`.",
            "`emit<K extends keyof Events & string>(name: K, payload: Events[K])`. Build the handler name with `\"on\" + name.charAt(0).toUpperCase() + name.slice(1)`.",
            "Look it up through a loosely typed view of the handlers: `(handlers as Record<string, ((payload: Events[K]) => void) | undefined>)[handlerName]`, then call it with optional chaining.",
          ],
          solution: `export type Handlers<Events> = {
  [K in keyof Events & string as \`on\${Capitalize<K>}\`]: (payload: Events[K]) => void;
};

export function createDispatcher<Events>(handlers: Partial<Handlers<Events>>) {
  const byName = handlers as Record<string, ((payload: never) => void) | undefined>;
  return {
    emit<K extends keyof Events & string>(name: K, payload: Events[K]): void {
      const handlerName = \`on\${name.charAt(0).toUpperCase()}\${name.slice(1)}\`;
      const handler = byName[handlerName] as ((payload: Events[K]) => void) | undefined;
      handler?.(payload);
    },
  };
}`,
          explain: "The type and the runtime use the same naming rule, once as a template literal type and once as string concatenation, and the compiler cannot prove the two agree. That is the usual trade-off with template literal types: they describe a naming convention precisely, but the implementation must follow it manually and a test should cover it (which is what the first test does). Wrong payloads, unknown events and misspelled handler names are all caught at the call site.",
        },
      ],
      interview: [
        { q: "What type does a template literal type with the union \"a\" | \"b\", a dash and the union 1 | 2 produce?", a: "A union of all four combinations: `\"a-1\" | \"a-2\" | \"b-1\" | \"b-2\"`. Unions inside a template literal type distribute, producing the cartesian product, which is why very large unions can hit the compiler's limit of about 100,000 members." },
        { q: "How would you type `req.params` for a route string like `/users/:id/posts/:postId`?", a: "Infer the parameter names from the literal route with a recursive conditional template type (matching the route against a template with `:`, `infer Name`, `/` and `infer Rest` slots), union them, and map them to `string`: `{ [K in ParamNames<P>]: string }`. The route argument must be inferred as a string literal, which generic functions with `P extends string` do naturally." },
        { q: "How do you rename every key of an object type, for example from snake_case to camelCase?", a: "A mapped type with key remapping: `{ [K in keyof T as CamelCase<K & string>]: T[K] }`, where `CamelCase` is a recursive template literal conditional type that splits at `_` and capitalises the parts. The `K & string` narrows `keyof T` to its string keys." },
      ],
    },
  ],
};

export default level;
