// JavaScript · Level 1 — Basics. Schema: see src/data/practice/index.js.
// Code runs with plain Node as ES modules (main.js, and main.test.js for check "test").
const level = {
  id: "js-basics",
  title: "Basics",
  summary: "Values, types, scope, functions, control flow, strings and arrays.",
  lessons: [
    {
      id: "values-types",
      title: "Values, types & equality",
      summary: "The eight types, how JavaScript converts between them, and the equality traps that fail interviews.",
      minutes: 25,
      theory: [
        { type: "p", text: "JavaScript has **seven primitive types**: `string`, `number`, `bigint`, `boolean`, `undefined`, `null` and `symbol`. Everything else is an **object** (arrays, functions, dates, maps…). Primitives are immutable and compared by value; objects are compared by reference." },
        { type: "code", label: "typeof, and its famous bug", code: "typeof 42            // \"number\"\ntypeof \"hi\"          // \"string\"\ntypeof undefined     // \"undefined\"\ntypeof 10n           // \"bigint\"\ntypeof {}            // \"object\"\ntypeof []            // \"object\"   (arrays are objects)\ntypeof null          // \"object\"   (a bug from 1995 that can never be fixed)\ntypeof (() => {})    // \"function\"" },
        { type: "h", text: "Numbers are floating point" },
        { type: "p", text: "Every `number` is a 64-bit float, so `0.1 + 0.2` is `0.30000000000000004`. That is not a JavaScript bug; it is how binary floating point works in every language. **Never use floats for money.** Keep amounts as integers in the smallest unit (paise or cents) and format them only for display. `Number.MAX_SAFE_INTEGER` is 2^53 - 1; beyond it, use `bigint`." },
        { type: "h", text: "Equality: == vs ===" },
        { type: "list", items: [
          "`===` (strict) compares type and value, with no conversion. Use it by default.",
          "`==` (loose) converts types first, using rules that are easy to misremember: `1 == \"1\"` is true, `null == undefined` is true, `null == 0` is false.",
          "`NaN` is the only value not equal to itself, so `NaN === NaN` is **false**. Test for it with `Number.isNaN(x)`.",
          "`Object.is(a, b)` is like `===` except that `Object.is(NaN, NaN)` is true and `Object.is(0, -0)` is false.",
        ] },
        { type: "warn", text: "The global `isNaN(\"hello\")` converts its argument to a number first and returns **true** for any non-numeric string. Use `Number.isNaN`, which only returns true for the actual value `NaN`." },
        { type: "h", text: "Truthy and falsy" },
        { type: "p", text: "In a condition, exactly **eight values are falsy**: `false`, `0`, `-0`, `0n`, `\"\"`, `null`, `undefined` and `NaN`. Everything else is truthy, including `\"0\"`, `\"false\"`, `[]` and `{}`, which surprises people coming from other languages." },
        { type: "tip", text: "`+` is the odd one out: with a string on either side it concatenates (`\"5\" + 1` is `\"51\"`), while `-`, `*` and `/` always convert to numbers (`\"5\" - 1` is `4`). When you see a conversion bug, look for a `+`." },
      ],
      example: {
        title: "typeof, floats and equality",
        code: `console.log(typeof 42, typeof "hi", typeof null, typeof undefined, typeof {}, typeof (() => {}));
console.log(0.1 + 0.2 === 0.3);
console.log(0.1 + 0.2);
console.log("5" + 1, "5" - 1);
console.log(1 == "1", 1 === "1", null == undefined, null === undefined);
console.log(NaN === NaN, Number.isNaN(NaN), Object.is(NaN, NaN));`,
        output: `number string object undefined object function
false
0.30000000000000004
51 4
true false true false
false true true`,
        notes: [
          "`console.log` with several arguments prints them separated by spaces.",
          "Line 4 shows both faces of `+`: concatenation for `\"5\" + 1`, numeric subtraction for `\"5\" - 1`.",
        ],
      },
      challenges: [
        {
          id: "type-report",
          title: "A type function that tells the truth",
          task: "Write `describe(value)` that returns the type name as a string, but unlike `typeof` it returns `\"null\"` for `null` and `\"array\"` for arrays. The loop prints one line per sample.",
          starter: `function describe(value) {
  return typeof value; // TODO: handle null and arrays
}

const samples = [42, "hi", null, undefined, [1, 2], { a: 1 }, () => {}, 10n, true];
for (const sample of samples) {
  console.log(describe(sample));
}`,
          expected: `number
string
null
undefined
array
object
function
bigint
boolean`,
          hints: [
            "`typeof null` is `\"object\"`, so check `value === null` before falling back to `typeof`.",
            "`Array.isArray(value)` is the reliable array test.",
          ],
          solution: `function describe(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

const samples = [42, "hi", null, undefined, [1, 2], { a: 1 }, () => {}, 10n, true];
for (const sample of samples) {
  console.log(describe(sample));
}`,
          explain: "The special cases come first, then `typeof` handles everything else. Use `Array.isArray` rather than `instanceof Array`, which fails for arrays created in another realm (an iframe or a `vm` context).",
        },
        {
          id: "money-in-paise",
          title: "Format money without floats",
          task: "Prices arrive as integer paise. Finish `toRupees(paise)` so it returns a string with exactly two decimals (`2750` → `\"27.50\"`, `5` → `\"0.05\"`) without dividing by 100. Print the total in paise, then in rupees, then convert 5 paise.",
          starter: `const toRupees = (paise) => String(paise / 100); // TODO: always two decimals

const cart = [1999, 501, 250];
const totalPaise = cart.reduce((sum, item) => sum + item, 0);
console.log(totalPaise);
console.log(toRupees(totalPaise));
console.log(toRupees(5));`,
          expected: `2750
27.50
0.05`,
          hints: [
            "Whole rupees are `Math.floor(paise / 100)`; the remaining paise are `paise % 100`.",
            "`String(n).padStart(2, \"0\")` turns 5 into \"05\".",
          ],
          solution: `const toRupees = (paise) => Math.floor(paise / 100) + "." + String(paise % 100).padStart(2, "0");

const cart = [1999, 501, 250];
const totalPaise = cart.reduce((sum, item) => sum + item, 0);
console.log(totalPaise);
console.log(toRupees(totalPaise));
console.log(toRupees(5));`,
          explain: "Integer arithmetic is exact, so the sums never drift. `String(2750 / 100)` is `\"27.5\"` (it drops the trailing zero), which is why the starter looks right for some amounts and wrong for others. Real code would also handle negative amounts.",
        },
        {
          id: "truthy-filter",
          title: "Count the falsy values",
          task: "The array holds twelve tricky values. Print how many are falsy, then print `Boolean(value)` for each value, joined by commas. Do not use `==`.",
          starter: `const values = [0, "0", "", " ", null, undefined, NaN, [], {}, false, -0, 0n];

const falsyCount = values.filter((value) => value === false).length; // TODO
console.log(falsyCount);
console.log(values.map((value) => value).join(",")); // TODO`,
          expected: `8
false,true,false,true,false,false,false,true,true,false,false,false`,
          hints: [
            "A value is falsy when `!value` is true, so `filter((value) => !value)` counts them.",
            "`Boolean(value)` converts to `true` or `false`; the second line should map to that.",
          ],
          solution: `const values = [0, "0", "", " ", null, undefined, NaN, [], {}, false, -0, 0n];

const falsyCount = values.filter((value) => !value).length;
console.log(falsyCount);
console.log(values.map((value) => Boolean(value)).join(","));`,
          explain: "Eight of the twelve are falsy: `0`, `\"\"`, `null`, `undefined`, `NaN`, `false`, `-0` and `0n`. The traps are `\"0\"`, `\" \"`, `[]` and `{}`, which are all truthy.",
        },
        {
          id: "same-value",
          title: "Implement Object.is semantics",
          task: "Export `isSameValue(a, b)` from `main.js` so that `NaN` equals `NaN` and `0` is **not** the same value as `-0`; everything else behaves like `===`. Don't call `Object.is` in your answer; build the rule yourself, then compare. Make the tests in `main.test.js` pass.",
          check: "test",
          starter: `export function isSameValue(a, b) {
  return a === b; // TODO: NaN and -0 need special handling
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { isSameValue } from "./main.js";

test("regular values behave like ===", () => {
  assert.equal(isSameValue(1, 1), true);
  assert.equal(isSameValue("a", "b"), false);
  assert.equal(isSameValue(null, undefined), false);
});

test("NaN is the same value as NaN", () => {
  assert.equal(isSameValue(NaN, NaN), true);
});

test("+0 and -0 are different values", () => {
  assert.equal(isSameValue(0, -0), false);
  assert.equal(isSameValue(-0, -0), true);
});`,
          hints: [
            "`a !== a` is true only when `a` is `NaN`, so two NaNs are the same value when both are not equal to themselves.",
            "`1 / 0` is `Infinity` and `1 / -0` is `-Infinity`, which is a way to tell the two zeros apart.",
          ],
          solution: `export function isSameValue(a, b) {
  if (a !== a && b !== b) return true;
  if (a === 0 && b === 0) return 1 / a === 1 / b;
  return a === b;
}`,
          explain: "`===` is right for everything except two cases, so handle them first. The zero case works because dividing 1 by +0 gives +Infinity and by -0 gives -Infinity. In real code, call `Object.is`; the point here is to see what it does.",
        },
      ],
      interview: [
        { q: "Why is `0.1 + 0.2 !== 0.3` in JavaScript, and how do you handle money?", a: "Numbers are IEEE 754 doubles, and 0.1 and 0.2 have no exact binary representation, so the sum is slightly off. For money, store integers in the smallest unit (paise or cents) or use a decimal library, and only format for display." },
        { q: "What is the difference between `==` and `===`, and when would you use `==`?", a: "`===` compares type and value. `==` converts types first using the abstract equality rules. The one common, deliberate use is `x == null`, which is true for both `null` and `undefined`." },
        { q: "Why does `typeof null` return \"object\"?", a: "It is a bug from the first JavaScript implementation, where values were tagged by type bits and null's all-zero pointer matched the object tag. Fixing it would break existing code, so it stayed." },
      ],
    },
    {
      id: "variables-scope",
      title: "Variables, scope & hoisting",
      summary: "let, const and var, block versus function scope, the temporal dead zone and the loop bug that every interviewer knows.",
      minutes: 25,
      theory: [
        {
          type: "p",
          text: "JavaScript has three ways to declare a variable. **Use `const` by default**, `let` when you must reassign, and avoid `var` in new code. The differences are about **scope** (where the name is visible), **hoisting** (what happens before the declaration line runs) and **reassignment**.",
        },
        {
          type: "code",
          label: "The three declarations",
          code: `var a = 1;    // function-scoped, hoisted and initialised to undefined, can be redeclared
let b = 2;    // block-scoped, hoisted but uninitialised (TDZ), can be reassigned
const c = 3;  // block-scoped, TDZ, cannot be reassigned, must be initialised

var a = 10;   // fine: redeclaring a var is allowed
// let b = 5; // SyntaxError: Identifier 'b' has already been declared`,
        },
        { type: "h", text: "Block scope versus function scope" },
        {
          type: "p",
          text: "A **block** is anything between curly braces: an `if`, a `for`, a bare `{ }`. `let` and `const` stay inside the block. `var` ignores blocks and is visible in the whole **function** (or the whole module when declared at the top level).",
        },
        {
          type: "code",
          label: "var leaks out of blocks",
          code: `function demo() {
  if (true) {
    var leaked = "visible in the whole function";
    let contained = "visible only in this block";
  }
  console.log(leaked);      // works
  console.log(contained);   // ReferenceError: contained is not defined
}`,
        },
        { type: "h", text: "Hoisting and the temporal dead zone" },
        {
          type: "p",
          text: "Every declaration is **hoisted**: the engine registers the name when it enters the scope. A `var` is also initialised to `undefined`, so reading it early gives `undefined`. A `let` or `const` stays **uninitialised** until its declaration line runs, and any access before that throws a `ReferenceError`. The stretch between the start of the scope and the declaration is the **temporal dead zone (TDZ)**. Function declarations are hoisted completely, body included, so you can call them before they appear.",
        },
        {
          type: "warn",
          text: "The TDZ also catches `typeof`. `typeof undeclaredName` is safely `\"undefined\"`, but `typeof x` before `let x` in the same scope **throws**. Interviewers use this to check whether you know that `let` is hoisted at all.",
        },
        { type: "h", text: "const protects the binding, not the value" },
        {
          type: "p",
          text: "`const` means the **name cannot be pointed at something else**. It does not make the value immutable. A `const` object or array can still be mutated, because the variable holds a reference. Use `Object.freeze` (shallow) when you need the contents locked too.",
        },
        {
          type: "code",
          label: "const with objects",
          code: `const user = { name: "Asha" };
user.name = "Ravi";        // fine: mutating the object
user = { name: "Meera" };  // TypeError: Assignment to constant variable.

const frozen = Object.freeze({ tags: ["a"] });
frozen.name = "x";         // silently ignored in sloppy mode, TypeError in strict mode
frozen.tags.push("b");     // works: freeze is shallow`,
        },
        { type: "h", text: "Shadowing, globals and strict mode" },
        {
          type: "list",
          items: [
            "**Shadowing**: an inner scope can declare a name that already exists outside. The inner one hides the outer one inside that scope only. It is legal, but it hides bugs, so linters flag it.",
            "**`globalThis`** is the global object in every environment (`window` in browsers, `global` in older Node). A top-level `var` in a **script** becomes a property of it; in an **ES module** (what you run here) top-level variables are module-scoped and never touch `globalThis`.",
            "**Strict mode** (`\"use strict\"`, and always on inside ES modules and classes) turns silent mistakes into errors: assigning to an undeclared variable throws instead of creating a global, writes to frozen or read-only properties throw, and `this` in a plain function call is `undefined` instead of the global object.",
          ],
        },
        { type: "h", text: "The classic loop bug" },
        {
          type: "p",
          text: "With `var`, a `for` loop has **one** shared variable for all iterations. Callbacks that run later (timers, event handlers) all see its final value. With `let`, the loop creates a **fresh binding per iteration**, so each callback sees its own copy.",
        },
        {
          type: "tip",
          text: "Before `let` existed, the fix was an IIFE per iteration (`(function (j) { ... })(i)`) to copy the value into a new function scope. If an interviewer asks \"how did people fix this before ES6\", that is the answer.",
        },
      ],
      example: {
        title: "Hoisting, the TDZ and const objects",
        code: `console.log(typeof early, early);   // var is hoisted and initialised
var early = 1;

try {
  console.log(late);
} catch (error) {
  console.log(error.name + ": " + error.message);
}
let late = 2;

const settings = { retries: 3 };
settings.retries = 5;               // mutation is allowed
try {
  settings = {};
} catch (error) {
  console.log(error.name);
}
console.log(settings.retries);

{
  let inner = "block";
  var outer = "function";
}
console.log(typeof inner, outer);
console.log(globalThis.outer);      // module-level var does not become global`,
        output: `undefined undefined
ReferenceError: Cannot access 'late' before initialization
TypeError
5
undefined function
undefined`,
        notes: [
          "The first line prints `undefined` for the value, not an error: `var` is hoisted and initialised.",
          "The error message names the variable, which is handy when you debug a TDZ problem.",
          "In a browser classic script (not a module) the last line would print `function`, because top-level `var` there becomes a global property.",
        ],
      },
      challenges: [
        {
          id: "loop-timers",
          title: "Fix the loop that always prints 3",
          task: "The program should print `loop done` first and then `tick 0`, `tick 1`, `tick 2` (the timers fire after the loop). Today it prints `tick 3` three times. Fix it by changing the declaration only.",
          starter: `for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log("tick " + i), 0);
}
console.log("loop done");`,
          expected: `loop done
tick 0
tick 1
tick 2`,
          hints: [
            "All three callbacks share the single `var i`, which is `3` by the time they run.",
            "`let` in a `for` header creates a new binding for each iteration.",
          ],
          solution: `for (let i = 0; i < 3; i++) {
  setTimeout(() => console.log("tick " + i), 0);
}
console.log("loop done");`,
          explain: "The timers are queued and run after the synchronous code, hence `loop done` comes first. With `let` each iteration gets its own `i`, captured by that iteration's callback. The pre-ES6 fix was wrapping the body in an IIFE that takes `i` as a parameter.",
        },
        {
          id: "declare-and-shadow",
          title: "Undeclared variable and an accidental shadow",
          task: "`summarize` crashes (ES modules are strict, so assigning to an undeclared name throws) and, once that is fixed, it would report the wrong label because of a shadowed variable. Fix both so the program prints `low:9` and then `high:17`.",
          starter: `function summarize(scores) {
  for (const score of scores) {
    total += score;
  }
  let label = "low";
  if (total > 10) {
    let label = "high";
  }
  return label + ":" + total;
}

console.log(summarize([4, 5]));
console.log(summarize([8, 9]));`,
          expected: `low:9
high:17`,
          hints: [
            "The first problem is a ReferenceError: declare `total` with `let` and initialise it to `0` before the loop.",
            "The inner `let label` creates a **new** variable that disappears at the closing brace. Assign to the outer one instead.",
          ],
          solution: `function summarize(scores) {
  let total = 0;
  for (const score of scores) {
    total += score;
  }
  let label = "low";
  if (total > 10) {
    label = "high";
  }
  return label + ":" + total;
}

console.log(summarize([4, 5]));
console.log(summarize([8, 9]));`,
          explain: "In a sloppy-mode script the first bug would silently create a global `total` shared by every call, so the second call would start from 9. Strict mode makes it loud. The second bug is shadowing: declaring `label` again inside the block hides the outer one, so the assignment is lost when the block ends.",
        },
        {
          id: "deep-freeze",
          title: "A const that is actually constant",
          task: "Export `deepFreeze(value)` from `main.js`. It must freeze the object **and every nested object or array**, return the same object, and leave primitives alone. Mutating anything inside a frozen structure must throw a `TypeError` (ES modules are strict). Make the tests pass.",
          check: "test",
          starter: `export function deepFreeze(value) {
  return Object.freeze(value); // TODO: this is shallow
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { deepFreeze } from "./main.js";

test("returns the same object and freezes the top level", () => {
  const config = { name: "app" };
  assert.equal(deepFreeze(config), config);
  assert.throws(() => { config.name = "other"; }, TypeError);
});

test("freezes nested objects and arrays", () => {
  const config = deepFreeze({ db: { host: "localhost", ports: [5432, 5433] } });
  assert.throws(() => { config.db.host = "remote"; }, TypeError);
  assert.throws(() => config.db.ports.push(1), TypeError);
});

test("primitives and null pass through", () => {
  assert.equal(deepFreeze(5), 5);
  assert.equal(deepFreeze(null), null);
});

test("handles circular references", () => {
  const node = { name: "a" };
  node.self = node;
  deepFreeze(node);
  assert.equal(Object.isFrozen(node.self), true);
});`,
          hints: [
            "Recurse over `Object.values(value)` and call `deepFreeze` on each property that is an object.",
            "Anything that is not an object, or is `null`, should be returned unchanged.",
            "For circular data, freeze the object **before** recursing and skip values that are already frozen.",
          ],
          solution: `export function deepFreeze(value) {
  if (value === null || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) {
    deepFreeze(child);
  }
  return value;
}`,
          explain: "`Object.freeze` is shallow, exactly like `const` only protects the binding. Freezing first and checking `Object.isFrozen` is what makes cycles terminate. In production you would usually prefer immutable update patterns over deep freezing at runtime, but you will be asked how it works.",
        },
        {
          id: "private-registry",
          title: "Stop leaking state to globalThis",
          task: "`createRegistry()` stores its items on `globalThis`, so two registries share data and pollute the global object. Rewrite it so each registry keeps its items in a variable local to the call. `add(item)` returns the new size, `list()` returns a copy. Make the tests pass.",
          check: "test",
          starter: `export function createRegistry() {
  globalThis.items = [];
  return {
    add(item) {
      globalThis.items.push(item);
      return globalThis.items.length;
    },
    list() {
      return [...globalThis.items];
    },
  };
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { createRegistry } from "./main.js";

test("add returns the new size and list returns the items", () => {
  const registry = createRegistry();
  assert.equal(registry.add("a"), 1);
  assert.equal(registry.add("b"), 2);
  assert.deepEqual(registry.list(), ["a", "b"]);
});

test("registries are independent", () => {
  const first = createRegistry();
  const second = createRegistry();
  first.add("x");
  assert.deepEqual(second.list(), []);
});

test("list returns a copy", () => {
  const registry = createRegistry();
  registry.add("a");
  registry.list().push("hacked");
  assert.deepEqual(registry.list(), ["a"]);
});

test("nothing is added to globalThis", () => {
  createRegistry().add("a");
  assert.equal("items" in globalThis, false);
});`,
          hints: [
            "Declare `const items = [];` inside `createRegistry`, above the `return`.",
            "The returned methods close over `items`, so it stays private and per call.",
          ],
          solution: `export function createRegistry() {
  const items = [];
  return {
    add(item) {
      items.push(item);
      return items.length;
    },
    list() {
      return [...items];
    },
  };
}`,
          explain: "A local `const` is created fresh on every call and is reachable only from the two methods, which is the foundation of the closure pattern you will meet in the closures lesson. The `const` binding never changes, only the array it points to does, so `const` is the right choice.",
        },
      ],
      interview: [
        {
          q: "What is the difference between `var`, `let` and `const`?",
          a: "`var` is function-scoped, hoisted and initialised to `undefined`, and can be redeclared. `let` and `const` are block-scoped and hoisted but sit in the temporal dead zone until their declaration runs. `const` additionally forbids reassigning the binding, but does not make objects immutable.",
        },
        {
          q: "Why does a `var` loop with `setTimeout` print the same number every time, and how do you fix it?",
          a: "The loop has one shared function-scoped variable and the callbacks run after the loop ends, so they all read its final value. Declaring the counter with `let` gives each iteration its own binding. Before ES6 you wrapped the body in an IIFE to copy the value.",
        },
        {
          q: "Is `let` hoisted?",
          a: "Yes. The binding is created when the scope is entered, but it is uninitialised until the declaration executes. Touching it earlier throws a `ReferenceError` (the TDZ). That is why a `let` in an inner block shadows an outer variable even in the lines above it.",
        },
      ],
    },
    {
      id: "functions",
      title: "Functions",
      summary: "Declarations, expressions and arrows, parameters, first-class functions, callbacks, IIFEs and purity.",
      minutes: 30,
      theory: [
        {
          type: "p",
          text: "In JavaScript functions are **first-class values**: you can store them in variables, pass them as arguments, return them and attach properties to them. Most of the language (callbacks, promises, array methods, closures) builds on that.",
        },
        {
          type: "code",
          label: "Three ways to write a function",
          code: `function add(a, b) { return a + b; }          // declaration: hoisted, has a name
const sub = function (a, b) { return a - b; };  // expression: not usable before this line
const mul = (a, b) => a * b;                    // arrow: short, no own this/arguments

// Arrow shortcuts
const square = (n) => n * n;                    // implicit return
const makeUser = (name) => ({ name });          // wrap an object literal in parentheses
const noop = () => {};                          // block body: you must write return yourself`,
        },
        { type: "h", text: "Parameters: defaults, rest and arguments" },
        {
          type: "list",
          items: [
            "**Default parameters** are evaluated at call time and only used when the argument is `undefined` (not for `null` or `0`): `function f(n = 10)`.",
            "**Rest parameters** collect the remaining arguments into a real array: `function f(first, ...others)`. It must be the last parameter.",
            "**`arguments`** is an array-like object available in regular functions only. Prefer rest parameters; `arguments` is not a real array and does not exist in arrows.",
            "Arguments are passed **by value**, but object values are references, so a function can mutate an object it receives.",
          ],
        },
        {
          type: "code",
          label: "Parameter details",
          code: `function f(a, b = 2, ...rest) {}
f.length   // 1  (parameters before the first default or rest)
f.name     // "f"

function log(first, ...rest) { console.log(first, rest); }
log(1, 2, 3);        // 1 [2, 3]
log(...[4, 5, 6]);   // spread turns an array into arguments`,
        },
        { type: "h", text: "Callbacks, higher-order functions and IIFEs" },
        {
          type: "p",
          text: "A **higher-order function** takes a function, returns one, or both. A **callback** is a function you hand to someone else to call later (`arr.map(fn)`, `setTimeout(fn, 10)`, event handlers). An **IIFE** (immediately invoked function expression) creates a private scope and runs once; it was the module system before ES modules, and it is still useful for one-off async setup.",
        },
        {
          type: "code",
          label: "IIFE and a higher-order function",
          code: `const result = (() => {
  const secret = 42;        // not visible outside
  return secret * 2;
})();

const withLogging = (fn) => (...args) => {
  console.log("calling with", args);
  return fn(...args);
};
const loggedAdd = withLogging(add);`,
        },
        { type: "h", text: "Pure functions" },
        {
          type: "p",
          text: "A **pure function** returns the same output for the same input and has no side effects: no mutation of its arguments, no writes to outer variables, no I/O, no clock or randomness. Pure functions are trivial to test, cache and reason about. Keep the core logic pure and push side effects to the edges.",
        },
        { type: "h", text: "Arrow functions: what they cannot do" },
        {
          type: "list",
          items: [
            "No own `this`: they use the `this` of the surrounding code (the next lessons cover why this matters).",
            "No `arguments` object. Use rest parameters.",
            "Cannot be called with `new` (they are not constructors) and have no `prototype`.",
            "Cannot be generators, and are a poor choice for object methods that need `this`.",
          ],
        },
        {
          type: "warn",
          text: "Declarations are hoisted **with their body**, but `const f = () => {}` is not: calling it before the line throws in the TDZ. Also, a function with no `return` statement returns `undefined`; with a block-bodied arrow that is a classic bug (`x => { x * 2 }` returns nothing).",
        },
        {
          type: "tip",
          text: "If an interviewer asks you to \"implement map, filter or reduce\", they are testing whether you are comfortable with functions as values. You write a loop and call `fn(item, index, array)`.",
        },
      ],
      example: {
        title: "Defaults, rest, higher-order functions and arrow limits",
        code: `function greet(name, greeting = "Hello", ...extras) {
  return greeting + ", " + name + " (" + extras.length + " extras)";
}
console.log(greet("Asha"));
console.log(greet("Ravi", "Hi", "x", "y"));
console.log(greet("Meera", undefined), greet("Dev", null));
console.log(greet.name, greet.length);

function legacy() {
  return arguments.length + " args, array? " + Array.isArray(arguments);
}
console.log(legacy(1, 2, 3));

const double = (n) => n * 2;
const twice = (fn) => (value) => fn(fn(value));
console.log(twice(double)(5), [1, 2, 3].map(double));

const counter = (() => {
  let count = 0;
  return () => ++count;
})();
counter();
console.log(counter());

try {
  new double(1);
} catch (error) {
  console.log(error.name + ": " + error.message);
}`,
        output: `Hello, Asha (0 extras)
Hi, Ravi (2 extras)
Hello, Meera (0 extras) null, Dev (0 extras)
greet 1
3 args, array? false
20 [ 2, 4, 6 ]
2
TypeError: double is not a constructor`,
        notes: [
          "`undefined` triggers the default, `null` does not, which is why the fourth line prints `null`.",
          "`greet.length` is `1` because only `name` comes before the first default parameter.",
          "`counter` is an IIFE result: `count` is hidden, and only the returned function can change it.",
        ],
      },
      challenges: [
        {
          id: "order-summary",
          title: "Defaults and rest parameters",
          task: "Write `describeOrder(item, quantity = 1, ...tags)` that returns `\"2 x tea [fresh, organic]\"`. With no tags the bracket part is omitted (`\"1 x tea\"`). The default for `quantity` must apply when it is `undefined`.",
          starter: `function describeOrder(item) {
  return item; // TODO: quantity default, rest tags
}

console.log(describeOrder("tea"));
console.log(describeOrder("tea", 2, "fresh", "organic"));
console.log(describeOrder("coffee", undefined, "dark"));`,
          expected: `1 x tea
2 x tea [fresh, organic]
1 x coffee [dark]`,
          hints: [
            "The signature is `function describeOrder(item, quantity = 1, ...tags)`.",
            "`tags.length > 0 ? ... : ...` decides whether to append the bracket part; `tags.join(\", \")` builds its content.",
          ],
          solution: `function describeOrder(item, quantity = 1, ...tags) {
  const base = quantity + " x " + item;
  return tags.length > 0 ? base + " [" + tags.join(", ") + "]" : base;
}

console.log(describeOrder("tea"));
console.log(describeOrder("tea", 2, "fresh", "organic"));
console.log(describeOrder("coffee", undefined, "dark"));`,
          explain: "Passing `undefined` explicitly (third call) still triggers the default, which is what lets you skip a middle parameter. `tags` is always an array, so no `undefined` check is needed.",
        },
        {
          id: "retry-callback",
          title: "A higher-order retry",
          task: "Write `retry(fn, attempts)` that calls `fn` and returns its result. If `fn` throws it tries again, up to `attempts` calls in total; if the last attempt also throws, let that error propagate. The demo function fails twice and then succeeds.",
          starter: `function retry(fn, attempts) {
  return fn(); // TODO: try again when fn throws
}

let calls = 0;
const flaky = () => {
  calls++;
  if (calls < 3) throw new Error("fail #" + calls);
  return "ok after " + calls + " calls";
};

console.log(retry(flaky, 5));

calls = -10;
try {
  retry(flaky, 2);
} catch (error) {
  console.log("gave up: " + error.message);
}`,
          expected: `ok after 3 calls
gave up: fail #-8`,
          hints: [
            "Loop `attempts` times; put the call to `fn()` inside a `try` and return its result.",
            "Remember the last error. After the loop ends, throw it so the caller sees why you gave up.",
          ],
          solution: `function retry(fn, attempts) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return fn();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

let calls = 0;
const flaky = () => {
  calls++;
  if (calls < 3) throw new Error("fail #" + calls);
  return "ok after " + calls + " calls";
};

console.log(retry(flaky, 5));

calls = -10;
try {
  retry(flaky, 2);
} catch (error) {
  console.log("gave up: " + error.message);
}`,
          explain: "Functions are values, so `retry` does not need to know what `fn` does. This is the shape of every retry, timeout or logging wrapper you will write; the async version (with `await` and a delay) follows the same structure.",
        },
        {
          id: "pure-add-item",
          title: "Make it pure",
          task: "`addItem` and `removeItem` mutate the cart they are given, so callers see surprising changes. Rewrite both as **pure** functions that return a new array and never touch the input. `addItem` adds the item at the end; `removeItem` removes every item with the given `id`. Make the tests pass.",
          check: "test",
          starter: `export function addItem(cart, item) {
  cart.push(item);
  return cart;
}

export function removeItem(cart, id) {
  for (let i = cart.length - 1; i >= 0; i--) {
    if (cart[i].id === id) cart.splice(i, 1);
  }
  return cart;
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { addItem, removeItem } from "./main.js";

test("addItem returns a new array with the item appended", () => {
  const cart = [{ id: 1 }];
  const next = addItem(cart, { id: 2 });
  assert.deepEqual(next, [{ id: 1 }, { id: 2 }]);
});

test("addItem does not mutate its input", () => {
  const cart = Object.freeze([{ id: 1 }]);
  assert.doesNotThrow(() => addItem(cart, { id: 2 }));
  assert.equal(cart.length, 1);
});

test("removeItem removes every match and leaves the input alone", () => {
  const cart = Object.freeze([{ id: 1 }, { id: 2 }, { id: 1 }]);
  assert.deepEqual(removeItem(cart, 1), [{ id: 2 }]);
  assert.equal(cart.length, 3);
});

test("same input gives equal output but a different array", () => {
  const cart = [{ id: 1 }];
  assert.notEqual(removeItem(cart, 99), cart);
  assert.deepEqual(removeItem(cart, 99), cart);
});`,
          hints: [
            "Spread creates a copy: `[...cart, item]`.",
            "`filter` returns a new array and never mutates the original.",
          ],
          solution: `export function addItem(cart, item) {
  return [...cart, item];
}

export function removeItem(cart, id) {
  return cart.filter((item) => item.id !== id);
}`,
          explain: "The tests pass frozen arrays, which makes any mutation throw, a handy trick for proving purity. The copy is shallow: the item objects are shared, which is fine as long as nobody mutates them either. This is the pattern behind Redux reducers and React state updates.",
        },
        {
          id: "compose-pipe",
          title: "Implement compose and pipe",
          task: "Export `pipe(...fns)` (runs left to right) and `compose(...fns)` (runs right to left). Each returns a function that takes the initial value. With no functions both return the value unchanged. Every function takes and returns a single value. Make the tests pass.",
          check: "test",
          starter: `export function pipe(...fns) {
  return (value) => value; // TODO
}

export function compose(...fns) {
  return (value) => value; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { pipe, compose } from "./main.js";

const inc = (n) => n + 1;
const double = (n) => n * 2;

test("pipe runs left to right", () => {
  assert.equal(pipe(inc, double)(3), 8);
});

test("compose runs right to left", () => {
  assert.equal(compose(inc, double)(3), 7);
});

test("empty chains return the input", () => {
  assert.equal(pipe()(5), 5);
  assert.equal(compose()(5), 5);
});

test("works with strings and does not mutate the function list", () => {
  const fns = [(s) => s.trim(), (s) => s.toUpperCase(), (s) => s + "!"];
  const copy = [...fns];
  assert.equal(pipe(...fns)("  hi "), "HI!");
  assert.equal(compose(...fns)("  hi "), "HI !");
  assert.deepEqual(fns, copy);
});`,
          hints: [
            "`reduce` is a natural fit: start with the value, and feed it through each function.",
            "`compose` is `pipe` with the functions reversed. Use `toReversed()` or `[...fns].reverse()` so you do not mutate the caller's array.",
          ],
          solution: `export function pipe(...fns) {
  return (value) => fns.reduce((acc, fn) => fn(acc), value);
}

export function compose(...fns) {
  return (value) => fns.reduceRight((acc, fn) => fn(acc), value);
}`,
          explain: "Both return a new function, so they are higher-order functions that produce functions. `reduceRight` walks the array backwards without copying it. Libraries such as Redux (`compose`) and Ramda ship exactly these two.",
        },
      ],
      interview: [
        {
          q: "What is the difference between a function declaration and a function expression?",
          a: "A declaration is hoisted with its body, so it can be called before it appears. An expression (including arrows assigned to `const`) only exists once execution reaches it, and before that the name is in the TDZ or `undefined`. Named expressions also keep their name private to the function body.",
        },
        {
          q: "What can arrow functions not do?",
          a: "They have no own `this`, `arguments`, `super` or `new.target` (they inherit them lexically), cannot be used as constructors with `new`, have no `prototype` and cannot be generators.",
        },
        {
          q: "What is a pure function and why do we care?",
          a: "Same input always gives the same output and there are no side effects. That makes code easy to test, memoise, run in parallel and reason about, and it is the basis for predictable state management.",
        },
      ],
    },
    {
      id: "control-flow",
      title: "Control flow & operators",
      summary: "Branching, loops, labelled breaks and the short-circuit operators (&&, ||, ??, ?.) that replace most if statements.",
      minutes: 25,
      theory: [
        {
          type: "p",
          text: "Control flow in JavaScript looks like C or Go, with two twists: conditions use **truthiness** rather than booleans, and a family of **short-circuit operators** lets you express defaults and guards in one line.",
        },
        { type: "h", text: "Branching" },
        {
          type: "list",
          items: [
            "`if / else if / else` test truthiness. `ternary` (`cond ? a : b`) is an expression, so it can sit inside a template, an argument or a `return`.",
            "`switch` compares with **strict equality** (`===`). Each `case` falls through to the next unless you `break` or `return`, and that is both a feature (grouping cases) and a classic bug.",
            "Chained ternaries are fine when each line is one condition; beyond three levels use early returns or a lookup object.",
          ],
        },
        {
          type: "code",
          label: "switch: fallthrough and strict comparison",
          code: `switch (role) {
  case "admin":
  case "owner":            // falls through: both roles get this branch
    grant("write");
    break;
  case "guest":
    grant("read");
    // forgot break: falls into default as well!
  default:
    log("unknown or guest");
}

switch (1) { case "1": /* never matches: 1 !== "1" */ }`,
        },
        { type: "h", text: "Loops" },
        {
          type: "code",
          label: "Which loop for what",
          code: `for (let i = 0; i < n; i++) {}      // index-based, you control the step
for (const item of iterable) {}      // values of arrays, strings, Maps, Sets, generators
for (const key in object) {}         // enumerable string KEYS (including inherited ones)
while (condition) {}                 // unknown number of iterations
do { } while (condition);            // body runs at least once`,
        },
        {
          type: "warn",
          text: "Never use `for…in` on arrays. It yields the **indices as strings** (`\"0\"`, `\"1\"`), it also visits any extra properties and inherited enumerable ones, and the order is not something to rely on. Use `for…of` for values, `arr.entries()` for index and value. Use `for…in` (with `Object.hasOwn`) only for plain objects, or better `Object.keys/entries`.",
        },
        {
          type: "p",
          text: "`break` leaves the innermost loop and `continue` skips to its next iteration. A **label** lets you target an outer loop: `outer: for (...) { for (...) { if (x) break outer; } }`. It is the clean way to stop a nested search without flags.",
        },
        { type: "h", text: "Short-circuit and nullish operators" },
        {
          type: "list",
          items: [
            "`a && b` returns `a` if it is falsy, otherwise `b`. `a || b` returns `a` if it is truthy, otherwise `b`. They return **operands, not booleans**.",
            "`a ?? b` returns `b` only when `a` is `null` or `undefined`. It keeps `0`, `\"\"` and `false`, which `||` would throw away.",
            "`obj?.prop`, `obj?.[key]` and `fn?.()` stop and return `undefined` if the left side is `null` or `undefined`, instead of throwing a TypeError.",
            "Logical assignment: `a ||= b` (assign if falsy), `a &&= b` (assign if truthy), `a ??= b` (assign if nullish). They only evaluate and assign when needed.",
          ],
        },
        {
          type: "code",
          label: "Defaults done right",
          code: `const port = config.port || 3000;   // BUG: port 0 becomes 3000
const port2 = config.port ?? 3000;  // only null/undefined fall back

const city = user?.address?.city ?? "unknown";
user.onChange?.(newValue);          // call only if the handler exists

cache[key] ??= expensiveCompute(key);   // compute once, keep falsy results too
settings.theme ||= "light";             // also replaces "" or 0`,
        },
        {
          type: "tip",
          text: "Mixing `??` with `&&` or `||` without parentheses is a SyntaxError (`a ?? b || c`). Add parentheses to make the intent explicit.",
        },
      ],
      example: {
        title: "switch, labels, for…in and the short-circuit family",
        code: `function kind(n) {
  switch (typeof n) {
    case "number":
    case "bigint":
      return "numeric";
    case "string":
      return "text";
    default:
      return "other";
  }
}
console.log(kind(1), kind(1n), kind("a"), kind(null));

const grid = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
let found = null;
search: for (let row = 0; row < grid.length; row++) {
  for (let col = 0; col < grid[row].length; col++) {
    if (grid[row][col] === 5) {
      found = [row, col];
      break search;
    }
  }
}
console.log(found);

const letters = ["a", "b"];
letters.note = "extra";
for (const key in letters) console.log(key, typeof key);
for (const value of letters) console.log(value);

const config = { port: 0, name: "", debug: false };
console.log(config.port || 3000, config.port ?? 3000);
console.log(config.name || "anon", config.name ?? "anon");
console.log(config.cache?.size, config.missing?.deep?.value ?? "none");

const stats = {};
stats.hits ??= 0;
stats.hits += 1;
stats.label ||= "default";
console.log(JSON.stringify(stats));`,
        output: `numeric numeric text other
[ 1, 1 ]
0 string
1 string
note string
a
b
3000 0
anon 
undefined none
{"hits":1,"label":"default"}`,
        notes: [
          "`break search` leaves both loops at once.",
          "`for…in` prints the keys as strings and also visits the extra `note` property, which `for…of` ignores.",
          "`0 || 3000` is `3000` but `0 ?? 3000` is `0`: the whole reason `??` exists.",
        ],
      },
      challenges: [
        {
          id: "fizzbuzz-line",
          title: "FizzBuzz on one line",
          task: "Print the numbers 1 to 15 joined by commas on a single line, replacing multiples of 3 with `Fizz`, multiples of 5 with `Buzz` and multiples of both with `FizzBuzz`. Build an array in a loop and join it.",
          starter: `const out = [];
for (let n = 1; n <= 15; n++) {
  out.push(n); // TODO: Fizz, Buzz, FizzBuzz
}
console.log(out.join(","));`,
          expected: `1,2,Fizz,4,Buzz,Fizz,7,8,Fizz,Buzz,11,Fizz,13,14,FizzBuzz`,
          hints: [
            "Check the multiple of 15 (or both 3 and 5) first; otherwise `Fizz` wins and `FizzBuzz` never appears.",
            "`n % 3 === 0` tests for a multiple of 3.",
          ],
          solution: `const out = [];
for (let n = 1; n <= 15; n++) {
  if (n % 15 === 0) out.push("FizzBuzz");
  else if (n % 3 === 0) out.push("Fizz");
  else if (n % 5 === 0) out.push("Buzz");
  else out.push(n);
}
console.log(out.join(","));`,
          explain: "The order of the branches is the whole exercise: the most specific condition goes first. `join` converts numbers to strings, so no `String(n)` is needed.",
        },
        {
          id: "nullish-defaults",
          title: "Defaults that keep zero and false",
          task: "`withDefaults` fills in missing settings but uses `||`, so a deliberate `port: 0`, `title: \"\"` or `verbose: false` is replaced by the default. Fix it so only `null` and `undefined` fall back. Add a nested read for `retry.max` that falls back to `3` without throwing when `retry` is missing.",
          starter: `function withDefaults(options) {
  return {
    port: options.port || 8080,
    title: options.title || "untitled",
    verbose: options.verbose || true,
    maxRetries: 3, // TODO: options.retry?.max, default 3
  };
}

console.log(JSON.stringify(withDefaults({})));
console.log(JSON.stringify(withDefaults({ port: 0, title: "", verbose: false, retry: { max: 0 } })));
console.log(JSON.stringify(withDefaults({ retry: {} })));`,
          expected: `{"port":8080,"title":"untitled","verbose":true,"maxRetries":3}
{"port":0,"title":"","verbose":false,"maxRetries":0}
{"port":8080,"title":"untitled","verbose":true,"maxRetries":3}`,
          hints: [
            "Replace each `||` with `??`.",
            "`options.retry?.max ?? 3` handles a missing `retry` and a missing `max`, and keeps an explicit `0`.",
          ],
          solution: `function withDefaults(options) {
  return {
    port: options.port ?? 8080,
    title: options.title ?? "untitled",
    verbose: options.verbose ?? true,
    maxRetries: options.retry?.max ?? 3,
  };
}

console.log(JSON.stringify(withDefaults({})));
console.log(JSON.stringify(withDefaults({ port: 0, title: "", verbose: false, retry: { max: 0 } })));
console.log(JSON.stringify(withDefaults({ retry: {} })));`,
          explain: "`||` treats every falsy value as missing, `??` only treats `null` and `undefined` as missing. Port `0` (let the OS choose), an empty title and `false` are all legitimate values. Optional chaining short-circuits the whole chain, so `retry` being absent never reaches `.max`.",
        },
        {
          id: "find-in-grid",
          title: "Find the first match with a labelled break",
          task: "Export `findFirst(matrix, predicate)` that returns the `[row, column]` of the first value (scanning rows left to right, top to bottom) for which `predicate(value)` is true, or `null` when nothing matches. Use a labelled `break` or an early `return` so that it stops at the first match. Make the tests pass.",
          check: "test",
          starter: `export function findFirst(matrix, predicate) {
  return null; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { findFirst } from "./main.js";

test("finds the first match in reading order", () => {
  const grid = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  assert.deepEqual(findFirst(grid, (n) => n > 4), [1, 1]);
});

test("returns null when nothing matches", () => {
  assert.equal(findFirst([[1], [2]], (n) => n > 10), null);
  assert.equal(findFirst([], () => true), null);
});

test("handles ragged rows", () => {
  assert.deepEqual(findFirst([[1], [], [2, 3]], (n) => n === 3), [2, 1]);
});

test("stops scanning after the first match", () => {
  let calls = 0;
  findFirst([[1, 2, 3], [4, 5, 6]], (n) => { calls++; return n === 2; });
  assert.equal(calls, 2);
});`,
          hints: [
            "Two nested `for` loops over `matrix.length` and `matrix[row].length` (rows can have different lengths).",
            "A plain `return [row, col]` inside the inner loop already stops everything; a labelled `break` also works if you set a result variable first.",
          ],
          solution: `export function findFirst(matrix, predicate) {
  for (let row = 0; row < matrix.length; row++) {
    for (let col = 0; col < matrix[row].length; col++) {
      if (predicate(matrix[row][col])) return [row, col];
    }
  }
  return null;
}`,
          explain: "Returning from inside the loops is the simplest \"break out of both\". When you need to do more work after the search (cleanup, logging), assign the result and use `break outer` instead. `forEach` cannot be stopped early, which is why index loops or `for…of` are used for searches.",
        },
        {
          id: "normalize-order",
          title: "Defensive reads and ??= counters",
          task: "Export two functions. `normalizeOrder(order)` returns `{ id, city, itemCount, note }` where `city` is `order.customer.address.city` or `\"unknown\"` when any part of the path is missing, `itemCount` is the length of `order.items` (`0` when absent), and `note` is `order.note` or `\"none\"` when missing or empty. `countBy(values)` returns a plain object counting how often each value appears, built with `??=`. Make the tests pass.",
          check: "test",
          starter: `export function normalizeOrder(order) {
  return { id: order.id, city: "unknown", itemCount: 0, note: "none" }; // TODO
}

export function countBy(values) {
  return {}; // TODO: use ??=
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeOrder, countBy } from "./main.js";

test("reads nested values safely", () => {
  const order = { id: 1, customer: { address: { city: "Pune" } }, items: [1, 2], note: "gift" };
  assert.deepEqual(normalizeOrder(order), { id: 1, city: "Pune", itemCount: 2, note: "gift" });
});

test("falls back when parts are missing", () => {
  assert.deepEqual(normalizeOrder({ id: 2 }), { id: 2, city: "unknown", itemCount: 0, note: "none" });
  assert.deepEqual(normalizeOrder({ id: 3, customer: null }), { id: 3, city: "unknown", itemCount: 0, note: "none" });
  assert.deepEqual(normalizeOrder({ id: 4, customer: { address: {} } }), { id: 4, city: "unknown", itemCount: 0, note: "none" });
});

test("an empty note counts as missing", () => {
  assert.equal(normalizeOrder({ id: 5, note: "" }).note, "none");
});

test("countBy counts occurrences", () => {
  assert.deepEqual(countBy(["a", "b", "a", "c", "a"]), { a: 3, b: 1, c: 1 });
  assert.deepEqual(countBy([]), {});
});`,
          hints: [
            "`order.customer?.address?.city ?? \"unknown\"` covers the whole path in one expression.",
            "An empty note is falsy but not nullish, so for the note use `||` on purpose.",
            "In `countBy`: `counts[value] ??= 0; counts[value]++;`",
          ],
          solution: `export function normalizeOrder(order) {
  return {
    id: order.id,
    city: order.customer?.address?.city ?? "unknown",
    itemCount: order.items?.length ?? 0,
    note: order.note || "none",
  };
}

export function countBy(values) {
  const counts = {};
  for (const value of values) {
    counts[value] ??= 0;
    counts[value]++;
  }
  return counts;
}`,
          explain: "Choosing between `??` and `||` is a decision per field: use `??` when falsy values are meaningful (`0` items) and `||` when an empty string should also count as missing (the note). One caveat for `countBy`: a plain object breaks for keys like `\"__proto__\"` or `\"constructor\"`; the collections lesson shows `Map` as the robust answer.",
        },
      ],
      interview: [
        {
          q: "What is the difference between `||` and `??`?",
          a: "`||` falls back for any falsy left side (`0`, `\"\"`, `false`, `NaN`, `null`, `undefined`). `??` falls back only for `null` and `undefined`. Use `??` for defaults so legitimate zero, empty and false values survive.",
        },
        {
          q: "Why should you not use `for…in` on an array?",
          a: "It iterates enumerable property **keys** as strings, includes inherited and custom properties, and its order is not guaranteed for arrays. `for…of` iterates the values in order, and `entries()` gives index and value.",
        },
        {
          q: "What does `switch` compare with, and what is fallthrough?",
          a: "Strict equality. Without `break` (or `return`) execution continues into the next case body whether or not it matches. That is useful for grouping cases and a frequent bug when forgotten.",
        },
      ],
    },
    {
      id: "strings",
      title: "Strings & Unicode",
      summary: "Immutable strings, the everyday methods, template literals, tagged templates and why length lies about emoji.",
      minutes: 30,
      theory: [
        {
          type: "p",
          text: "Strings are **immutable** primitives: every method returns a **new** string and leaves the original alone. `s[0] = \"x\"` silently does nothing (and throws in strict mode). Under the hood a string is a sequence of **UTF-16 code units**, which matters as soon as you leave the Basic Latin range.",
        },
        { type: "h", text: "Everyday methods" },
        {
          type: "code",
          label: "Cheat sheet",
          code: `const s = "Hello, World";
s.slice(0, 5)            // "Hello"     (negative indexes count from the end: s.slice(-5) -> "World")
s.substring(7)           // "World"     (swaps/clamps args, no negatives: prefer slice)
s.at(-1)                 // "d"         (negative index, returns undefined when out of range)
s.indexOf("o")           // 4           (-1 if absent)   s.includes("World")  // true
s.startsWith("Hell")     // true        s.endsWith("ld")      // true
s.toUpperCase()          // "HELLO, WORLD"
s.replace("o", "0")      // "Hell0, World"        only the first match
s.replaceAll("o", "0")   // "Hell0, W0rld"        every match
"  pad ".trim()          // "pad"       (trimStart / trimEnd exist too)
"7".padStart(3, "0")     // "007"       "ab".padEnd(5, ".") // "ab..."
"a-b-c".split("-")       // ["a", "b", "c"]       ["a", "b"].join("+")  // "a+b"
"ab".repeat(3)           // "ababab"`,
        },
        { type: "h", text: "Template literals and tagged templates" },
        {
          type: "p",
          text: "Backtick strings interpolate expressions with `${ }`, can span lines and keep the line breaks. A **tagged template** puts a function in front: `tag`text ${x} more` calls `tag(strings, ...values)`, where `strings` is the array of literal pieces and `values` the interpolated results. Libraries use it for SQL (parameterised queries), HTML escaping and styled components.",
        },
        {
          type: "code",
          label: "A tag function",
          code: `function tag(strings, ...values) {
  // strings: ["a ", " b ", ""], values: [1, 2]  for  tag\`a \${1} b \${2}\`
  return strings.reduce((out, piece, i) => out + piece + (values[i] ?? ""), "");
}`,
        },
        { type: "h", text: "Unicode: characters are not what length counts" },
        {
          type: "p",
          text: "`length` counts UTF-16 code units. Characters outside the Basic Multilingual Plane (most emoji) take **two** units (a surrogate pair), so `\"😀\".length` is `2`. Iteration with `for…of`, spread (`[...s]`) and `Array.from(s)` walks **code points**, so `[...\"😀\"].length` is `1`. Even that is not the whole story: a user-perceived character (a **grapheme**) can be several code points (flags, skin tones, `é` written as `e` plus a combining accent). `Intl.Segmenter` splits by grapheme.",
        },
        {
          type: "code",
          label: "Code units, code points, graphemes",
          code: `"😀".length                     // 2
[..."😀"].length                 // 1
"😀".codePointAt(0)              // 128512
String.fromCodePoint(128512)     // "😀"
"😀".split("")                   // two broken halves: reversing this corrupts the emoji

const e1 = "é";             // é as one code point
const e2 = "é";            // e + combining accent
e1 === e2                        // false
e1 === e2.normalize()            // true  (NFC by default)`,
        },
        {
          type: "warn",
          text: "Never compare or sort user-visible text with `<` or the default `sort()`. Use `a.localeCompare(b, locale)` (or `Intl.Collator`) so accents and case sort the way people expect, and `normalize()` before comparing text that came from different sources.",
        },
        {
          type: "tip",
          text: "`split(\"\")` and `s[i]` work on code units. For anything that may contain emoji, use `[...s]` or `Intl.Segmenter`. Interviewers love \"reverse a string\" followed by \"now with an emoji\".",
        },
      ],
      example: {
        title: "Immutability, methods, tagged templates and code points",
        code: `const s = "Hello, World";
try {
  s[0] = "J";
} catch (error) {
  console.log(error.name);
}
console.log(s, s.toUpperCase(), s);
console.log(s.slice(-5), s.at(-1), s.replaceAll("l", "L"));
console.log("7".padStart(3, "0"), "a-b-c".split("-"), ["x", "y"].join("+"));

const name = "Asha";
const total = 1250;
console.log(\`Dear \${name}, you owe \${(total / 100).toFixed(2)}.\`);

function shout(strings, ...values) {
  return strings.reduce((out, piece, i) => out + piece + (i < values.length ? values[i].toUpperCase() : ""), "");
}
console.log(shout\`hi \${name}, welcome to \${"js"}\`);

const smile = "😀";
console.log(smile.length, [...smile].length, smile.codePointAt(0));
console.log("é" === "é", "é" === "é".normalize());
console.log(["b", "a", "C", "ä"].sort((x, y) => x.localeCompare(y, "en")));
console.log([..."👍🏽"].length, [...new Intl.Segmenter().segment("👍🏽")].length);`,
        output: `TypeError
Hello, World HELLO, WORLD Hello, World
World d HeLLo, WorLd
007 [ 'a', 'b', 'c' ] x+y
Dear Asha, you owe 12.50.
hi ASHA, welcome to JS
2 1 128512
false true
[ 'a', 'ä', 'b', 'C' ]
2 1`,
        notes: [
          "Modules are strict, so writing to a string index throws a `TypeError`; in a sloppy script it is silently ignored. Either way the string never changes.",
          "`\"👍🏽\"` is two code points (a thumbs-up and a skin tone) but one grapheme, so `Intl.Segmenter` reports one visible character.",
        ],
      },
      challenges: [
        {
          id: "slugify",
          title: "Slugify a title",
          task: "Write `slugify(title)`: trim the text, lowercase it, replace every run of characters that are not letters or digits with a single `-`, and strip leading and trailing dashes. `\"  Hello, World! JS  \"` becomes `\"hello-world-js\"`.",
          starter: `function slugify(title) {
  return title.toLowerCase(); // TODO
}

console.log(slugify("  Hello, World! JS  "));
console.log(slugify("Node.js: The -- Good Parts"));
console.log(slugify("---"));
console.log("[" + slugify("") + "]");`,
          expected: `hello-world-js
node-js-the-good-parts

[]`,
          hints: [
            "A regular expression like `/[^a-z0-9]+/g` matches each run of \"other\" characters.",
            "After replacing, remove a leading or trailing dash with `/^-+|-+$/g`.",
          ],
          solution: `function slugify(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

console.log(slugify("  Hello, World! JS  "));
console.log(slugify("Node.js: The -- Good Parts"));
console.log(slugify("---"));
console.log("[" + slugify("") + "]");`,
          explain: "Each call returns a new string, so the methods chain. The first regex collapses any run of punctuation and spaces into one dash (so `trim` is not even needed), the second removes the dashes at the edges. Non-English letters would be stripped here; a real slugifier would `normalize(\"NFD\")` and drop combining marks first.",
        },
        {
          id: "reverse-unicode",
          title: "Reverse without breaking emoji",
          task: "`reverseNaive` uses `split(\"\")` and corrupts emoji. Write `reverseText` that reverses by **code points**, and `countChars` that counts code points. Print the results for a string that contains an emoji.",
          starter: `const reverseNaive = (text) => text.split("").reverse().join("");
const reverseText = (text) => reverseNaive(text); // TODO: code points
const countChars = (text) => text.length;         // TODO: code points

const sample = "ab😀c";
console.log(sample.length);
console.log(countChars(sample));
console.log(reverseText(sample));
console.log(reverseText(reverseText(sample)) === sample);`,
          expected: `5
4
c😀ba
true`,
          hints: [
            "Spread a string to get its code points: `[...text]`.",
            "`[...text].reverse().join(\"\")` reverses them; `[...text].length` counts them.",
          ],
          solution: `const reverseText = (text) => [...text].reverse().join("");
const countChars = (text) => [...text].length;

const sample = "ab😀c";
console.log(sample.length);
console.log(countChars(sample));
console.log(reverseText(sample));
console.log(reverseText(reverseText(sample)) === sample);`,
          explain: "The sample has 4 characters but a `length` of 5, because the emoji is a surrogate pair. The string iterator yields whole code points, so spread keeps pairs together. For user-perceived characters (flags, skin tones, combining accents) go one step further and split with `new Intl.Segmenter().segment(text)`.",
        },
        {
          id: "html-tag",
          title: "A tagged template that escapes HTML",
          task: "Export `html`, a tag function (used as a template tag, e.g. `html`<p>${name}</p>` with the backticks around the template) that returns the string with every interpolated value HTML-escaped (`&`, `<`, `>`, `\"` and `'` become `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&#39;`). The literal parts of the template must stay untouched, and numbers must work too. Make the tests pass.",
          check: "test",
          starter: `export function html(strings, ...values) {
  return strings.reduce((out, piece, i) => out + piece + (values[i] ?? ""), "");
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { html } from "./main.js";

test("escapes interpolated values", () => {
  const name = "<script>alert('x')</script>";
  assert.equal(
    html\`<p>\${name}</p>\`,
    "<p>&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;</p>"
  );
});

test("leaves the literal parts alone", () => {
  assert.equal(html\`<a href="/x">link</a>\`, '<a href="/x">link</a>');
});

test("escapes ampersands and quotes, once", () => {
  assert.equal(html\`\${"Tom & \\"Jerry\\""}\`, "Tom &amp; &quot;Jerry&quot;");
});

test("numbers and several values", () => {
  assert.equal(html\`\${1} + \${2} = \${1 + 2}\`, "1 + 2 = 3");
});`,
          hints: [
            "Write a small `escape(value)` helper: convert with `String(value)` and `replace` each special character. Do `&` first, otherwise you double-escape.",
            "Inside the tag, escape only `values[i]`, never `strings[i]`.",
          ],
          solution: `const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);

export function html(strings, ...values) {
  return strings.reduce((out, piece, i) => out + piece + (i < values.length ? escapeHtml(values[i]) : ""), "");
}`,
          explain: "A single regex with a replacer function handles all five characters in one pass, so nothing is escaped twice. The tag receives literal pieces and values separately, which is exactly what makes safe-by-default templating (and parameterised SQL tags) possible: the developer's text is trusted, the interpolated data is not.",
        },
        {
          id: "top-words",
          title: "Most frequent words",
          task: "Export `topWords(text, n)` that returns the `n` most frequent words as `[word, count]` pairs. Words are runs of letters and apostrophes, compared case-insensitively. Sort by count descending, and break ties alphabetically with `localeCompare`. Make the tests pass.",
          check: "test",
          starter: `export function topWords(text, n) {
  return []; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { topWords } from "./main.js";

test("counts case-insensitively and ignores punctuation", () => {
  const text = "The cat and the hat. The END, the end!";
  assert.deepEqual(topWords(text, 2), [["the", 4], ["end", 2]]);
});

test("ties are broken alphabetically", () => {
  assert.deepEqual(topWords("b a c a b c", 3), [["a", 2], ["b", 2], ["c", 2]]);
});

test("keeps apostrophes inside words", () => {
  assert.deepEqual(topWords("Don't stop, don't", 1), [["don't", 2]]);
});

test("handles empty text and n larger than the vocabulary", () => {
  assert.deepEqual(topWords("", 3), []);
  assert.deepEqual(topWords("one two", 10), [["one", 1], ["two", 1]]);
});`,
          hints: [
            "`text.toLowerCase().match(/[a-z']+/g) ?? []` gives the words (`match` returns `null` when there are none).",
            "Count in a `Map` or an object, then `Object.entries(counts)` or `[...map]` gives the pairs to sort.",
            "Sort comparator: `(a, b) => b[1] - a[1] || a[0].localeCompare(b[0])`, then `slice(0, n)`.",
          ],
          solution: `export function topWords(text, n) {
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  const counts = new Map();
  for (const word of words) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n);
}`,
          explain: "A `Map` avoids the `__proto__` and `constructor` key problems of plain objects. The comparator uses the `||` trick: when the counts are equal the subtraction is `0` (falsy) so the alphabetical comparison decides. This tokenise, count, sort, slice pipeline is a very common interview and real-world shape.",
        },
      ],
      interview: [
        {
          q: "Why is `\"😀\".length` equal to 2, and how do you count characters correctly?",
          a: "`length` counts UTF-16 code units and this emoji needs a surrogate pair of two. Spread or `Array.from` iterate by code point, and `Intl.Segmenter` iterates by grapheme, which matches what users see (flags and skin-tone emoji are several code points).",
        },
        {
          q: "Are strings mutable in JavaScript?",
          a: "No. They are immutable primitives, and every method (`slice`, `replace`, `toUpperCase`) returns a new string. Building a huge string in a loop with `+=` is fine in modern engines (they use ropes), but collecting parts in an array and `join`ing is also common.",
        },
        {
          q: "What is a tagged template literal used for?",
          a: "A function placed before a template receives the literal pieces and the interpolated values separately, so it can transform, escape or parameterise the values. Examples are HTML escaping, parameterised SQL builders and styled-components.",
        },
      ],
    },
    {
      id: "arrays",
      title: "Arrays",
      summary: "Creating arrays, mutating versus non-mutating methods, the map/filter/reduce toolkit and the sort comparator gotcha.",
      minutes: 35,
      theory: [
        {
          type: "p",
          text: "An array is an ordered, resizable list. It is also an **object**: it has a `length`, indexes are really string keys, and arrays can be **sparse** (have holes). Knowing which methods **mutate** the array and which return a **new** one is the single most useful array skill, both for bugs and for state management.",
        },
        { type: "h", text: "Creating arrays" },
        {
          type: "code",
          label: "Ways to build one",
          code: `const a = [1, 2, 3];
Array.of(7)                       // [7]       (new Array(7) is 7 empty slots: avoid)
Array.from("abc")                 // ["a", "b", "c"]
Array.from({ length: 3 }, (_, i) => i * 2)   // [0, 2, 4]  (the idiomatic range)
[...new Set([1, 1, 2])]           // [1, 2]    (de-duplicate)
new Array(3).fill(0)              // [0, 0, 0]
new Array(3).fill([])             // DANGER: the same inner array three times`,
        },
        { type: "h", text: "Mutating versus non-mutating" },
        {
          type: "list",
          items: [
            "**Mutating**: `push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`.",
            "**Non-mutating**: `map`, `filter`, `slice`, `concat`, `flat`, `flatMap`, `join`, `indexOf`, and the newer copy versions `toSorted`, `toReversed`, `toSpliced` and `with` (Node 20+).",
            "`slice(start, end)` copies a range (end exclusive). `splice(start, deleteCount, ...items)` edits **in place** and returns the removed items. Two names, opposite behaviour.",
          ],
        },
        { type: "h", text: "The iteration toolkit" },
        {
          type: "code",
          label: "The methods you must know",
          code: `nums.map((n) => n * 2)              // transform each item -> new array of the same length
nums.filter((n) => n % 2 === 0)     // keep matches
nums.reduce((sum, n) => sum + n, 0) // fold to one value (always pass the initial value!)
nums.find((n) => n > 2)             // first match or undefined   (findIndex, findLast)
nums.some((n) => n > 2)             // at least one?              nums.every((n) => n > 0)  // all?
nums.includes(3)                    // uses SameValueZero, so NaN is found (indexOf misses it)
[[1, 2], [3]].flat()                // [1, 2, 3]
words.flatMap((w) => w.split(""))   // map then flatten one level
Object.groupBy(items, (i) => i.type)   // { typeA: [...], typeB: [...] }`,
        },
        {
          type: "warn",
          text: "**The default `sort()` is lexicographic**: it converts items to strings, so `[10, 9, 1].sort()` is `[1, 10, 9]`. Always pass a comparator for numbers: `(a, b) => a - b`. Remember it also **mutates**; use `toSorted` when you must keep the original. The comparator must return a negative, zero or positive number, not a boolean.",
        },
        {
          type: "warn",
          text: "`forEach` ignores the return value and cannot be stopped with `break` (and does not wait for async callbacks). Use `for…of` when you need early exit or `await` inside the loop. `reduce` without an initial value throws on an empty array.",
        },
        { type: "h", text: "Holes and destructuring" },
        {
          type: "p",
          text: "`[1, , 3]` has a hole at index 1. Holes are skipped by `forEach` and `map` but not by `for…of` (which yields `undefined`), so they cause confusing results; avoid creating them and use `Array.from` or `fill`. A quick preview of destructuring: `const [first, , third, ...rest] = list;` and the swap `[a, b] = [b, a]`.",
        },
        {
          type: "tip",
          text: "`arr.length = 0` empties an array in place (other references see it). `arr = []` only rebinds the variable. The same distinction as `const` and mutation in the scope lesson.",
        },
      ],
      example: {
        title: "Mutation, sort and the toolkit",
        code: `const nums = [10, 9, 1, 5];
console.log(nums.toSorted(), nums);             // default sort is text order
console.log(nums.toSorted((a, b) => a - b), nums);
nums.sort((a, b) => a - b);
console.log(nums);

const list = ["a", "b", "c", "d", "e"];
console.log(list.slice(1, 3), list);
console.log(list.splice(1, 2, "X"), list);

const orders = [
  { id: 1, type: "book", price: 12 },
  { id: 2, type: "pen", price: 2 },
  { id: 3, type: "book", price: 20 },
];
const total = orders.filter((o) => o.type === "book").map((o) => o.price).reduce((sum, p) => sum + p, 0);
console.log(total);
console.log(orders.find((o) => o.price > 100), orders.some((o) => o.price > 15), orders.every((o) => o.price > 15));
console.log(JSON.stringify(Object.groupBy(orders, (o) => o.type)));
console.log(["hi", "yo"].flatMap((w) => w.split("")), [[1, [2]], [3]].flat(Infinity));
console.log(Array.from({ length: 4 }, (_, i) => i * i), [1, , 3].length, 1 in [1, , 3]);
console.log([NaN].includes(NaN), [NaN].indexOf(NaN));

const [first, , third, ...rest] = [1, 2, 3, 4, 5];
console.log(first, third, rest);`,
        output: `[ 1, 10, 5, 9 ] [ 10, 9, 1, 5 ]
[ 1, 5, 9, 10 ] [ 10, 9, 1, 5 ]
[ 1, 5, 9, 10 ]
[ 'b', 'c' ] [ 'a', 'b', 'c', 'd', 'e' ]
[ 'b', 'c' ] [ 'a', 'X', 'd', 'e' ]
32
undefined true false
{"book":[{"id":1,"type":"book","price":12},{"id":3,"type":"book","price":20}],"pen":[{"id":2,"type":"pen","price":2}]}
[ 'h', 'i', 'y', 'o' ] [ 1, 2, 3 ]
[ 0, 1, 4, 9 ] 3 false
true -1
1 3 [ 4, 5 ]`,
        notes: [
          "`toSorted` leaves `nums` untouched; `sort` changes it. Both default to text order without a comparator.",
          "`slice` returned a copy and left `list` alone, but `splice` removed `[\"b\", \"c\"]`, inserted `\"X\"` and changed `list`.",
          "`Object.groupBy` returns an object with a null prototype, which `JSON.stringify` prints like any other object.",
        ],
      },
      challenges: [
        {
          id: "sort-numbers",
          title: "Sort numbers without mutating",
          task: "The prices array must keep its original order, while `sorted` must hold the numbers in ascending order and `cheapestThree` the three smallest. Fix the code (the default sort compares text).",
          starter: `const prices = [100, 25, 3, 1000, 12];

const sorted = prices.sort(); // TODO: numeric, without changing prices
const cheapestThree = sorted.slice(0, 3);

console.log(prices.join(","));
console.log(sorted.join(","));
console.log(cheapestThree.join(","));`,
          expected: `100,25,3,1000,12
3,12,25,100,1000
3,12,25`,
          hints: [
            "Pass a comparator: `(a, b) => a - b`.",
            "`toSorted` returns a sorted copy; `[...prices].sort(...)` is the older equivalent.",
          ],
          solution: `const prices = [100, 25, 3, 1000, 12];

const sorted = prices.toSorted((a, b) => a - b);
const cheapestThree = sorted.slice(0, 3);

console.log(prices.join(","));
console.log(sorted.join(","));
console.log(cheapestThree.join(","));`,
          explain: "The starter has two bugs in one line: text ordering (`\"100\" < \"25\"`) and mutation, which also changes `prices` because `sort` returns the same array. The comparator's sign decides the order; subtracting works for finite numbers.",
        },
        {
          id: "inventory-pipeline",
          title: "A map / filter / reduce pipeline",
          task: "Using only array methods (no loops), print: the names of products that are in stock, the total value of the stock (`price * quantity` summed over all products), and the name of the most expensive product.",
          starter: `const products = [
  { name: "pen", price: 5, quantity: 10 },
  { name: "book", price: 120, quantity: 0 },
  { name: "lamp", price: 450, quantity: 2 },
  { name: "mug", price: 80, quantity: 5 },
];

console.log("in stock:", products.map((p) => p.name).join(","));      // TODO: filter
console.log("value:", 0);                                              // TODO: reduce
console.log("priciest:", products[0].name);                            // TODO: reduce or sort`,
          expected: `in stock: pen,lamp,mug
value: 1350
priciest: lamp`,
          hints: [
            "In stock means `quantity > 0`: `filter` first, then `map` to names.",
            "`reduce((sum, p) => sum + p.price * p.quantity, 0)` for the value.",
            "The priciest: `reduce((best, p) => (p.price > best.price ? p : best))` or `toSorted((a, b) => b.price - a.price)[0]`.",
          ],
          solution: `const products = [
  { name: "pen", price: 5, quantity: 10 },
  { name: "book", price: 120, quantity: 0 },
  { name: "lamp", price: 450, quantity: 2 },
  { name: "mug", price: 80, quantity: 5 },
];

console.log("in stock:", products.filter((p) => p.quantity > 0).map((p) => p.name).join(","));
console.log("value:", products.reduce((sum, p) => sum + p.price * p.quantity, 0));
console.log("priciest:", products.reduce((best, p) => (p.price > best.price ? p : best)).name);`,
          explain: "Each step returns a new value, so the pipeline never changes `products`. The `reduce` for the maximum has no initial value, which is safe here because the array is not empty; in general pass one, or guard against an empty array, because `reduce` on an empty array with no initial value throws.",
        },
        {
          id: "move-item",
          title: "Move an item without mutation",
          task: "Export `moveItem(array, from, to)` returning a **new** array in which the item at index `from` has been moved to index `to` (the index it ends up at). The input must not change. Use `slice`, `splice` on a copy, or `toSpliced`. Make the tests pass.",
          check: "test",
          starter: `export function moveItem(array, from, to) {
  return array; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { moveItem } from "./main.js";

test("moves an item forward", () => {
  assert.deepEqual(moveItem(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
});

test("moves an item backward", () => {
  assert.deepEqual(moveItem(["a", "b", "c", "d"], 3, 1), ["a", "d", "b", "c"]);
});

test("does not mutate the input", () => {
  const input = Object.freeze(["a", "b", "c"]);
  assert.deepEqual(moveItem(input, 0, 1), ["b", "a", "c"]);
  assert.deepEqual([...input], ["a", "b", "c"]);
});

test("same index returns an equal but different array", () => {
  const input = [1, 2, 3];
  const result = moveItem(input, 1, 1);
  assert.deepEqual(result, input);
  assert.notEqual(result, input);
});`,
          hints: [
            "Copy first: `const copy = [...array];` (a frozen array cannot be spliced).",
            "`const [item] = copy.splice(from, 1);` removes it; `copy.splice(to, 0, item);` re-inserts it.",
          ],
          solution: `export function moveItem(array, from, to) {
  const copy = [...array];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}`,
          explain: "`splice` is the mutating tool, so the trick is to apply it to a copy. Removing first and inserting second means `to` refers to the final position, matching what a drag-and-drop list needs. This is the reorder logic behind most sortable UI lists.",
        },
        {
          id: "array-utils",
          title: "chunk, uniqueBy and totalsByCategory",
          task: "Export three helpers. `chunk(array, size)` splits into groups of at most `size`. `uniqueBy(array, keyFn)` keeps the first item for each key and preserves order. `totalsByCategory(transactions)` takes `{ category, amount }` items and returns `[category, total]` pairs sorted by total descending (use `Object.groupBy` or a Map). Make the tests pass.",
          check: "test",
          starter: `export function chunk(array, size) {
  return [array]; // TODO
}

export function uniqueBy(array, keyFn) {
  return array; // TODO
}

export function totalsByCategory(transactions) {
  return []; // TODO
}`,
          tests: `import { test } from "node:test";
import assert from "node:assert/strict";
import { chunk, uniqueBy, totalsByCategory } from "./main.js";

test("chunk splits into groups, last one may be shorter", () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunk([], 3), []);
  assert.deepEqual(chunk([1, 2], 5), [[1, 2]]);
});

test("chunk rejects a non-positive size", () => {
  assert.throws(() => chunk([1], 0), RangeError);
});

test("uniqueBy keeps the first item per key", () => {
  const users = [{ id: 1, n: "a" }, { id: 2, n: "b" }, { id: 1, n: "c" }];
  assert.deepEqual(uniqueBy(users, (u) => u.id), [{ id: 1, n: "a" }, { id: 2, n: "b" }]);
  assert.deepEqual(uniqueBy(["A", "a", "B"], (s) => s.toLowerCase()), ["A", "B"]);
});

test("totalsByCategory sums and sorts descending", () => {
  const tx = [
    { category: "food", amount: 30 },
    { category: "rent", amount: 500 },
    { category: "food", amount: 45 },
    { category: "fun", amount: 75 },
  ];
  assert.deepEqual(totalsByCategory(tx), [["rent", 500], ["food", 75], ["fun", 75]]);
});`,
          hints: [
            "`chunk`: loop with `i += size` and `array.slice(i, i + size)`. Throw `new RangeError(...)` first when `size < 1`.",
            "`uniqueBy`: keep a `Set` of seen keys and `filter` items whose key was not seen yet (add it as you go).",
            "`totalsByCategory`: `Object.entries(Object.groupBy(tx, (t) => t.category))`, map each group to its summed amount, then `toSorted` by total.",
          ],
          solution: `export function chunk(array, size) {
  if (size < 1) throw new RangeError("size must be at least 1");
  const groups = [];
  for (let i = 0; i < array.length; i += size) {
    groups.push(array.slice(i, i + size));
  }
  return groups;
}

export function uniqueBy(array, keyFn) {
  const seen = new Set();
  return array.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function totalsByCategory(transactions) {
  const groups = Object.groupBy(transactions, (t) => t.category);
  return Object.entries(groups)
    .map(([category, items]) => [category, items.reduce((sum, t) => sum + t.amount, 0)])
    .toSorted((a, b) => b[1] - a[1]);
}`,
          explain: "Three small utilities that show up everywhere. `uniqueBy` uses a `filter` with a deliberate side effect on a local `Set`, which is fine because it never leaks. The sort is stable (guaranteed since ES2019), so equal totals keep their insertion order (`food` before `fun`, as the test expects).",
        },
      ],
      interview: [
        {
          q: "Which array methods mutate the original array?",
          a: "`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill` and `copyWithin`. `map`, `filter`, `slice`, `concat`, `flat` and the newer `toSorted`, `toReversed`, `toSpliced` and `with` return new arrays.",
        },
        {
          q: "Why does `[10, 9, 1].sort()` return `[1, 10, 9]`?",
          a: "Without a comparator `sort` converts the elements to strings and compares UTF-16 code units, so \"10\" comes before \"9\". Pass `(a, b) => a - b` for numbers. Also note that `sort` mutates and is stable since ES2019.",
        },
        {
          q: "What is the difference between `slice` and `splice`?",
          a: "`slice(start, end)` returns a shallow copy of a range and does not change the array. `splice(start, deleteCount, ...items)` removes and/or inserts in place and returns the removed elements.",
        },
      ],
    },
  ],
};

export default level;
