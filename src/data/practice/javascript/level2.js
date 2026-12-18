// JavaScript · Level 2 — Core. Schema: see src/data/practice/index.js.
// Code runs with plain Node as ES modules (main.js, and main.test.js for check "test").
const level = {
  id: "js-core",
  title: "Core",
  summary: "Objects, this, closures, prototypes and classes, Map and Set, iterators and generators: the mechanics behind every JavaScript interview.",
  lessons: [
    {
      id: "objects-destructuring",
      title: "Objects & destructuring",
      summary: "Property access, spread and rest, destructuring patterns, copying (shallow versus deep), getters and setters, freezing and descriptors.",
      minutes: 35,
      theory: [
        {
          type: "p",
          text: "An object is a collection of **key/value pairs**. Keys are strings or symbols (numbers are converted to strings); values can be anything, including functions (methods). Objects are compared and assigned **by reference**, so two variables can point at the same object.",
        },
        {
          type: "code",
          label: "Literals, shorthand and computed keys",
          code: `const name = "Asha", field = "email";
const user = {
  name,                       // shorthand for name: name
  [field]: "a@x.dev",         // computed key -> "email"
  greet() { return "hi " + this.name; },   // method shorthand
  get initial() { return this.name[0]; },  // getter: user.initial
};
user.name;  user["name"];     // dot access and bracket access (needed for dynamic keys)
"name" in user;               // true (includes inherited)
Object.hasOwn(user, "name");  // true (own only, replaces hasOwnProperty)
delete user.email;            // remove a property`,
        },
        { type: "h", text: "Keys, values, entries and fromEntries" },
        {
          type: "code",
          label: "Converting between objects and arrays",
          code: `Object.keys(user)       // own enumerable string keys
Object.values(user)
Object.entries(user)    // [["name", "Asha"], ...]
Object.fromEntries([["a", 1], ["b", 2]])   // { a: 1, b: 2 }

// transform every value: entries -> map -> fromEntries
Object.fromEntries(Object.entries(prices).map(([k, v]) => [k, v * 2]))`,
        },
        {
          type: "warn",
          text: "**Key order is not insertion order for everything.** Integer-like keys (`\"1\"`, `\"42\"`) come first in ascending numeric order, then string keys in insertion order, then symbols. So `{ b: 1, 2: 1, a: 1, 1: 1 }` lists its keys as `1, 2, b, a`. If order matters and keys are arbitrary, use a `Map`.",
        },
        { type: "h", text: "Spread, rest and destructuring" },
        {
          type: "code",
          label: "Patterns you will write daily",
          code: `const copy = { ...user, name: "Ravi" };      // shallow copy, later keys win
const { name, ...others } = user;              // rest: everything except name
const { a: { b = 5 } = {} } = obj;             // nested + default (default also guards a missing a)
const { id: userId, role = "guest" } = payload;// rename id -> userId, default role

function connect({ host = "localhost", port = 5432 } = {}) {}  // options object with defaults
const [first, second = 0, ...tail] = list;     // array destructuring
[x, y] = [y, x];                               // swap`,
        },
        {
          type: "tip",
          text: "A default only applies when the value is `undefined` (not `null`). To destructure into existing variables wrap the statement in parentheses: `({ a, b } = obj);`, otherwise the braces parse as a block.",
        },
        { type: "h", text: "Shallow versus deep copies" },
        {
          type: "p",
          text: "Spread, `Object.assign` and `slice` make **shallow** copies: nested objects are still shared. `structuredClone(value)` (built into Node 17+ and browsers) makes a real **deep copy** and handles dates, maps, sets, typed arrays and circular references. It cannot clone functions or class instances' methods (it throws or drops them). `JSON.parse(JSON.stringify(x))` loses dates, `undefined`, `Map` and throws on cycles.",
        },
        { type: "h", text: "Getters, setters, freezing and descriptors" },
        {
          type: "list",
          items: [
            "**Getters and setters** (`get x() {}`, `set x(v) {}`) look like properties but run code: computed values, validation.",
            "**`Object.freeze(obj)`** blocks adding, removing and changing properties, but only **one level deep**. `Object.seal` blocks add/remove only; `Object.preventExtensions` blocks adding only. Writes to a frozen object throw in strict mode and are silently ignored otherwise.",
            "Every property has a **descriptor**: `value`, `writable`, `enumerable`, `configurable` (or `get`/`set`). `Object.defineProperty(obj, \"id\", { value: 1, enumerable: false })` makes a hidden, read-only property. Properties created by assignment default to all-true; those created by `defineProperty` default to all-false.",
          ],
        },
        {
          type: "code",
          label: "Descriptors",
          code: `const o = {};
Object.defineProperty(o, "id", { value: 7 });          // not writable, not enumerable
Object.getOwnPropertyDescriptor(o, "id");
// { value: 7, writable: false, enumerable: false, configurable: false }
Object.keys(o);          // []  (non-enumerable)
o.id = 9;                // throws in strict mode, ignored in sloppy mode`,
        },
      ],
      example: {
        title: "Destructuring, entries, key order, copies and descriptors",
        code: `const response = { id: 7, user: { name: "Asha", address: { city: "Pune" } }, tags: ["a", "b"] };
const { id: userId, user: { name, address: { city, zip = "n/a" } }, tags: [firstTag, ...otherTags] } = response;
console.log(userId, name, city, zip, firstTag, otherTags);

const ordered = { b: 1, 2: "two", a: 1, 1: "one" };
console.log(Object.keys(ordered).join(","));

const prices = { tea: 10, coffee: 25 };
const withTax = Object.fromEntries(Object.entries(prices).map(([item, price]) => [item, price * 1.5]));
console.log(withTax);

const original = { name: "x", nested: { count: 1 } };
const shallow = { ...original };
const deep = structuredClone(original);
original.nested.count = 99;
console.log(shallow.nested.count, deep.nested.count);

const account = {
  _balance: 100,
  get balance() { return this._balance; },
  set balance(value) {
    if (value < 0) throw new RangeError("negative balance");
    this._balance = value;
  },
};
account.balance = 150;
try { account.balance = -1; } catch (error) { console.log(error.name + ": " + error.message); }
console.log(account.balance);

const frozen = Object.freeze({ list: [1], label: "a" });
try { frozen.label = "b"; } catch (error) { console.log(error.name); }
frozen.list.push(2);
console.log(JSON.stringify(frozen));

const hidden = {};
Object.defineProperty(hidden, "secret", { value: 42 });
console.log(Object.keys(hidden), hidden.secret, JSON.stringify(Object.getOwnPropertyDescriptor(hidden, "secret")));`,
        output: `7 Asha Pune n/a a [ 'b' ]
1,2,b,a
{ tea: 15, coffee: 37.5 }
99 1
RangeError: negative balance
150
TypeError
{"list":[1,2],"label":"a"}
[] 42 {"value":42,"writable":false,"enumerable":false,"configurable":false}`,
        notes: [
          "The destructuring pattern mirrors the shape of the data: read it as \"take `user`, and from it take `address`...\". `zip` is missing, so its default is used.",
          "Integer keys sort first (`1,2`) and then the string keys in insertion order (`b,a`).",
          "`shallow.nested` is the same object as `original.nested`, so it saw the change; the `structuredClone` copy did not.",
        ],
      },
      challenges: [
        {
          id: "destructure-response",
          title: "Destructure an API response",
          task: "Replace the repeated property reads with **one destructuring statement** that extracts `title`, the author's `name` as `author`, the `city` with a default of `\"unknown\"`, the first tag as `mainTag` and the remaining tags as `moreTags`. Print them in the order shown.",
          starter: `const post = {
  title: "Closures explained",
  author: { name: "Asha", address: {} },
  tags: ["js", "closures", "interview"],
};

const title = post.title;
const author = post.author;
const city = "unknown"; // TODO: post.author.address.city with default
const mainTag = post.tags[0];
const moreTags = post.tags.slice(1);

console.log(title, "|", author, "|", city);
console.log(mainTag, moreTags);`,
          expected: `Closures explained | Asha | unknown
js [ 'closures', 'interview' ]`,
          hints: [
            "Nested patterns follow the data: `const { author: { name: author, address: { city = \"unknown\" } } } = post;`",
            "For the array property use `tags: [mainTag, ...moreTags]` in the same pattern.",
          ],
          solution: `const post = {
  title: "Closures explained",
  author: { name: "Asha", address: {} },
  tags: ["js", "closures", "interview"],
};

const {
  title,
  author: { name: author, address: { city = "unknown" } },
  tags: [mainTag, ...moreTags],
} = post;

console.log(title, "|", author, "|", city);
console.log(mainTag, moreTags);`,
          explain: "In a pattern, `key: target` renames, `= value` sets a default and `...rest` collects the remainder. If `author.address` could be missing, add a default there too (`address: { city = \"unknown\" } = {}`) or use optional chaining instead.",
        },
        {
          id: "entries-and-order",
          title: "Transform an object with entries",
          task: "Build `discounted`: the same keys as `prices` with every value reduced by 10% and rounded to whole numbers. Then build `byPrice`, which maps each price (as the key) to its product name, and print its keys to see the integer-first ordering. Use `Object.entries` and `Object.fromEntries`.",
          starter: `const prices = { tea: 40, coffee: 120, juice: 80 };

const discounted = prices; // TODO: -10%, rounded
const byPrice = {};        // TODO: { 40: "tea", ... }

console.log(JSON.stringify(discounted));
console.log(JSON.stringify(byPrice));
console.log(Object.keys(byPrice).join(","));`,
          expected: `{"tea":36,"coffee":108,"juice":72}
{"40":"tea","80":"juice","120":"coffee"}
40,80,120`,
          hints: [
            "`Object.fromEntries(Object.entries(prices).map(([item, price]) => [item, Math.round(price * 0.9)]))`",
            "For `byPrice` swap each pair: `map(([item, price]) => [price, item])`.",
          ],
          solution: `const prices = { tea: 40, coffee: 120, juice: 80 };

const discounted = Object.fromEntries(
  Object.entries(prices).map(([item, price]) => [item, Math.round(price * 0.9)])
);
const byPrice = Object.fromEntries(
  Object.entries(prices).map(([item, price]) => [price, item])
);

console.log(JSON.stringify(discounted));
console.log(JSON.stringify(byPrice));
console.log(Object.keys(byPrice).join(","));`,
          explain: "`entries → map → fromEntries` is the object equivalent of `map` on arrays. The second result lists the keys as `40,80,120` even though `coffee` (120) was inserted before `juice` (80): integer-like keys are always ordered numerically first. That behaviour is the reason to reach for `Map` when order must follow insertion.",
        },
        {
          id: "pick-omit-mapvalues",
          title: "pick, omit and mapValues",
          task: "Export `pick(object, keys)` (a new object with only the listed keys that exist on the object), `omit(object, keys)` (everything except those keys) and `mapValues(object, fn)` (same keys, values transformed by `fn(value, key)`). None may mutate the input. Make the tests pass.",
          check: "test",
          starter: `export function pick(object, keys) {
  return object; // TODO
}

export function omit(object, keys) {
  return object; // TODO
}

export function mapValues(object, fn) {
  return object; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { pick, omit, mapValues } from "./main.js";

const user = { id: 1, name: "Asha", password: "secret", role: "admin" };

test("pick keeps only the listed keys that exist", () => {
  assert.deepEqual(pick(user, ["id", "name", "missing"]), { id: 1, name: "Asha" });
  assert.deepEqual(pick(user, []), {});
});

test("omit removes the listed keys", () => {
  assert.deepEqual(omit(user, ["password"]), { id: 1, name: "Asha", role: "admin" });
  assert.deepEqual(omit(user, []), user);
});

test("mapValues transforms values and passes the key", () => {
  assert.deepEqual(mapValues({ a: 1, b: 2 }, (v) => v * 10), { a: 10, b: 20 });
  assert.deepEqual(mapValues({ a: 1, b: 2 }, (v, k) => k + v), { a: "a1", b: "b2" });
});

test("inputs are not mutated and results are new objects", () => {
  const frozen = Object.freeze({ a: 1, b: 2 });
  const picked = pick(frozen, ["a"]);
  assert.notEqual(picked, frozen);
  assert.deepEqual(omit(frozen, ["a"]), { b: 2 });
  assert.deepEqual(mapValues(frozen, (v) => v + 1), { a: 2, b: 3 });
});

test("own keys only: inherited properties are ignored by pick", () => {
  const child = Object.create({ inherited: 1 });
  child.own = 2;
  assert.deepEqual(pick(child, ["inherited", "own"]), { own: 2 });
});`,
          hints: [
            "`pick`: `Object.fromEntries(keys.filter((key) => Object.hasOwn(object, key)).map((key) => [key, object[key]]))`.",
            "`omit`: filter the entries instead: `Object.entries(object).filter(([key]) => !keys.includes(key))`.",
            "`mapValues`: entries, map to `[key, fn(value, key)]`, fromEntries.",
          ],
          solution: `export function pick(object, keys) {
  return Object.fromEntries(
    keys.filter((key) => Object.hasOwn(object, key)).map((key) => [key, object[key]])
  );
}

export function omit(object, keys) {
  const excluded = new Set(keys);
  return Object.fromEntries(Object.entries(object).filter(([key]) => !excluded.has(key)));
}

export function mapValues(object, fn) {
  return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, fn(value, key)]));
}`,
          explain: "These three are lodash staples and all reduce to `entries` and `fromEntries`. `omit` turns the key list into a `Set` so each lookup is O(1). `Object.hasOwn` keeps inherited properties from leaking into `pick` (and avoids the `__proto__` trap).",
        },
        {
          id: "deep-merge",
          title: "Implement deepMerge",
          task: "Export `deepMerge(target, source)` that returns a **new** object where plain-object values are merged recursively and every other value (arrays, primitives, `null`, dates) from `source` replaces the one in `target`. Neither input may be mutated, and the result must not share nested objects with either input. Make the tests pass.",
          check: "test",
          starter: `export function deepMerge(target, source) {
  return { ...target, ...source }; // TODO: this is shallow
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { deepMerge } from "./main.js";

test("merges nested objects recursively", () => {
  const defaults = { server: { host: "localhost", port: 80 }, debug: false };
  const custom = { server: { port: 8080 } };
  assert.deepEqual(deepMerge(defaults, custom), { server: { host: "localhost", port: 8080 }, debug: false });
});

test("arrays and primitives from source replace target values", () => {
  assert.deepEqual(deepMerge({ list: [1, 2], n: 1 }, { list: [3], n: null }), { list: [3], n: null });
});

test("adds keys that only exist in source", () => {
  assert.deepEqual(deepMerge({ a: 1 }, { b: { c: 2 } }), { a: 1, b: { c: 2 } });
});

test("does not mutate or share nested objects", () => {
  const target = { a: { x: 1 } };
  const source = { b: { y: 2 } };
  const result = deepMerge(target, source);
  result.a.x = 100;
  result.b.y = 200;
  assert.deepEqual(target, { a: { x: 1 } });
  assert.deepEqual(source, { b: { y: 2 } });
});

test("an object in source replaces a primitive in target", () => {
  assert.deepEqual(deepMerge({ a: 1 }, { a: { b: 2 } }), { a: { b: 2 } });
});`,
          hints: [
            "Write a helper `isPlainObject(value)`: `typeof value === \"object\" && value !== null && !Array.isArray(value)` (dates would also pass; tighten it with `Object.getPrototypeOf(value) === Object.prototype`).",
            "Start from a copy of `target` and loop over `Object.entries(source)`. If both sides are plain objects recurse, otherwise assign.",
            "To avoid sharing nested objects, copy plain-object branches by merging them into a fresh `{}`: `deepMerge({}, value)`, for the target too.",
          ],
          solution: `const isPlainObject = (value) =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

export function deepMerge(target, source) {
  const result = {};
  for (const [key, value] of Object.entries(target)) {
    result[key] = isPlainObject(value) ? deepMerge({}, value) : value;
  }
  for (const [key, value] of Object.entries(source)) {
    result[key] = isPlainObject(value) ? deepMerge(isPlainObject(result[key]) ? result[key] : {}, value) : value;
  }
  return result;
}`,
          explain: "Both loops copy plain-object branches (merging into a fresh `{}`), so the result shares no nested objects with either input, while arrays and primitives are taken as they are. Real libraries also guard against `\"__proto__\"` and `constructor` keys in `source` to prevent prototype pollution, a classic security interview question.",
        },
      ],
      interview: [
        {
          q: "What is the difference between a shallow and a deep copy, and how do you make each?",
          a: "A shallow copy (`{ ...obj }`, `Object.assign`, `slice`) copies the top level; nested objects are still shared references. A deep copy duplicates the whole tree: use `structuredClone` (handles dates, maps, sets and cycles; not functions). `JSON.parse(JSON.stringify(x))` is lossy: it drops `undefined` and functions, turns dates into strings and throws on cycles.",
        },
        {
          q: "Does `Object.freeze` make an object immutable?",
          a: "Only shallowly. The frozen object's own properties cannot be added, removed or reassigned, but nested objects and arrays can still be mutated. To freeze deeply you recurse, or you avoid mutation by using immutable update patterns. In sloppy mode violations are silently ignored; in strict mode they throw.",
        },
        {
          q: "In what order does `Object.keys` return keys?",
          a: "Integer-like keys first in ascending numeric order, then other string keys in insertion order (symbols are not in `Object.keys`). Use a `Map` when you need strict insertion order for arbitrary keys.",
        },
      ],
    },
    {
      id: "this-binding",
      title: "this & binding",
      summary: "The four rules that decide what this is, the lost-this bug and how arrows, bind, call and apply fix it.",
      minutes: 30,
      theory: [
        {
          type: "p",
          text: "Unlike most languages, **`this` is not decided by where a function is written but by how it is called** (arrow functions are the exception). Four rules, applied in this order of priority, tell you what `this` is in a regular function.",
        },
        {
          type: "list",
          items: [
            "**`new` binding**: `new Foo()` creates a fresh object and that object is `this`.",
            "**Explicit binding**: `fn.call(ctx, a, b)`, `fn.apply(ctx, [a, b])` or `fn.bind(ctx)` force `this` to `ctx`.",
            "**Implicit binding**: `obj.method()` makes `this` the object **before the dot** at the call site.",
            "**Default binding**: a plain call `fn()` has `this` = `undefined` in strict mode (modules, classes) and `globalThis` in sloppy mode.",
          ],
        },
        {
          type: "code",
          label: "The four rules",
          code: `function who() { return this?.name; }
const a = { name: "A", who };
const b = { name: "B" };

who();                    // default: undefined (strict mode)
a.who();                  // implicit: "A"
who.call(b);              // explicit: "B"
const bound = who.bind(b);
bound.call(a);            // still "B": bind wins over later call
new who();                // new: this is a fresh empty object`,
        },
        { type: "h", text: "Losing this" },
        {
          type: "p",
          text: "Reading a method into a variable, or passing it as a callback, **separates it from its object**: the call site is now a plain call, so the default rule applies. This is the most common this bug (callbacks to `setTimeout`, array methods, event listeners, promise chains).",
        },
        {
          type: "code",
          label: "The lost-this bug and its fixes",
          code: `const counter = {
  count: 0,
  increment() { this.count++; },
};

const inc = counter.increment;
inc();                              // TypeError (strict): this is undefined
setTimeout(counter.increment, 0);   // same problem

setTimeout(counter.increment.bind(counter), 0);   // fix 1: bind
setTimeout(() => counter.increment(), 0);          // fix 2: wrap in an arrow
[1, 2].forEach(counter.increment, counter);        // fix 3: thisArg (forEach, map, filter...)`,
        },
        { type: "h", text: "Arrow functions capture this lexically" },
        {
          type: "p",
          text: "An arrow function has **no `this` of its own**. It uses the `this` of the scope where it was written, and neither `call`, `apply` nor `bind` can change it. That is exactly what you want for a callback **inside** a method, and exactly what you do not want for an object-literal method.",
        },
        {
          type: "code",
          label: "Arrow as callback versus arrow as method",
          code: `const team = {
  name: "core",
  members: ["a", "b"],
  list() {
    return this.members.map((m) => this.name + ":" + m);   // arrow: this is team
  },
  broken: () => this.name,   // arrow at module top level: this is NOT team (undefined in a module)
};`,
        },
        { type: "h", text: "bind, partial application, classes and events" },
        {
          type: "list",
          items: [
            "**`bind` also pre-fills arguments** (partial application): `const add5 = add.bind(null, 5)` then `add5(1)` is `6`. The `this` argument is ignored when you pass `null` for a function that does not use it.",
            "**Classes**: methods are not auto-bound. Passing `this.handle` as a callback loses `this`. Fix it with an arrow **class field** (`handle = () => {}`, one function per instance), or `this.handle = this.handle.bind(this)` in the constructor.",
            "**DOM and Node events**: a listener added with a regular function gets `this` = the element (DOM) or the emitter (Node `EventEmitter`); an arrow listener does not.",
          ],
        },
        {
          type: "warn",
          text: "`call`/`apply`/`bind` cannot rebind an arrow function, and a bound function cannot be rebound (the first `bind` wins). `new` ignores a bound `this`. Interview favourite: \"what does `this` print?\" with an object method, a nested regular function and a nested arrow.",
        },
        {
          type: "tip",
          text: "Quick algorithm: find the call site, ask \"is it `new`? is it call/apply/bind? is there an object before the dot? else default\". For an arrow, ignore all of that and look at the enclosing function.",
        },
      ],
      example: {
        title: "The four rules, losing this and the fixes",
        code: `function describe() {
  return this === undefined ? "undefined" : this.name;
}
const alice = { name: "Alice", describe };
const bob = { name: "Bob" };

console.log(describe());               // default
console.log(alice.describe());         // implicit
console.log(describe.call(bob));       // explicit
console.log(describe.bind(bob).call(alice));
function Person(name) { this.name = name; }
console.log(new Person("Eve").name);   // new

const user = {
  name: "Asha",
  greet() { return "hi " + this.name; },
  greetLater() { return [1].map(() => this.name); },
};
const detached = user.greet;
try {
  detached();
} catch (error) {
  console.log(error.name);
}
console.log(user.greetLater(), detached.call(user), user.greet.bind({ name: "Zed" })());

const add = (a, b, c) => a + b + c;
const addTen = add.bind(null, 4, 6);
console.log(addTen(5), addTen.length);

class Button {
  label = "OK";
  plain() { return this?.label; }
  arrow = () => this.label;
}
const button = new Button();
const { plain, arrow } = button;
console.log(plain(), arrow());`,
        output: `undefined
Alice
Bob
Bob
Eve
TypeError
[ 'Asha' ] hi Asha hi Zed
15 1
undefined OK`,
        notes: [
          "`describe.bind(bob).call(alice)` prints `Bob`: once bound, a function keeps its `this`.",
          "`detached()` fails because the call site has no object before the dot; `detached.call(user)` puts it back.",
          "`addTen.length` is `1`: `bind` consumed two of the three parameters.",
          "The class arrow field is created per instance and captures that instance, so it survives destructuring; the prototype method does not.",
        ],
      },
      challenges: [
        {
          id: "fix-lost-this",
          title: "Fix the lost this",
          task: "The logger is passed to a function that calls it as a plain callback, so `this` is lost. Fix **only the registration lines** (not the `Logger` class) in three different ways: `bind`, an arrow wrapper and a `thisArg` for `forEach`. All three must print the prefix.",
          starter: `class Logger {
  constructor(prefix) {
    this.prefix = prefix;
  }
  log(message) {
    return this.prefix + ": " + message;
  }
}

const logger = new Logger("app");
const run = (callback, message) => callback(message);

function attempt(label, action) {
  try {
    console.log(label, action());
  } catch (error) {
    console.log(label, "failed (" + error.name + ")");
  }
}

attempt("bind", () => run(logger.log, "one"));            // TODO: bind
attempt("arrow", () => run(logger.log, "two"));           // TODO: arrow wrapper
attempt("thisArg", () => ["three"].map(logger.log));      // TODO: thisArg`,
          expected: `bind app: one
arrow app: two
thisArg [ 'app: three' ]`,
          hints: [
            "`run(logger.log.bind(logger), \"one\")` fixes the first.",
            "An arrow wrapper keeps the object before the dot: `run((m) => logger.log(m), \"two\")`.",
            "`map` takes a second argument that becomes `this`: `[\"three\"].map(logger.log, logger)`.",
          ],
          solution: `class Logger {
  constructor(prefix) {
    this.prefix = prefix;
  }
  log(message) {
    return this.prefix + ": " + message;
  }
}

const logger = new Logger("app");
const run = (callback, message) => callback(message);

function attempt(label, action) {
  try {
    console.log(label, action());
  } catch (error) {
    console.log(label, "failed (" + error.name + ")");
  }
}

attempt("bind", () => run(logger.log.bind(logger), "one"));
attempt("arrow", () => run((message) => logger.log(message), "two"));
attempt("thisArg", () => ["three"].map(logger.log, logger));`,
          explain: "Class bodies are strict, so a detached method gets `this` = `undefined` and throws a TypeError instead of quietly reading a global. All three fixes put the object back: `bind` makes a new function with a fixed `this`, the arrow keeps the call as `logger.log(...)` (implicit binding) and `thisArg` tells the array method what to use.",
        },
        {
          id: "my-bind",
          title: "Implement bind",
          task: "Export `myBind(fn, context, ...presetArgs)` that returns a new function which calls `fn` with `this` = `context` and the preset arguments followed by the arguments of the call. Do not use `Function.prototype.bind` (use `apply` or `call`). Make the tests pass.",
          check: "test",
          starter: `export function myBind(fn, context, ...presetArgs) {
  return fn; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { myBind } from "./main.js";

function greet(greeting, punctuation) {
  return greeting + ", " + this.name + punctuation;
}

test("fixes this", () => {
  const bound = myBind(greet, { name: "Asha" });
  assert.equal(bound("Hi", "!"), "Hi, Asha!");
});

test("later call/apply cannot change this", () => {
  const bound = myBind(greet, { name: "Asha" });
  assert.equal(bound.call({ name: "Other" }, "Hi", "!"), "Hi, Asha!");
});

test("supports partial application", () => {
  const sayHi = myBind(greet, { name: "Ravi" }, "Hi");
  assert.equal(sayHi("?"), "Hi, Ravi?");
});

test("returns the function's result and forwards all arguments", () => {
  const sum = myBind(function () { return [...arguments].reduce((a, b) => a + b, this.base); }, { base: 100 }, 1);
  assert.equal(sum(2, 3), 106);
});

test("does not call fn until the bound function is called", () => {
  let calls = 0;
  const bound = myBind(function () { calls++; }, {});
  assert.equal(calls, 0);
  bound();
  assert.equal(calls, 1);
});`,
          hints: [
            "Return an arrow or function that takes `...laterArgs`.",
            "`fn.apply(context, [...presetArgs, ...laterArgs])` calls `fn` with the fixed `this`.",
          ],
          solution: `export function myBind(fn, context, ...presetArgs) {
  return function bound(...laterArgs) {
    return fn.apply(context, [...presetArgs, ...laterArgs]);
  };
}`,
          explain: "The returned function closes over `context` and `presetArgs`, which is why a later `call` cannot change them: `bound` itself ignores its own `this` and always applies `fn` with the captured context. The real `bind` additionally supports `new`, sets `name` to \"bound fn\" and adjusts `length`.",
        },
        {
          id: "button-handlers",
          title: "Class handlers that keep this",
          task: "`Counter` registers its methods as event callbacks, but they run with the wrong `this`. Fix the class (not the emitter code at the bottom): `increment` should keep working when passed around, using a class-field arrow function, while `describe` stays a normal prototype method that the demo calls through the instance.",
          starter: `class Counter {
  count = 0;

  increment() {
    this.count++;
  }

  describe() {
    return "count=" + this.count;
  }
}

const handlers = [];
const on = (callback) => handlers.push(callback);
const emit = () => handlers.forEach((callback) => callback());

const counter = new Counter();
on(counter.increment);
on(counter.increment);

try {
  emit();
} catch (error) {
  console.log("emit failed:", error.name);
}
console.log(counter.describe());`,
          expected: `count=2`,
          hints: [
            "Turn the method into a class field: `increment = () => { this.count++; };`",
            "The arrow captures `this` from the constructor, i.e. the new instance, so it still works when detached.",
          ],
          solution: `class Counter {
  count = 0;

  increment = () => {
    this.count++;
  };

  describe() {
    return "count=" + this.count;
  }
}

const handlers = [];
const on = (callback) => handlers.push(callback);
const emit = () => handlers.forEach((callback) => callback());

const counter = new Counter();
on(counter.increment);
on(counter.increment);

try {
  emit();
} catch (error) {
  console.log("emit failed:", error.name);
}
console.log(counter.describe());`,
          explain: "Class fields run in the constructor, so an arrow function defined there captures the instance as `this`. The price is one function object per instance instead of one shared on the prototype, which is why you only do it for methods that are used as callbacks (React and DOM handlers). The alternative is `this.increment = this.increment.bind(this)` in the constructor.",
        },
        {
          id: "emitter-this",
          title: "A tiny EventEmitter",
          task: "Export class `Emitter` with `on(event, handler)` (returns the emitter so calls can chain), `off(event, handler)`, `once(event, handler)` and `emit(event, ...args)`. Handlers are called in registration order with the emit arguments and **`this` set to the emitter** (like Node's EventEmitter). `emit` returns `true` if at least one handler ran. Make the tests pass.",
          check: "test",
          starter: `export class Emitter {
  // TODO: on, off, once, emit
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Emitter } from "./main.js";

test("emit calls handlers in order with arguments and this = emitter", () => {
  const emitter = new Emitter();
  const seen = [];
  emitter.on("data", function (a, b) { seen.push(["first", a, b, this === emitter]); });
  emitter.on("data", function (a) { seen.push(["second", a, this === emitter]); });
  assert.equal(emitter.emit("data", 1, 2), true);
  assert.deepEqual(seen, [["first", 1, 2, true], ["second", 1, true]]);
});

test("emit returns false when nobody listens", () => {
  assert.equal(new Emitter().emit("nothing"), false);
});

test("on is chainable", () => {
  const emitter = new Emitter();
  assert.equal(emitter.on("a", () => {}), emitter);
});

test("off removes a handler", () => {
  const emitter = new Emitter();
  let calls = 0;
  const handler = () => calls++;
  emitter.on("x", handler).emit("x");
  emitter.off("x", handler).emit("x");
  assert.equal(calls, 1);
});

test("once runs a single time", () => {
  const emitter = new Emitter();
  let calls = 0;
  emitter.once("x", function () { calls++; assert.equal(this, emitter); });
  emitter.emit("x");
  emitter.emit("x");
  assert.equal(calls, 1);
});

test("removing a handler while emitting does not skip others", () => {
  const emitter = new Emitter();
  const order = [];
  const first = () => { order.push("first"); emitter.off("x", first); };
  emitter.on("x", first).on("x", () => order.push("second"));
  emitter.emit("x");
  assert.deepEqual(order, ["first", "second"]);
});`,
          hints: [
            "Store handlers in a `Map` from event name to an array of functions.",
            "Call each with `handler.apply(this, args)` or `handler.call(this, ...args)`, iterating over a **copy** (`[...list]`) so `off` during emit is safe.",
            "`once` wraps the handler in a function that calls `off` first, then runs the original with the same `this`. To let `off` work with the original handler, remember it on the wrapper (`wrapper.original = handler`) and compare both.",
          ],
          solution: `export class Emitter {
  #handlers = new Map();

  on(event, handler) {
    if (!this.#handlers.has(event)) this.#handlers.set(event, []);
    this.#handlers.get(event).push(handler);
    return this;
  }

  off(event, handler) {
    const list = this.#handlers.get(event);
    if (!list) return this;
    this.#handlers.set(event, list.filter((h) => h !== handler && h.original !== handler));
    return this;
  }

  once(event, handler) {
    const wrapper = function (...args) {
      this.off(event, wrapper);
      return handler.apply(this, args);
    };
    wrapper.original = handler;
    return this.on(event, wrapper);
  }

  emit(event, ...args) {
    const list = this.#handlers.get(event);
    if (!list || list.length === 0) return false;
    for (const handler of [...list]) {
      handler.apply(this, args);
    }
    return true;
  }
}`,
          explain: "Everything here is the `this` rules at work: `handler.apply(this, args)` is explicit binding, and the `once` wrapper must be a regular function (not an arrow) so that it receives the emitter as `this`. Iterating over a copy keeps handlers that remove themselves from shifting the array under the loop, the same reason Node's emitter clones its listener array.",
        },
      ],
      interview: [
        {
          q: "How is the value of `this` determined in JavaScript?",
          a: "By how the function is called: `new` (a new object), explicit `call/apply/bind`, implicit (the object before the dot) or default (`undefined` in strict mode, `globalThis` otherwise). Arrow functions skip all of that and use the `this` of the enclosing scope.",
        },
        {
          q: "Why does passing `obj.method` as a callback break, and what are the fixes?",
          a: "The method is detached from `obj`, so the later call is a plain call and `this` falls back to the default. Fixes: `obj.method.bind(obj)`, an arrow wrapper `() => obj.method()`, a `thisArg` where the API supports one, or an arrow class field.",
        },
        {
          q: "What is the difference between `call`, `apply` and `bind`?",
          a: "`call(ctx, a, b)` and `apply(ctx, [a, b])` invoke the function immediately with a chosen `this` (arguments spread versus array). `bind(ctx, ...preset)` returns a **new function** with `this` and optionally the first arguments fixed, without calling it.",
        },
      ],
    },
    {
      id: "closures",
      title: "Closures",
      summary: "Functions that remember their scope: private state, factories, once and memoize, currying and the memory side of the story.",
      minutes: 30,
      theory: [
        {
          type: "p",
          text: "A **closure** is a function together with the **variables of the scope where it was created**. When an inner function outlives the outer call, it keeps access to the outer variables, because it captured the **variables themselves** (the binding), not a snapshot of their values. Every function in JavaScript is a closure; the interesting part is when they escape their scope.",
        },
        {
          type: "code",
          label: "A counter factory: private state",
          code: `function makeCounter(start = 0) {
  let count = start;            // lives on after makeCounter returns
  return {
    increment: () => ++count,
    decrement: () => --count,
    value: () => count,
  };
}
const a = makeCounter();
const b = makeCounter(100);     // separate scope, separate count
a.increment(); a.increment();
a.value();    // 2
b.value();    // 100
a.count;      // undefined: nothing outside can touch it`,
        },
        { type: "h", text: "Captures variables, not values" },
        {
          type: "p",
          text: "Two closures created in the same scope **share** the same variable. If the variable changes later, every closure sees the change. This is why the `var`-in-a-loop bug happens (one shared variable), and why `let` fixes it (a new binding each iteration).",
        },
        {
          type: "code",
          label: "Shared binding versus fresh binding",
          code: `const fns = [];
for (var i = 0; i < 3; i++) fns.push(() => i);
fns.map((f) => f());    // [3, 3, 3]

const fixed = [];
for (let j = 0; j < 3; j++) fixed.push(() => j);
fixed.map((f) => f());  // [0, 1, 2]`,
        },
        { type: "h", text: "Patterns built on closures" },
        {
          type: "list",
          items: [
            "**Module pattern / private state**: an IIFE or factory that returns only a public API. (Modern code also has `#private` fields; closures remain the lightweight option.)",
            "**once(fn)**: runs `fn` the first time and returns the cached result after that.",
            "**memoize(fn)**: caches results by arguments in a private `Map`.",
            "**Partial application and currying**: `add(1)(2)` closes over the first argument. `bind` does partial application natively.",
            "**Debounce / throttle / rate limiters**: the timer id or last-call timestamp lives in a closure.",
            "**Callbacks and event handlers** that need context: they close over local variables instead of passing everything as arguments.",
          ],
        },
        {
          type: "code",
          label: "once and memoize",
          code: `function once(fn) {
  let done = false, result;
  return function (...args) {
    if (!done) { result = fn.apply(this, args); done = true; }
    return result;
  };
}

function memoize(fn) {
  const cache = new Map();
  return (arg) => {
    if (!cache.has(arg)) cache.set(arg, fn(arg));
    return cache.get(arg);
  };
}`,
        },
        { type: "h", text: "Memory implications" },
        {
          type: "p",
          text: "A closure keeps its captured variables alive as long as the closure itself is reachable. A long-lived callback (an event listener, a timer, a cache) that captures a big array keeps it from being garbage collected. Typical leaks: forgotten `setInterval` or listeners that are never removed, caches that only grow (memoize without a limit), and closures that capture more than they need. Engines only keep the variables a closure **actually references**, but a direct `eval` or a debugger can change that.",
        },
        {
          type: "warn",
          text: "Memoizing with a key such as `JSON.stringify(args)` is slow for big arguments and wrong for values that do not serialise (functions, `undefined`, `NaN`). Cap the cache size (see the LRU cache in the collections lesson) or use a `WeakMap` keyed by object arguments so entries disappear with the object.",
        },
        {
          type: "tip",
          text: "Interview line: \"A closure is a function bundled with a reference to its lexical environment, so it can access variables from the scope it was defined in, even after that scope has returned.\" Then offer the counter and the loop examples unprompted.",
        },
      ],
      example: {
        title: "Counter factory, loop bug, once and memoize, currying",
        code: `function makeCounter(start = 0) {
  let count = start;
  return { increment: () => ++count, value: () => count };
}
const a = makeCounter();
const b = makeCounter(100);
a.increment();
a.increment();
console.log(a.value(), b.value(), a.count);

const shared = [];
for (var i = 0; i < 3; i++) shared.push(() => i);
const fresh = [];
for (let j = 0; j < 3; j++) fresh.push(() => j);
console.log(shared.map((f) => f()), fresh.map((f) => f()));

function once(fn) {
  let done = false;
  let result;
  return (...args) => {
    if (!done) {
      result = fn(...args);
      done = true;
    }
    return result;
  };
}
const init = once((name) => {
  console.log("initialising " + name);
  return name.toUpperCase();
});
console.log(init("db"), init("ignored"));

function memoize(fn) {
  const cache = new Map();
  return (n) => {
    if (cache.has(n)) return cache.get(n);
    const value = fn(n);
    cache.set(n, value);
    return value;
  };
}
let calls = 0;
const slowSquare = memoize((n) => {
  calls++;
  return n * n;
});
console.log(slowSquare(9), slowSquare(9), slowSquare(3), calls);

const add = (x) => (y) => (z) => x + y + z;
const addTwo = add(2);
console.log(addTwo(3)(4), add(1)(1)(1));

let message = "before";
const read = () => message;
message = "after";
console.log(read());`,
        output: `2 100 undefined
[ 3, 3, 3 ] [ 0, 1, 2 ]
initialising db
DB DB
81 81 9 2
9 3
after`,
        notes: [
          "`a` and `b` each have their own `count`; `a.count` is `undefined` because it is not part of the public API.",
          "The last lines prove that a closure sees the **current** value of the variable (`\"after\"`), not the value at creation time.",
          "`init` prints \"initialising db\" only once; the second call returns the cached result.",
        ],
      },
      challenges: [
        {
          id: "counter-factory",
          title: "A counter with private state",
          task: "Write `makeCounter(start = 0, step = 1)` returning `{ next, reset, peek }`: `next()` adds `step` and returns the new value, `peek()` returns the current value without changing it, `reset()` goes back to `start`. The count must not be readable as a property. Two counters must be independent.",
          starter: `function makeCounter(start = 0, step = 1) {
  return { next: () => start, reset: () => start, peek: () => start }; // TODO
}

const a = makeCounter();
const b = makeCounter(10, 5);
a.next();
a.next();
b.next();
console.log(a.peek(), b.peek());
console.log(a.next(), b.next());
a.reset();
console.log(a.peek(), b.peek());
console.log(a.count, Object.keys(a).join(","));`,
          expected: `2 15
3 20
0 20
undefined next,reset,peek`,
          hints: [
            "Keep the state in a local variable: `let count = start;` above the `return`.",
            "`reset` assigns `count = start`; `start` is a parameter, so it is itself captured.",
          ],
          solution: `function makeCounter(start = 0, step = 1) {
  let count = start;
  return {
    next: () => (count += step),
    reset: () => {
      count = start;
    },
    peek: () => count,
  };
}

const a = makeCounter();
const b = makeCounter(10, 5);
a.next();
a.next();
b.next();
console.log(a.peek(), b.peek());
console.log(a.next(), b.next());
a.reset();
console.log(a.peek(), b.peek());
console.log(a.count, Object.keys(a).join(","));`,
          explain: "Each call to `makeCounter` creates a new scope with its own `count`, shared by the three returned functions. Parameters are variables of that scope too, which is how `reset` remembers `start`. Nothing outside can reach `count`, so the only way to change it is through the API.",
        },
        {
          id: "once-fn",
          title: "Implement once",
          task: "Export `once(fn)`: the returned function calls `fn` the first time (forwarding `this` and arguments), caches the result and returns that cached result on every later call without calling `fn` again. If `fn` throws on the first call, the error propagates and the next call tries again. Make the tests pass.",
          check: "test",
          starter: `export function once(fn) {
  return fn; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "./main.js";

test("calls the function a single time and caches the result", () => {
  let calls = 0;
  const init = once((x) => { calls++; return x * 2; });
  assert.equal(init(21), 42);
  assert.equal(init(100), 42);
  assert.equal(calls, 1);
});

test("forwards this", () => {
  const obj = { value: 7, get: once(function () { return this.value; }) };
  assert.equal(obj.get(), 7);
});

test("caches undefined results too", () => {
  let calls = 0;
  const run = once(() => { calls++; });
  run();
  run();
  assert.equal(calls, 1);
});

test("retries after a throw", () => {
  let calls = 0;
  const flaky = once(() => {
    calls++;
    if (calls === 1) throw new Error("boom");
    return "ok";
  });
  assert.throws(() => flaky(), /boom/);
  assert.equal(flaky(), "ok");
  assert.equal(flaky(), "ok");
  assert.equal(calls, 2);
});

test("each once() has its own state", () => {
  const first = once(() => 1);
  const second = once(() => 2);
  assert.equal(first(), 1);
  assert.equal(second(), 2);
});`,
          hints: [
            "Two closed-over variables: a boolean `called` and the `result`.",
            "Use a regular `function` for the returned wrapper so it gets `this`, and call `fn.apply(this, args)`.",
            "Set `called = true` only **after** `fn` returns, so a throw leaves the flag false.",
          ],
          solution: `export function once(fn) {
  let called = false;
  let result;
  return function (...args) {
    if (!called) {
      result = fn.apply(this, args);
      called = true;
    }
    return result;
  };
}`,
          explain: "Using a flag (not `result !== undefined`) is what makes `undefined` results cacheable. Setting the flag after the call gives the retry-on-throw behaviour. Lodash's `once` is the same idea; it is handy for lazy initialisation such as opening a connection pool.",
        },
        {
          id: "memoize-fn",
          title: "Implement memoize",
          task: "Export `memoize(fn, keyFn = (...args) => JSON.stringify(args))` returning a function that caches results per key. A hit must not call `fn`. The cache must expose `.size` via a property `memoized.cache` (a `Map`) so callers can inspect or clear it. Make the tests pass.",
          check: "test",
          starter: `export function memoize(fn, keyFn = (...args) => JSON.stringify(args)) {
  return fn; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { memoize } from "./main.js";

test("caches by arguments", () => {
  let calls = 0;
  const add = memoize((a, b) => { calls++; return a + b; });
  assert.equal(add(1, 2), 3);
  assert.equal(add(1, 2), 3);
  assert.equal(add(2, 1), 3);
  assert.equal(calls, 2);
});

test("caches falsy and undefined results", () => {
  let calls = 0;
  const zero = memoize(() => { calls++; return 0; });
  zero();
  zero();
  const nothing = memoize(() => { calls++; });
  nothing();
  nothing();
  assert.equal(calls, 2);
});

test("custom key function", () => {
  let calls = 0;
  const byId = memoize((user) => { calls++; return user.name; }, (user) => user.id);
  assert.equal(byId({ id: 1, name: "a" }), "a");
  assert.equal(byId({ id: 1, name: "changed" }), "a");
  assert.equal(calls, 1);
});

test("exposes the cache as a Map", () => {
  const square = memoize((n) => n * n);
  square(2);
  square(3);
  assert.equal(square.cache.size, 2);
  square.cache.clear();
  assert.equal(square.cache.size, 0);
});

test("memoizes recursive functions", () => {
  let calls = 0;
  const fib = memoize((n) => {
    calls++;
    return n < 2 ? n : fib(n - 1) + fib(n - 2);
  });
  assert.equal(fib(40), 102334155);
  assert.equal(calls, 41);
});`,
          hints: [
            "Create `const cache = new Map();` in the outer function and attach it: `memoized.cache = cache`.",
            "Use `cache.has(key)` rather than testing the cached value, so falsy results count as hits.",
            "Name the inner function (`function memoized(...args)`) so you can attach the property to it before returning.",
          ],
          solution: `export function memoize(fn, keyFn = (...args) => JSON.stringify(args)) {
  const cache = new Map();
  function memoized(...args) {
    const key = keyFn(...args);
    if (cache.has(key)) return cache.get(key);
    const value = fn.apply(this, args);
    cache.set(key, value);
    return value;
  }
  memoized.cache = cache;
  return memoized;
}`,
          explain: "The cache lives in the closure, and exposing it as a property on the returned function (functions are objects) gives controlled access. The recursive test shows why memoizing the **same variable** the recursion calls turns exponential Fibonacci into linear time. Remember the memory warning: an unbounded cache is a leak, so real code adds a size limit or a TTL.",
        },
        {
          id: "curry-fn",
          title: "Implement curry",
          task: "Export `curry(fn)` that turns a function of N parameters (use `fn.length`) into one that can be called with its arguments in any grouping: `f(1, 2, 3)`, `f(1)(2)(3)`, `f(1, 2)(3)` and `f(1)(2, 3)` all give the same result. Once enough arguments are collected, call `fn`. Make the tests pass.",
          check: "test",
          starter: `export function curry(fn) {
  return fn; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { curry } from "./main.js";

const add3 = (a, b, c) => a + b + c;

test("accepts arguments in any grouping", () => {
  const add = curry(add3);
  assert.equal(add(1, 2, 3), 6);
  assert.equal(add(1)(2)(3), 6);
  assert.equal(add(1, 2)(3), 6);
  assert.equal(add(1)(2, 3), 6);
});

test("partially applied functions are reusable", () => {
  const add = curry(add3);
  const addTen = add(4)(6);
  assert.equal(addTen(1), 11);
  assert.equal(addTen(2), 12);
});

test("works with other arities", () => {
  assert.equal(curry((a) => a * 2)(4), 8);
  assert.equal(curry((a, b) => a - b)(10)(3), 7);
});

test("zero-argument functions run immediately", () => {
  assert.equal(curry(() => "x")(), "x");
});

test("works with more than one kind of value", () => {
  const pair = curry((a, b) => [a, b]);
  assert.deepEqual(pair("x")(2), ["x", 2]);
});`,
          hints: [
            "Return a function `curried(...args)`. If `args.length >= fn.length` call `fn(...args)`.",
            "Otherwise return another function that collects more arguments: `(...more) => curried(...args, ...more)`.",
          ],
          solution: `export function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn.apply(this, args);
    return (...more) => curried.apply(this, [...args, ...more]);
  };
}`,
          explain: "Each partial application is a new closure holding the arguments collected so far, and `fn.length` tells it when to stop. Currying relies on a fixed arity, so it does not work with rest parameters or default values (their `length` is smaller than you might expect). It is the functional-programming sibling of `bind`.",
        },
      ],
      interview: [
        {
          q: "What is a closure, and give a practical use.",
          a: "A function together with the lexical environment it was created in, so it can still read and write those variables after the outer function has returned. Uses: private state (counters, module pattern), factories, memoize/once/debounce, callbacks that remember context, and partial application.",
        },
        {
          q: "What does this print: `for (var i = 0; i < 3; i++) setTimeout(() => console.log(i))`, and how would you fix it?",
          a: "`3 3 3`. All callbacks share the one function-scoped `i`, which is 3 when the timers fire. Use `let` (a new binding per iteration), or pass the value through an IIFE or `bind`.",
        },
        {
          q: "Can closures cause memory leaks?",
          a: "Yes, when a long-lived closure (listener, timer, cache entry) holds references to large objects that you no longer need. Remove listeners, clear intervals, bound caches, and avoid capturing big scopes. Garbage collection frees a closure's variables only once the closure itself is unreachable.",
        },
      ],
    },
    {
      id: "prototypes-classes",
      title: "Prototypes & classes",
      summary: "The prototype chain, constructor functions, class syntax as sugar, inheritance, private fields, and composition over inheritance.",
      minutes: 40,
      theory: [
        {
          type: "p",
          text: "JavaScript has no classical inheritance. Every object has a hidden link, its **prototype** (`[[Prototype]]`, read with `Object.getPrototypeOf(obj)`). When you read a property the engine looks at the object, then its prototype, then the prototype's prototype, until it reaches `null`. That is the **prototype chain**. Writes always go to the object itself (they **shadow** inherited values).",
        },
        {
          type: "code",
          label: "The chain in action",
          code: `const animal = { eats: true, speak() { return "..."; } };
const dog = Object.create(animal);     // dog's prototype is animal
dog.barks = true;
dog.eats;                               // true (found on animal)
Object.hasOwn(dog, "eats");             // false (inherited)
Object.getPrototypeOf(dog) === animal;  // true
animal.isPrototypeOf(dog);              // true
// dog -> animal -> Object.prototype -> null`,
        },
        { type: "h", text: "Constructor functions and new" },
        {
          type: "p",
          text: "A function called with `new` creates an empty object linked to `Fn.prototype`, runs the function with `this` = that object, and returns it (unless the function returns another object). Methods go on `Fn.prototype` so every instance **shares** one copy.",
        },
        {
          type: "code",
          label: "The pre-ES6 way",
          code: `function Animal(name) { this.name = name; }
Animal.prototype.speak = function () { return this.name + " makes a sound"; };

function Dog(name) { Animal.call(this, name); }                  // call the "super constructor"
Dog.prototype = Object.create(Animal.prototype);                 // link the chains
Dog.prototype.constructor = Dog;
Dog.prototype.speak = function () { return this.name + " barks"; };

const d = new Dog("Rex");
d instanceof Dog;    // true
d instanceof Animal; // true: Animal.prototype is on d's chain`,
        },
        { type: "h", text: "class is syntax over the same mechanism" },
        {
          type: "p",
          text: "`class` gives a cleaner way to write exactly that. Under the hood a class is still a function and methods live on its `prototype`. Differences: class bodies are always strict, a class cannot be called without `new`, class declarations are in the TDZ (not usable before the line), and `extends` sets up both chains (instances and constructors).",
        },
        {
          type: "code",
          label: "Class features",
          code: `class Account {
  static count = 0;                // belongs to the class itself
  #balance = 0;                    // private field: only visible inside the class body
  constructor(owner) { this.owner = owner; Account.count++; }
  deposit(n) { this.#balance += n; return this; }
  get balance() { return this.#balance; }
  set balance(v) { throw new Error("use deposit"); }
  #audit() { return "audited"; }   // private method
  static create(owner) { return new Account(owner); }
  toString() { return "Account(" + this.owner + ")"; }
}

class Savings extends Account {
  constructor(owner, rate) {
    super(owner);                  // must be called before touching this
    this.rate = rate;
  }
  toString() { return super.toString() + " @" + this.rate; }   // override and extend
}`,
        },
        {
          type: "list",
          items: [
            "**`super(...)`** in a derived constructor must run before any use of `this`, otherwise a ReferenceError. **`super.method()`** calls the parent's version.",
            "**`#private`** names are enforced by the language (true privacy), unlike the `_underscore` convention. Accessing one from outside is a SyntaxError, and `#x in obj` tests for it.",
            "**`static`** members are on the constructor (`Account.create`), not on instances, and are inherited by subclasses.",
            "**`instanceof`** walks the prototype chain looking for `Ctor.prototype`. Prefer behaviour checks (duck typing) at module boundaries.",
          ],
        },
        {
          type: "warn",
          text: "Class fields with arrow functions (`handle = () => {}`) create one function per instance, not a shared prototype method. Also: setting `Object.setPrototypeOf` at runtime deoptimises objects, and mutating built-in prototypes (`Array.prototype.foo`) is a code smell that breaks for…in loops and other libraries.",
        },
        { type: "h", text: "Composition over inheritance, and mixins" },
        {
          type: "p",
          text: "Deep hierarchies are rigid: a `Penguin` inherits `fly()` from `Bird` and must disable it. Prefer **composition**: build objects from small behaviours (`canFly`, `canSwim`) and hold collaborators as fields. JavaScript allows only one parent class, but a **mixin** (a function that takes a base class and returns a subclass) lets you add behaviour in layers.",
        },
        {
          type: "code",
          label: "A mixin",
          code: `const Serializable = (Base) => class extends Base {
  serialize() { return JSON.stringify(this); }
};
class Point { constructor(x, y) { this.x = x; this.y = y; } }
class SerializablePoint extends Serializable(Point) {}
new SerializablePoint(1, 2).serialize();   // '{"x":1,"y":2}'`,
        },
      ],
      example: {
        title: "Prototype chain, classes, private fields and a mixin",
        code: `const animal = { eats: true };
const dog = Object.create(animal);
dog.barks = true;
console.log(dog.eats, Object.hasOwn(dog, "eats"), Object.getPrototypeOf(dog) === animal);

function Legacy(name) { this.name = name; }
Legacy.prototype.hello = function () { return "legacy " + this.name; };
const old = new Legacy("a");
console.log(old.hello(), old.constructor === Legacy, Object.getPrototypeOf(old) === Legacy.prototype);

class Account {
  static count = 0;
  #balance = 0;
  constructor(owner) {
    this.owner = owner;
    Account.count++;
  }
  deposit(amount) {
    this.#balance += amount;
    return this;
  }
  get balance() {
    return this.#balance;
  }
  describe() {
    return this.owner + " has " + this.#balance;
  }
}

class Savings extends Account {
  constructor(owner, rate) {
    super(owner);
    this.rate = rate;
  }
  describe() {
    return super.describe() + " at " + this.rate + "%";
  }
}

const savings = new Savings("Asha", 4).deposit(100).deposit(50);
console.log(savings.describe(), savings.balance, Account.count);
console.log(savings instanceof Savings, savings instanceof Account, typeof Account);
console.log(Object.getPrototypeOf(Savings) === Account, Object.hasOwn(savings, "describe"));
console.log(JSON.stringify(savings), savings.balance);

try {
  Account();
} catch (error) {
  console.log(error.name);
}

const Serializable = (Base) =>
  class extends Base {
    serialize() {
      return JSON.stringify(this);
    }
  };
class Point {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }
}
console.log(new (Serializable(Point))(1, 2).serialize());`,
        output: `true false true
legacy a true true
Asha has 150 at 4% 150 1
true true function
true false
{"owner":"Asha","rate":4} 150
TypeError
{"x":1,"y":2}`,
        notes: [
          "`Object.hasOwn(dog, \"eats\")` is `false`: the property comes from the prototype.",
          "`JSON.stringify(savings)` shows only public own fields; the private `#balance` never appears, yet `balance` is readable through the getter.",
          "Calling a class without `new` throws a TypeError, unlike a constructor function.",
        ],
      },
      challenges: [
        {
          id: "prototype-inherit",
          title: "Wire up a prototype chain by hand",
          task: "`Vehicle` and `Car` are constructor functions. Make `Car` inherit from `Vehicle` (constructor chaining plus linking the prototypes), add a `honk` method on `Car.prototype`, and override `describe` in `Car` so it extends the parent's version. Do not use `class`.",
          starter: `function Vehicle(wheels) {
  this.wheels = wheels;
}
Vehicle.prototype.describe = function () {
  return "vehicle with " + this.wheels + " wheels";
};

function Car(brand) {
  this.brand = brand; // TODO: call Vehicle, wheels = 4
}
// TODO: link Car.prototype to Vehicle.prototype, add honk, override describe

const car = new Car("Tata");
console.log(car.describe());
console.log(car.honk());
console.log(car instanceof Car, car instanceof Vehicle, Object.hasOwn(car, "honk"));`,
          expected: `Tata is a vehicle with 4 wheels
Tata goes beep
true true false`,
          hints: [
            "Inside `Car`: `Vehicle.call(this, 4);` runs the parent constructor on the new object.",
            "`Car.prototype = Object.create(Vehicle.prototype);` and then restore `Car.prototype.constructor = Car;`.",
            "The override calls the parent explicitly: `Vehicle.prototype.describe.call(this)`.",
          ],
          solution: `function Vehicle(wheels) {
  this.wheels = wheels;
}
Vehicle.prototype.describe = function () {
  return "vehicle with " + this.wheels + " wheels";
};

function Car(brand) {
  Vehicle.call(this, 4);
  this.brand = brand;
}
Car.prototype = Object.create(Vehicle.prototype);
Car.prototype.constructor = Car;
Car.prototype.honk = function () {
  return this.brand + " goes beep";
};
Car.prototype.describe = function () {
  return this.brand + " is a " + Vehicle.prototype.describe.call(this);
};

const car = new Car("Tata");
console.log(car.describe());
console.log(car.honk());
console.log(car instanceof Car, car instanceof Vehicle, Object.hasOwn(car, "honk"));`,
          explain: "This is precisely what `class Car extends Vehicle` and `super` do for you. The order matters: create the link with `Object.create` **before** adding methods to `Car.prototype`, otherwise the link replaces them. `honk` is not an own property: it lives on the shared prototype.",
        },
        {
          id: "stack-class",
          title: "A Stack with private state",
          task: "Export class `Stack` with a private array field, `push(item)` (chainable), `pop()` (returns `undefined` when empty), `peek()`, a getter `size`, `isEmpty()`, and a static `Stack.from(iterable)` that pushes each item in order. The internal array must not be reachable from outside (use `#items`). Make the tests pass.",
          check: "test",
          starter: `export class Stack {
  // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Stack } from "./main.js";

test("push, pop and peek follow LIFO order", () => {
  const stack = new Stack();
  stack.push(1).push(2).push(3);
  assert.equal(stack.peek(), 3);
  assert.equal(stack.pop(), 3);
  assert.equal(stack.pop(), 2);
  assert.equal(stack.size, 1);
});

test("empty stack", () => {
  const stack = new Stack();
  assert.equal(stack.isEmpty(), true);
  assert.equal(stack.pop(), undefined);
  assert.equal(stack.peek(), undefined);
  assert.equal(stack.size, 0);
});

test("Stack.from builds a stack from any iterable", () => {
  const stack = Stack.from("abc");
  assert.equal(stack.pop(), "c");
  assert.equal(Stack.from(new Set([1, 2])).size, 2);
  assert.ok(Stack.from([]) instanceof Stack);
});

test("the items are private", () => {
  const stack = new Stack();
  stack.push("secret");
  assert.deepEqual(Object.keys(stack), []);
  assert.equal(JSON.stringify(stack), "{}");
  assert.equal(stack.items, undefined);
});

test("size is a read-only getter", () => {
  const stack = new Stack();
  assert.throws(() => { stack.size = 10; }, TypeError);
});`,
          hints: [
            "Declare `#items = [];` as a class field and use `this.#items` everywhere.",
            "A getter without a setter makes the property read-only; assigning to it throws in strict mode.",
            "`static from(iterable)` can create `new Stack()` (or `new this()` so that subclasses work) and loop with `for…of`.",
          ],
          solution: `export class Stack {
  #items = [];

  push(item) {
    this.#items.push(item);
    return this;
  }

  pop() {
    return this.#items.pop();
  }

  peek() {
    return this.#items.at(-1);
  }

  get size() {
    return this.#items.length;
  }

  isEmpty() {
    return this.#items.length === 0;
  }

  static from(iterable) {
    const stack = new this();
    for (const item of iterable) stack.push(item);
    return stack;
  }
}`,
          explain: "Private fields give real encapsulation, so nothing outside (not even `JSON.stringify`) sees the array. `new this()` in a static method means `SubStack.from(...)` returns a `SubStack`. `at(-1)` is the tidy way to read the last element without touching `length`.",
        },
        {
          id: "shapes-hierarchy",
          title: "An abstract base class and overrides",
          task: "Export `Shape` (abstract: `new Shape()` throws a `TypeError` but subclasses work; `area()` throws \"not implemented\" unless overridden; `toString()` returns `\"<ClassName> area=<area with 2 decimals>\"` using `this.constructor.name`), `Circle(radius)` and `Rectangle(width, height)`. Make the tests pass.",
          check: "test",
          starter: `export class Shape {
  area() {
    return 0;
  }
}

export class Circle extends Shape {}

export class Rectangle extends Shape {}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Shape, Circle, Rectangle } from "./main.js";

test("Shape cannot be instantiated directly", () => {
  assert.throws(() => new Shape(), TypeError);
});

test("subclasses compute their area", () => {
  assert.equal(new Rectangle(3, 4).area(), 12);
  assert.equal(new Circle(1).area().toFixed(4), "3.1416");
});

test("toString uses the class name and the area", () => {
  assert.equal(String(new Rectangle(2, 5)), "Rectangle area=10.00");
  assert.equal(String(new Circle(2)), "Circle area=12.57");
});

test("a subclass that forgets area() fails loudly", () => {
  class Blob extends Shape {}
  assert.throws(() => new Blob().area(), /not implemented/);
});

test("instanceof checks follow the hierarchy", () => {
  const circle = new Circle(1);
  assert.ok(circle instanceof Circle);
  assert.ok(circle instanceof Shape);
  assert.ok(!(circle instanceof Rectangle));
});`,
          hints: [
            "In the `Shape` constructor: `if (new.target === Shape) throw new TypeError(...)`. `new.target` is the class that `new` was applied to.",
            "Each subclass constructor calls `super()` first, then stores its dimensions.",
            "`this.constructor.name` gives the runtime class name; `Number.prototype.toFixed(2)` formats the area.",
          ],
          solution: `export class Shape {
  constructor() {
    if (new.target === Shape) throw new TypeError("Shape is abstract");
  }

  area() {
    throw new Error(this.constructor.name + ".area() not implemented");
  }

  toString() {
    return this.constructor.name + " area=" + this.area().toFixed(2);
  }
}

export class Circle extends Shape {
  constructor(radius) {
    super();
    this.radius = radius;
  }

  area() {
    return Math.PI * this.radius ** 2;
  }
}

export class Rectangle extends Shape {
  constructor(width, height) {
    super();
    this.width = width;
    this.height = height;
  }

  area() {
    return this.width * this.height;
  }
}`,
          explain: "JavaScript has no `abstract` keyword, so the convention is `new.target` in the constructor and a throwing method in the base. `toString` lives once in the base and works for every subclass thanks to polymorphism (`this.area()` dispatches to the override). Remember `super()` must run before the subclass touches `this`.",
        },
        {
          id: "mixins-composition",
          title: "Mixins and composition",
          task: "Export two mixins and a class. `Timestamped(Base)` adds a `touch(now)` method that stores `now` in `this.updatedAt` (it receives the time as an argument so it stays deterministic) and a getter `isTouched`. `Serializable(Base)` adds `toJSON()` returning `{ type: this.constructor.name, ...this }`. Export `Note` (constructor takes `text`) built with **both** mixins on a plain base class. Make the tests pass.",
          check: "test",
          starter: `export const Timestamped = (Base) => class extends Base {};

export const Serializable = (Base) => class extends Base {};

export class Note extends Timestamped(Serializable(Object)) {
  constructor(text) {
    super();
    this.text = text;
  }
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Timestamped, Serializable, Note } from "./main.js";

test("Timestamped adds touch and isTouched", () => {
  const note = new Note("hello");
  assert.equal(note.isTouched, false);
  note.touch(1000);
  assert.equal(note.updatedAt, 1000);
  assert.equal(note.isTouched, true);
});

test("Serializable adds toJSON including the type", () => {
  const note = new Note("hello");
  assert.deepEqual(JSON.parse(JSON.stringify(note)), { type: "Note", text: "hello" });
});

test("both behaviours work together", () => {
  const note = new Note("x");
  note.touch(5);
  assert.deepEqual(JSON.parse(JSON.stringify(note)), { type: "Note", text: "x", updatedAt: 5 });
});

test("mixins apply to any base class", () => {
  class Task { constructor(title) { this.title = title; } }
  class Todo extends Timestamped(Serializable(Task)) {}
  const todo = new Todo("write tests");
  todo.touch(7);
  assert.deepEqual(JSON.parse(JSON.stringify(todo)), { type: "Todo", title: "write tests", updatedAt: 7 });
});

test("the mixins really sit in the prototype chain", () => {
  const Mixed = Timestamped(Object);
  assert.ok(new Mixed() instanceof Object);
  assert.equal(typeof Mixed.prototype.touch, "function");
});`,
          hints: [
            "A mixin is a function returning a class that extends its argument: `(Base) => class extends Base { ... }`.",
            "`isTouched` is a getter: `get isTouched() { return this.updatedAt !== undefined; }`. Do not initialise `updatedAt` in a constructor, so untouched notes have no such key.",
            "In `toJSON` spread `this` **after** the type: `{ type: this.constructor.name, ...this }`. The result is a plain object, so no infinite recursion.",
          ],
          solution: `export const Timestamped = (Base) =>
  class extends Base {
    touch(now) {
      this.updatedAt = now;
      return this;
    }

    get isTouched() {
      return this.updatedAt !== undefined;
    }
  };

export const Serializable = (Base) =>
  class extends Base {
    toJSON() {
      return { type: this.constructor.name, ...this };
    }
  };

export class Note extends Timestamped(Serializable(Object)) {
  constructor(text) {
    super();
    this.text = text;
  }
}`,
          explain: "Each mixin call creates a new anonymous class in the chain (`Note → Timestamped → Serializable → Object`), which is how you get \"multiple inheritance\" of behaviour from single inheritance. `this.constructor.name` is `Note` because the instance was created by `new Note`. Compare with composition: you could instead give a `Note` a `timestamps` object and delegate; that is usually easier to test and avoids name clashes between mixins.",
        },
      ],
      interview: [
        {
          q: "Explain the prototype chain.",
          a: "Every object has an internal link to a prototype object. Property lookup checks the object, then walks up the chain until it finds the property or reaches `null`. Methods shared by all instances live on the prototype. Assignments create own properties and never modify the prototype (shadowing).",
        },
        {
          q: "Is a JavaScript `class` the same as a class in Java?",
          a: "No. It is syntax over constructor functions and prototypes: methods are on `Class.prototype`, `extends` links prototype chains, and objects are created by `new`. Differences from the old style: strict mode, no call without `new`, TDZ, real private fields (`#x`) and `super` support.",
        },
        {
          q: "When would you choose composition or a mixin over inheritance?",
          a: "When behaviour is orthogonal to the hierarchy (serialisation, events, timestamps), when a subclass would have to disable inherited methods, or when you need to combine behaviours from several sources. Inheritance suits true \"is-a\" relationships with shared invariants; otherwise hold collaborators as fields and delegate.",
        },
      ],
    },
    {
      id: "collections-map-set",
      title: "Map, Set & friends",
      summary: "When to reach for Map and Set instead of objects and arrays, set algebra, WeakMap, and an LRU cache from insertion order.",
      minutes: 30,
      theory: [
        {
          type: "p",
          text: "Plain objects are fine for fixed records (`{ name, age }`), but as **dictionaries** they have sharp edges. `Map` and `Set` are built for the dictionary and uniqueness jobs, keep **insertion order** for everything, and have a real `size`.",
        },
        { type: "h", text: "Map versus plain object" },
        {
          type: "list",
          items: [
            "**Keys**: an object key is always a string or symbol (`obj[1]` and `obj[\"1\"]` collide). A `Map` key can be **any value**, including objects, functions and `NaN`, compared by identity (SameValueZero).",
            "**Order**: a Map iterates in insertion order. Objects put integer-like keys first.",
            "**Size and iteration**: `map.size` is O(1); objects need `Object.keys(o).length`. A Map is directly iterable (`for (const [k, v] of map)`).",
            "**Safety**: user-supplied keys like `\"__proto__\"`, `\"constructor\"` or `\"toString\"` clash with inherited properties on plain objects. A Map has none.",
            "**Performance**: Maps are optimised for frequent additions and removals; objects for fixed shapes.",
            "**JSON**: objects serialise to JSON out of the box; a Map needs `Object.fromEntries(map)` or `[...map]`.",
          ],
        },
        {
          type: "code",
          label: "Map API",
          code: `const m = new Map([["a", 1], ["b", 2]]);
m.set("c", 3).set("a", 10);     // set is chainable; overwriting keeps the original position
m.get("a");  m.has("z");  m.delete("b");  m.size;
for (const [key, value] of m) {}          // also m.keys(), m.values(), m.entries()
[...m];                                   // array of [key, value]
new Map(Object.entries({ x: 1 }));        // from an object
Map.groupBy(items, (item) => item.type);  // Map of arrays, keys any type`,
        },
        { type: "h", text: "Set: uniqueness and set algebra" },
        {
          type: "code",
          label: "Set API and the built-in set methods",
          code: `const s = new Set([1, 2, 2, 3]);   // {1, 2, 3}
s.add(4).has(2);  s.delete(1);  s.size;
[...new Set(array)];                 // de-duplicate, keeps first-seen order

a.union(b)  a.intersection(b)  a.difference(b)  a.symmetricDifference(b)   // Node 22+
a.isSubsetOf(b)  a.isSupersetOf(b)  a.isDisjointFrom(b)                    // return booleans`,
        },
        {
          type: "tip",
          text: "Membership tests are O(1) on a Set but O(n) on an array: `array.includes(x)` inside a loop is a quiet O(n²). Convert the lookup side to a Set first.",
        },
        { type: "h", text: "WeakMap and WeakSet" },
        {
          type: "p",
          text: "`WeakMap` keys (and `WeakSet` members) must be **objects** and are held **weakly**: when nothing else references the key, the entry can be garbage collected. They are not iterable and have no `size` (the contents are non-deterministic). Use them to attach metadata or private data to objects you do not own (DOM nodes, request objects) or to cache per-object results **without leaking memory**.",
        },
        {
          type: "code",
          label: "WeakMap for private data and per-object caches",
          code: `const secrets = new WeakMap();
class Token {
  constructor(value) { secrets.set(this, value); }
  reveal() { return secrets.get(this); }
}
// when a Token is unreachable, its entry in secrets disappears too`,
        },
        { type: "h", text: "LRU cache from insertion order" },
        {
          type: "p",
          text: "Because a Map remembers insertion order, deleting and re-inserting a key moves it to the **end**. That makes the first key the least recently used: an LRU cache is a Map plus two rules. On `get`: delete and re-set the key to mark it fresh. On `set` when full: delete `map.keys().next().value` (the oldest).",
        },
        {
          type: "warn",
          text: "Map keys that are objects are compared by **reference**: `map.get({ id: 1 })` does not find a key set with a different but equal-looking object literal. For composite keys use a string (`a + \":\" + b`) or nested maps. And `NaN` works as a key (`map.get(NaN)` finds it), unlike with `===`.",
        },
      ],
      example: {
        title: "Map versus object, Set algebra, WeakMap, Map.groupBy and an LRU",
        code: `const plain = {};
plain[1] = "number";
plain["1"] = "string";
const map = new Map();
map.set(1, "number").set("1", "string");
console.log(Object.keys(plain).length, map.size);

const keyObject = { id: 1 };
map.set(keyObject, "object key").set(NaN, "nan");
console.log(map.get(keyObject), map.get({ id: 1 }), map.get(NaN));

const ordered = new Map([["b", 1], ["a", 2]]);
ordered.set("b", 99);
console.log([...ordered]);

const unsafe = {};
unsafe["__proto__"] = "x";
console.log(Object.keys(unsafe).length, new Map([["__proto__", "x"]]).size);

const a = new Set([1, 2, 3, 4]);
const b = new Set([3, 4, 5]);
console.log([...a.union(b)], [...a.intersection(b)], [...a.difference(b)], [...a.symmetricDifference(b)]);
console.log(a.isSupersetOf(new Set([1, 2])), [...new Set("mississippi")].join(""));

const owners = new WeakMap();
const resource = {};
owners.set(resource, "asha");
console.log(owners.get(resource), owners.has({}));

const words = ["apple", "avocado", "banana", "blueberry", "cherry"];
const byLetter = Map.groupBy(words, (word) => word[0]);
console.log(byLetter.get("a"), byLetter.size);

class Lru {
  #max;
  #map = new Map();
  constructor(max) {
    this.#max = max;
  }
  get(key) {
    if (!this.#map.has(key)) return undefined;
    const value = this.#map.get(key);
    this.#map.delete(key);
    this.#map.set(key, value);
    return value;
  }
  set(key, value) {
    this.#map.delete(key);
    this.#map.set(key, value);
    if (this.#map.size > this.#max) this.#map.delete(this.#map.keys().next().value);
  }
  keys() {
    return [...this.#map.keys()];
  }
}
const cache = new Lru(2);
cache.set("a", 1);
cache.set("b", 2);
cache.get("a");
cache.set("c", 3);
console.log(cache.keys());`,
        output: `1 2
object key undefined nan
[ [ 'b', 99 ], [ 'a', 2 ] ]
0 1
[ 1, 2, 3, 4, 5 ] [ 3, 4 ] [ 1, 2 ] [ 1, 2, 5 ]
true misp
asha false
[ 'apple', 'avocado' ] 3
[ 'a', 'c' ]`,
        notes: [
          "The object collapses `1` and `\"1\"` into one key; the Map keeps two entries.",
          "Updating an existing Map key does **not** move it: `b` stays first. The LRU class moves it deliberately with delete and set.",
          "Assigning `unsafe[\"__proto__\"]` changes the object's prototype instead of creating a key, so `Object.keys` is empty; the Map stores it normally.",
        ],
      },
      challenges: [
        {
          id: "unique-visitors",
          title: "Count unique and repeat visitors",
          task: "From the visit log, print how many **unique** users visited, then the users who visited **more than once** (in order of their first visit), and finally the user with the most visits (use a `Map` for counts and a `Set` for uniqueness).",
          starter: `const visits = ["asha", "ravi", "asha", "meera", "ravi", "asha", "dev"];

console.log(visits.length); // TODO: unique count
console.log([]);            // TODO: users with more than one visit, first-visit order
console.log("asha");        // TODO: the most frequent user`,
          expected: `4
[ 'asha', 'ravi' ]
asha`,
          hints: [
            "`new Set(visits).size` is the unique count.",
            "Build `const counts = new Map()` with `counts.set(user, (counts.get(user) ?? 0) + 1)`; a Map iterates in first-insertion order.",
            "`[...counts].filter(([, n]) => n > 1).map(([user]) => user)`, and for the maximum `[...counts].reduce(...)` or sort descending.",
          ],
          solution: `const visits = ["asha", "ravi", "asha", "meera", "ravi", "asha", "dev"];

console.log(new Set(visits).size);

const counts = new Map();
for (const user of visits) {
  counts.set(user, (counts.get(user) ?? 0) + 1);
}

console.log([...counts].filter(([, count]) => count > 1).map(([user]) => user));
const [topUser] = [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best));
console.log(topUser);`,
          explain: "The Map doubles as the uniqueness check (its keys are the unique users) and keeps first-seen order for free. A Set alone cannot count, and a plain object would put numeric-looking IDs first and trip over keys like `\"constructor\"`.",
        },
        {
          id: "set-algebra",
          title: "Set algebra helpers",
          task: "Export `union(a, b)`, `intersection(a, b)`, `difference(a, b)` (items in a but not b) and `symmetricDifference(a, b)`. Inputs are any iterables; outputs are new `Set`s and the inputs must not change. Implement them yourself (do not call the built-in Set methods). Make the tests pass.",
          check: "test",
          starter: `export const union = (a, b) => new Set();
export const intersection = (a, b) => new Set();
export const difference = (a, b) => new Set();
export const symmetricDifference = (a, b) => new Set();`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { union, intersection, difference, symmetricDifference } from "./main.js";

const a = [1, 2, 3, 4];
const b = new Set([3, 4, 5]);

test("union", () => {
  assert.deepEqual(union(a, b), new Set([1, 2, 3, 4, 5]));
});

test("intersection", () => {
  assert.deepEqual(intersection(a, b), new Set([3, 4]));
});

test("difference is not symmetric", () => {
  assert.deepEqual(difference(a, b), new Set([1, 2]));
  assert.deepEqual(difference(b, a), new Set([5]));
});

test("symmetricDifference", () => {
  assert.deepEqual(symmetricDifference(a, b), new Set([1, 2, 5]));
});

test("duplicates in the input collapse and inputs are untouched", () => {
  const left = new Set([1, 1, 2]);
  const right = [2, 2, 3];
  assert.deepEqual(union(left, right), new Set([1, 2, 3]));
  assert.deepEqual([...left], [1, 2]);
  assert.deepEqual(right, [2, 2, 3]);
});

test("works with empty inputs", () => {
  assert.deepEqual(intersection([], [1]), new Set());
  assert.deepEqual(union([], []), new Set());
});`,
          hints: [
            "Convert both inputs to Sets first: `const sa = new Set(a), sb = new Set(b);` so lookups are O(1).",
            "`union` is `new Set([...sa, ...sb])`; `intersection` filters `sa` by `sb.has`.",
            "`symmetricDifference` is the union of both differences.",
          ],
          solution: `export const union = (a, b) => new Set([...a, ...b]);

export const intersection = (a, b) => {
  const other = new Set(b);
  return new Set([...a].filter((item) => other.has(item)));
};

export const difference = (a, b) => {
  const other = new Set(b);
  return new Set([...a].filter((item) => !other.has(item)));
};

export const symmetricDifference = (a, b) => union(difference(a, b), difference(b, a));`,
          explain: "Turning one side into a Set makes each lookup constant time, so the helpers are O(n + m) instead of the O(n × m) you get with `includes` on arrays. Node 22+ ships these as `Set.prototype.union` and friends; know both, since some environments (older Node, some browsers) lack them.",
        },
        {
          id: "group-anagrams",
          title: "Group the anagrams",
          task: "Export `groupAnagrams(words)` returning an array of groups (arrays of words that are anagrams of each other). Groups must appear in the order their first word appears, and words keep their input order inside a group. Use a `Map` keyed by the sorted letters. Make the tests pass.",
          check: "test",
          starter: `export function groupAnagrams(words) {
  return words.map((word) => [word]); // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { groupAnagrams } from "./main.js";

test("groups anagrams in first-seen order", () => {
  assert.deepEqual(
    groupAnagrams(["eat", "tea", "tan", "ate", "nat", "bat"]),
    [["eat", "tea", "ate"], ["tan", "nat"], ["bat"]]
  );
});

test("no anagrams means singleton groups", () => {
  assert.deepEqual(groupAnagrams(["a", "b"]), [["a"], ["b"]]);
});

test("empty input and repeated words", () => {
  assert.deepEqual(groupAnagrams([]), []);
  assert.deepEqual(groupAnagrams(["abc", "abc"]), [["abc", "abc"]]);
});

test("is case sensitive and keeps the empty string", () => {
  assert.deepEqual(groupAnagrams(["", "", "Ab", "ba"]), [["", ""], ["Ab"], ["ba"]]);
});`,
          hints: [
            "The key for a word is `[...word].sort().join(\"\")`.",
            "`Map.groupBy(words, keyFn)` does the grouping; `[...result.values()]` gives the groups in first-seen order.",
          ],
          solution: `export function groupAnagrams(words) {
  const groups = Map.groupBy(words, (word) => [...word].sort().join(""));
  return [...groups.values()];
}`,
          explain: "Anagrams share the same sorted letters, so that string is the canonical key. A Map keeps groups in first-insertion order, which a plain object would not guarantee for keys that look like integers (try the word list `[\"1\", \"01\"]` keys). Cost is O(n · k log k) for n words of length k.",
        },
        {
          id: "lru-cache",
          title: "LRU cache",
          task: "Export class `LRUCache` with a `capacity` passed to the constructor, `get(key)` (returns `undefined` for a missing key and marks a hit as most recently used), `set(key, value)` (updates or inserts; when the size exceeds the capacity the **least recently used** entry is evicted), `has(key)` (does **not** change recency) and a getter `size`. Both operations should be O(1). Make the tests pass.",
          check: "test",
          starter: `export class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
  }
  // TODO: get, set, has, size
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { LRUCache } from "./main.js";

test("stores and retrieves values", () => {
  const cache = new LRUCache(2);
  cache.set("a", 1);
  cache.set("b", 2);
  assert.equal(cache.get("a"), 1);
  assert.equal(cache.get("zzz"), undefined);
  assert.equal(cache.size, 2);
});

test("evicts the least recently used entry", () => {
  const cache = new LRUCache(2);
  cache.set("a", 1);
  cache.set("b", 2);
  cache.set("c", 3);
  assert.equal(cache.has("a"), false);
  assert.equal(cache.has("b"), true);
  assert.equal(cache.has("c"), true);
});

test("get refreshes recency", () => {
  const cache = new LRUCache(2);
  cache.set("a", 1);
  cache.set("b", 2);
  cache.get("a");
  cache.set("c", 3);
  assert.equal(cache.has("a"), true);
  assert.equal(cache.has("b"), false);
});

test("set on an existing key updates the value and refreshes it", () => {
  const cache = new LRUCache(2);
  cache.set("a", 1);
  cache.set("b", 2);
  cache.set("a", 10);
  cache.set("c", 3);
  assert.equal(cache.get("a"), 10);
  assert.equal(cache.has("b"), false);
  assert.equal(cache.size, 2);
});

test("has does not refresh recency", () => {
  const cache = new LRUCache(2);
  cache.set("a", 1);
  cache.set("b", 2);
  cache.has("a");
  cache.set("c", 3);
  assert.equal(cache.has("a"), false);
});

test("falsy values are cached and capacity 1 works", () => {
  const cache = new LRUCache(1);
  cache.set("zero", 0);
  assert.equal(cache.get("zero"), 0);
  cache.set("other", 1);
  assert.equal(cache.size, 1);
  assert.equal(cache.has("zero"), false);
});`,
          hints: [
            "Use a private `Map`. Its first key is always the least recently used if you keep the order fresh.",
            "To mark a key as recently used: read the value, `delete` the key, `set` it again (it goes to the end).",
            "After inserting, if `size > capacity` delete `this.#map.keys().next().value`.",
          ],
          solution: `export class LRUCache {
  #map = new Map();

  constructor(capacity) {
    this.capacity = capacity;
  }

  get size() {
    return this.#map.size;
  }

  has(key) {
    return this.#map.has(key);
  }

  get(key) {
    if (!this.#map.has(key)) return undefined;
    const value = this.#map.get(key);
    this.#map.delete(key);
    this.#map.set(key, value);
    return value;
  }

  set(key, value) {
    this.#map.delete(key);
    this.#map.set(key, value);
    if (this.#map.size > this.capacity) {
      this.#map.delete(this.#map.keys().next().value);
    }
  }
}`,
          explain: "Delete-then-set moves an entry to the end of the Map's insertion order, so the front is always the eviction candidate and everything is O(1). The classical answer is a hash map plus a doubly linked list; in JavaScript the Map's ordering gives you that for free. Check `has` rather than the value so cached `0` or `undefined` still count as hits.",
        },
      ],
      interview: [
        {
          q: "When would you use a `Map` instead of a plain object?",
          a: "When keys are not known in advance or are not strings (objects, numbers), when insertion order matters, when you add and remove entries often, when you need `size` cheaply, or when keys come from users (no `__proto__` or `constructor` collisions). Plain objects remain best for fixed-shape records and JSON.",
        },
        {
          q: "What is the difference between `Map` and `WeakMap`?",
          a: "WeakMap keys must be objects and are held weakly, so an entry disappears when the key is otherwise unreachable. It cannot be iterated and has no `size`. Use it to associate private data or caches with objects without preventing their garbage collection.",
        },
        {
          q: "How would you implement an LRU cache in JavaScript?",
          a: "Use a Map as both the store and the recency list: on every hit delete and re-insert the key so it moves to the end, and when the size exceeds the capacity delete the first key (`map.keys().next().value`). All operations are O(1).",
        },
      ],
    },
    {
      id: "iterators-generators",
      title: "Iterators & generators",
      summary: "The iteration protocols behind for…of and spread, generators, lazy sequences, two-way communication and state machines.",
      minutes: 35,
      theory: [
        {
          type: "p",
          text: "`for…of`, spread (`[...x]`), destructuring (`const [a, b] = x`), `Array.from`, `new Map(x)` and `Promise.all(x)` all consume **iterables**. Two small protocols make that work, and understanding them lets you build lazy sequences, custom collections and even coroutines.",
        },
        {
          type: "list",
          items: [
            "An **iterator** is an object with a `next()` method that returns `{ value, done }`. When `done` is `true` the sequence is finished.",
            "An **iterable** is an object with a `[Symbol.iterator]()` method that returns an iterator. Arrays, strings, Maps, Sets, `arguments`, NodeLists and generator objects are iterable; plain objects are not (use `Object.entries(obj)`).",
          ],
        },
        {
          type: "code",
          label: "Doing by hand what for…of does",
          code: `const it = [10, 20][Symbol.iterator]();
it.next();   // { value: 10, done: false }
it.next();   // { value: 20, done: false }
it.next();   // { value: undefined, done: true }

// A custom iterable
const range = {
  from: 1, to: 3,
  [Symbol.iterator]() {
    let current = this.from;
    const last = this.to;
    return { next: () => (current <= last ? { value: current++, done: false } : { value: undefined, done: true }) };
  },
};
[...range];   // [1, 2, 3]`,
        },
        { type: "h", text: "Generators" },
        {
          type: "p",
          text: "A **generator function** (`function*`) returns a generator object that is both an iterator and an iterable. Execution **pauses at every `yield`** and resumes on the next `next()`, keeping all local variables. That makes the iterator protocol trivial to write and gives you **lazy** evaluation: values are produced on demand, so infinite sequences are fine as long as the consumer stops.",
        },
        {
          type: "code",
          label: "Generator basics",
          code: `function* count(from) {
  let n = from;
  while (true) yield n++;        // infinite, lazy
}

function* take(iterable, limit) {
  if (limit <= 0) return;
  let i = 0;
  for (const item of iterable) {
    yield item;
    if (++i >= limit) return;    // return() on the source runs when we leave the loop
  }
}
[...take(count(5), 3)];          // [5, 6, 7]

function* flatten(tree) {
  for (const node of tree) {
    if (Array.isArray(node)) yield* flatten(node);   // delegate to another iterable
    else yield node;
  }
}`,
        },
        { type: "h", text: "Two-way communication and return" },
        {
          type: "p",
          text: "`next(value)` sends a value **into** the generator: it becomes the result of the paused `yield` expression. The first `next()` only runs the generator to its first `yield`, so its argument is ignored. `gen.return(v)` finishes it early (running `finally` blocks), and `gen.throw(err)` throws the error at the paused `yield`. A `return` statement sets the final value with `done: true`, which spread and `for…of` **do not include**.",
        },
        {
          type: "code",
          label: "A coroutine",
          code: `function* accumulator() {
  let total = 0;
  while (true) {
    const amount = yield total;    // yields the total out, receives the next amount in
    total += amount;
  }
}
const acc = accumulator();
acc.next();       // start: { value: 0, done: false }
acc.next(5);      // { value: 5, done: false }
acc.next(10);     // { value: 15, done: false }`,
        },
        { type: "h", text: "Iterator helpers and state machines" },
        {
          type: "p",
          text: "Modern Node (22+) adds **iterator helpers** on all iterators: `.map`, `.filter`, `.take`, `.drop`, `.flatMap`, `.reduce`, `.toArray`, `.some`, `.every`, `.find` and `.forEach`, plus `Iterator.from(iterable)`. They are lazy, unlike the array versions, so `count().filter(isEven).take(3).toArray()` works on an infinite source. Because a generator keeps its position between calls, it is also a compact **state machine**: each `yield` is a state, and the code between yields is the transition logic.",
        },
        {
          type: "warn",
          text: "Iterators are **single-use**: once a generator is exhausted, iterating it again yields nothing, and spreading it twice gives an empty array the second time. An iterable (something with `[Symbol.iterator]()` that returns a fresh iterator each time, like an array) can be iterated repeatedly. Also, `break` in a `for…of` calls the iterator's `return()`, which runs the generator's `finally` block, a good place for cleanup.",
        },
        {
          type: "tip",
          text: "The easiest way to make a class iterable is a generator method: `*[Symbol.iterator]() { for (const x of this.#items) yield x; }`.",
        },
      ],
      example: {
        title: "Manual iterator, generators, lazy take, two-way next and helpers",
        code: `const it = [10, 20][Symbol.iterator]();
console.log(JSON.stringify([it.next(), it.next(), it.next()]));

class Range {
  constructor(from, to) {
    this.from = from;
    this.to = to;
  }
  *[Symbol.iterator]() {
    for (let n = this.from; n <= this.to; n++) yield n;
  }
}
const range = new Range(1, 4);
console.log([...range], Math.max(...range), Array.from(range, (n) => n * n));
const [first, second] = range;
console.log(first, second, [...range].length);

function* naturals() {
  let n = 1;
  while (true) yield n++;
}
function* take(iterable, limit) {
  let taken = 0;
  if (limit <= 0) return;
  for (const item of iterable) {
    yield item;
    if (++taken >= limit) return;
  }
}
function* map(iterable, fn) {
  for (const item of iterable) yield fn(item);
}
console.log([...take(map(naturals(), (n) => n * n), 5)]);

function* flatten(tree) {
  for (const node of tree) {
    if (Array.isArray(node)) yield* flatten(node);
    else yield node;
  }
}
console.log([...flatten([1, [2, [3, 4]], 5])]);

function* accumulator() {
  let total = 0;
  while (true) {
    const amount = yield total;
    total += amount;
  }
}
const acc = accumulator();
acc.next();
console.log(acc.next(5).value, acc.next(10).value);

function* withCleanup() {
  try {
    yield "a";
    yield "b";
  } finally {
    console.log("cleanup ran");
  }
}
for (const item of withCleanup()) {
  console.log(item);
  break;
}

function* finite() {
  yield 1;
  return "done";
}
const finiteGen = finite();
console.log(JSON.stringify([finiteGen.next(), finiteGen.next(), finiteGen.next()]), [...finite()]);

console.log(naturals().filter((n) => n % 2 === 0).map((n) => n * 10).take(3).toArray());`,
        output: `[{"value":10,"done":false},{"value":20,"done":false},{"done":true}]
[ 1, 2, 3, 4 ] 4 [ 1, 4, 9, 16 ]
1 2 4
[ 1, 4, 9, 16, 25 ]
[ 1, 2, 3, 4, 5 ]
5 15
a
cleanup ran
[{"value":1,"done":false},{"value":"done","done":true},{"done":true}] [ 1 ]
[ 20, 40, 60 ]`,
        notes: [
          "The array iterator reports `done: true` with `value: undefined` after the last element, which `JSON.stringify` shows as a missing `value`.",
          "`take(map(naturals(), ...), 5)` pulls only five values through the whole pipeline; the infinite `naturals` is never exhausted.",
          "The `return \"done\"` value appears in the second `next()` result, but spread ignores it.",
          "The last line uses the built-in iterator helpers (Node 22+), all lazy.",
        ],
      },
      challenges: [
        {
          id: "range-generator",
          title: "A range generator",
          task: "Write the generator `range(start, end, step = 1)` that yields numbers from `start` up to but **not including** `end`. It must also count **down** when `step` is negative. Then print the results using spread and destructuring.",
          starter: `function* range(start, end, step = 1) {
  // TODO
}

console.log([...range(0, 5)]);
console.log([...range(0, 10, 3)]);
console.log([...range(5, 0, -2)]);
const [a, b, c] = range(100, 200, 50);
console.log(a, b, c);
console.log([...range(3, 3)].length);`,
          expected: `[ 0, 1, 2, 3, 4 ]
[ 0, 3, 6, 9 ]
[ 5, 3, 1 ]
100 150 undefined
0`,
          hints: [
            "Loop with `for (let n = start; ...; n += step) yield n;`.",
            "The loop condition depends on the direction: `step > 0 ? n < end : n > end`.",
          ],
          solution: `function* range(start, end, step = 1) {
  for (let n = start; step > 0 ? n < end : n > end; n += step) {
    yield n;
  }
}

console.log([...range(0, 5)]);
console.log([...range(0, 10, 3)]);
console.log([...range(5, 0, -2)]);
const [a, b, c] = range(100, 200, 50);
console.log(a, b, c);
console.log([...range(3, 3)].length);`,
          explain: "Nothing is computed until a consumer asks. Destructuring `[a, b, c]` pulls exactly three values and then calls `return()` on the generator, so the third value (`100, 150` and the end check) never runs further. A step of `0` would loop forever; real code should reject it.",
        },
        {
          id: "lazy-pipeline",
          title: "Lazy take, map and filter",
          task: "Export generator functions `take(iterable, n)`, `map(iterable, fn)` and `filter(iterable, predicate)`, plus `naturals()` yielding 1, 2, 3, … forever. They must be **lazy**: the tests prove that only the needed number of items is pulled from the source, and `take(source, 0)` pulls nothing. Make the tests pass.",
          check: "test",
          starter: `export function* naturals() {}

export function* take(iterable, n) {}

export function* map(iterable, fn) {}

export function* filter(iterable, predicate) {}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { naturals, take, map, filter } from "./main.js";

test("naturals is infinite and take stops it", () => {
  assert.deepEqual([...take(naturals(), 4)], [1, 2, 3, 4]);
});

test("map and filter compose lazily on an infinite source", () => {
  const evenSquares = filter(map(naturals(), (n) => n * n), (n) => n % 2 === 0);
  assert.deepEqual([...take(evenSquares, 3)], [4, 16, 36]);
});

test("take pulls only what it needs", () => {
  let pulled = 0;
  function* source() {
    while (true) {
      pulled++;
      yield pulled;
    }
  }
  assert.deepEqual([...take(source(), 3)], [1, 2, 3]);
  assert.equal(pulled, 3);
});

test("take(…, 0) does not touch the source", () => {
  let pulled = 0;
  function* source() { pulled++; yield 1; }
  assert.deepEqual([...take(source(), 0)], []);
  assert.equal(pulled, 0);
});

test("map passes plain values and works on arrays and strings", () => {
  assert.deepEqual([...map("abc", (c) => c.toUpperCase())], ["A", "B", "C"]);
  assert.deepEqual([...filter([1, 2, 3, 4], (n) => n > 2)], [3, 4]);
});

test("take closes the source early", () => {
  let closed = false;
  function* source() {
    try { yield 1; yield 2; yield 3; } finally { closed = true; }
  }
  [...take(source(), 1)];
  assert.equal(closed, true);
});`,
          hints: [
            "`naturals`: `let n = 1; while (true) yield n++;`",
            "In `take`, return immediately if `n <= 0`; otherwise count yielded items and `return` **right after** yielding the n-th, before asking the source for another.",
            "Leaving a `for…of` over the source (by `return`) automatically calls its `return()`, which triggers the `finally` block in the last test.",
          ],
          solution: `export function* naturals() {
  let n = 1;
  while (true) yield n++;
}

export function* take(iterable, n) {
  if (n <= 0) return;
  let taken = 0;
  for (const item of iterable) {
    yield item;
    taken++;
    if (taken >= n) return;
  }
}

export function* map(iterable, fn) {
  for (const item of iterable) yield fn(item);
}

export function* filter(iterable, predicate) {
  for (const item of iterable) {
    if (predicate(item)) yield item;
  }
}`,
          explain: "The order inside `take` is the subtle part: checking the count **after** the yield and returning at once means the source is never asked for an (n+1)th value. That keeps side effects, I/O and costs bounded. This generator pipeline is the same idea as Unix pipes and as the built-in iterator helpers (`Iterator.prototype.take` and friends).",
        },
        {
          id: "tree-traversal",
          title: "Iterate a tree with yield*",
          task: "Export class `Tree` (a binary search tree) with `insert(value)` (chainable, ignores duplicates) and make it **iterable in sorted order** with a generator method `*[Symbol.iterator]()` that uses `yield*` for the recursion. Also add a method `*reversed()` yielding in descending order. Make the tests pass.",
          check: "test",
          starter: `export class Tree {
  root = null;

  insert(value) {
    return this; // TODO
  }

  // TODO: *[Symbol.iterator]() and *reversed()
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { Tree } from "./main.js";

const build = (...values) => values.reduce((tree, value) => tree.insert(value), new Tree());

test("iterates in sorted order", () => {
  assert.deepEqual([...build(5, 3, 8, 1, 4, 9, 7)], [1, 3, 4, 5, 7, 8, 9]);
});

test("ignores duplicates", () => {
  assert.deepEqual([...build(2, 2, 1, 1, 3)], [1, 2, 3]);
});

test("empty tree iterates to nothing", () => {
  assert.deepEqual([...new Tree()], []);
});

test("reversed yields descending order", () => {
  assert.deepEqual([...build(5, 3, 8, 1).reversed()], [8, 5, 3, 1]);
});

test("works with for…of, destructuring and Math.min", () => {
  const tree = build(10, 5, 15);
  const [smallest, second] = tree;
  assert.equal(smallest, 5);
  assert.equal(second, 10);
  assert.equal(Math.min(...tree), 5);
  const seen = [];
  for (const value of tree) seen.push(value);
  assert.deepEqual(seen, [5, 10, 15]);
});

test("is iterable more than once", () => {
  const tree = build(2, 1);
  assert.deepEqual([...tree], [...tree]);
});`,
          hints: [
            "Represent a node as `{ value, left: null, right: null }` and write a private or module-level recursive insert.",
            "In-order traversal: left subtree, then the node, then the right subtree. Write a helper `function* walk(node)` and delegate with `yield* walk(node.left)`.",
            "`*[Symbol.iterator]() { yield* walk(this.root); }`. For `reversed` swap left and right.",
          ],
          solution: `function* walk(node) {
  if (!node) return;
  yield* walk(node.left);
  yield node.value;
  yield* walk(node.right);
}

function* walkReversed(node) {
  if (!node) return;
  yield* walkReversed(node.right);
  yield node.value;
  yield* walkReversed(node.left);
}

export class Tree {
  root = null;

  insert(value) {
    const node = { value, left: null, right: null };
    if (!this.root) {
      this.root = node;
      return this;
    }
    let current = this.root;
    while (true) {
      if (value === current.value) return this;
      const side = value < current.value ? "left" : "right";
      if (!current[side]) {
        current[side] = node;
        return this;
      }
      current = current[side];
    }
  }

  *[Symbol.iterator]() {
    yield* walk(this.root);
  }

  *reversed() {
    yield* walkReversed(this.root);
  }
}`,
          explain: "`yield*` hands control to another iterable and forwards each of its values, which turns the recursive definition of in-order traversal into three lines without building intermediate arrays. Each `[Symbol.iterator]()` call creates a new generator, so the tree can be iterated repeatedly, unlike a single generator object. Everything that consumes iterables (spread, `Math.min`, destructuring) now works on the tree.",
        },
        {
          id: "coroutines-machines",
          title: "A coroutine and a state machine",
          task: "Export two generator functions. `runningAverage()` is a two-way coroutine: the first `next()` starts it, and each later `next(number)` sends a number in and gets the **average of all numbers sent so far** back. `trafficLight()` is an infinite state machine yielding `\"green\"`, `\"yellow\"`, `\"red\"` forever, in that order, and `trafficLight([\"red\", \"green\"])` with a custom list of states cycles through those instead. Make the tests pass.",
          check: "test",
          starter: `export function* runningAverage() {
  // TODO
}

export function* trafficLight(states = ["green", "yellow", "red"]) {
  // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { runningAverage, trafficLight } from "./main.js";

test("runningAverage receives values through next()", () => {
  const avg = runningAverage();
  avg.next();
  assert.equal(avg.next(10).value, 10);
  assert.equal(avg.next(20).value, 15);
  assert.equal(avg.next(30).value, 20);
});

test("each coroutine keeps its own state", () => {
  const first = runningAverage();
  const second = runningAverage();
  first.next();
  second.next();
  first.next(100);
  assert.equal(second.next(2).value, 2);
});

test("runningAverage can be finished with return()", () => {
  const avg = runningAverage();
  avg.next();
  avg.next(4);
  assert.deepEqual(avg.return("bye"), { value: "bye", done: true });
  assert.deepEqual(avg.next(1), { value: undefined, done: true });
});

test("trafficLight cycles forever", () => {
  const light = trafficLight();
  const seen = Array.from({ length: 7 }, () => light.next().value);
  assert.deepEqual(seen, ["green", "yellow", "red", "green", "yellow", "red", "green"]);
});

test("trafficLight accepts custom states and each light is independent", () => {
  const a = trafficLight(["red", "green"]);
  const b = trafficLight(["red", "green"]);
  assert.equal(a.next().value, "red");
  assert.equal(a.next().value, "green");
  assert.equal(a.next().value, "red");
  assert.equal(b.next().value, "red");
});`,
          hints: [
            "Keep `sum` and `count` as local variables. Inside `while (true)`: `const value = yield average;` then update the totals. The first `yield` can hand out `undefined` or `0`.",
            "The value of the **first** `next(10)` in the test is the average after receiving 10, so the first `yield` must pause before any number is received.",
            "`trafficLight`: `while (true) { yield* states; }` delegates to the array each time round; or loop with an index.",
          ],
          solution: `export function* runningAverage() {
  let sum = 0;
  let count = 0;
  let average;
  while (true) {
    const value = yield average;
    sum += value;
    count++;
    average = sum / count;
  }
}

export function* trafficLight(states = ["green", "yellow", "red"]) {
  while (true) {
    yield* states;
  }
}`,
          explain: "In `runningAverage` the value of the `yield` **expression** is whatever the caller passed to `next(value)`, while the value **after** `yield` is what the caller receives. The first `next()` only runs up to the first `yield`, so its argument is lost, which is why every coroutine needs a \"priming\" call. `trafficLight` is the smallest possible state machine: the position in the generator is the state, and no variable is needed to remember it. An infinite `while (true)` is safe because the consumer decides when to stop.",
        },
      ],
      interview: [
        {
          q: "What is the difference between an iterator and an iterable?",
          a: "An iterator has a `next()` method returning `{ value, done }`. An iterable has a `[Symbol.iterator]()` method that returns an iterator. `for…of`, spread and destructuring consume iterables. Generator objects are both; arrays are iterable but are not iterators themselves.",
        },
        {
          q: "What are generators good for?",
          a: "Lazy sequences (including infinite ones), custom iterables with minimal code, tree traversals with `yield*`, pausable computations and state machines, and two-way coroutines via `next(value)`. async generators (`async function*` with `for await`) apply the same idea to streams of asynchronous data such as paginated APIs.",
        },
        {
          q: "What happens when you `break` out of a `for…of` over a generator?",
          a: "The loop calls the iterator's `return()`, which finishes the generator and runs its pending `finally` blocks. That is how cleanup (closing files, releasing locks) works for early exits. Spread and destructuring close the iterator in the same way when they stop early.",
        },
      ],
    },
  ],
};

export default level;
