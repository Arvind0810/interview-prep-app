// MongoDB · Level 2 — Querying & modeling. Schema: see src/data/practice/index.js.
// Every setup starts with db.dropDatabase() and declares no variables. Answers print one stable line.
const level = {
  id: "mongo-querying-modeling",
  title: "Querying & modeling",
  summary: "Nested documents, array queries, regex, types and $expr, then how to shape documents and enforce the shape with validation.",
  lessons: [
    {
      id: "nested-documents",
      title: "Nested documents & dot notation",
      summary: "Query and update fields inside embedded documents without matching or overwriting the whole thing.",
      minutes: 25,
      setup: `db.dropDatabase()
db.employees.insertMany([
  { _id: 1, name: "Asha Rao", contact: { email: "asha@corp.com", phone: "98200" }, address: { city: "Mumbai", pin: "400001" }, manager: { id: 10, name: "Dev Menon" } },
  { _id: 2, name: "Ravi Kumar", contact: { email: "ravi@corp.com" }, address: { city: "Delhi", pin: "110001" }, manager: { id: 10, name: "Dev Menon" } },
  { _id: 3, name: "Meera Iyer", contact: { email: "meera@corp.com", phone: "98400" }, address: { city: "Chennai", pin: "600001" }, manager: { id: 12, name: "Isha Nair" } },
  { _id: 4, name: "Kabir Shah", contact: { email: "kabir@corp.com" }, address: { city: "Mumbai", pin: "400050" }, manager: { id: 12, name: "Isha Nair" } },
  { _id: 5, name: "Nisha Patel", contact: { email: "nisha@corp.com", phone: "98900" }, address: { city: "Pune", pin: "411001" }, manager: { id: 10, name: "Dev Menon" } },
  { _id: 6, name: "Dev Menon", contact: { email: "dev@corp.com" }, address: { city: "Delhi", pin: "110002" } }
])`,
      theory: [
        { type: "p", text: "A field can hold another document. That is **embedding**, and it is the feature that lets one document carry everything an application reads together, instead of spreading it over several tables and joining it back." },
        { type: "code", label: "reaching inside with dot notation", code: `db.employees.find({ "address.city": "Delhi" })                 // a nested field
db.employees.find({ "manager.id": { $gt: 10 } })                // operators work the same way
db.employees.find({}, { "contact.email": 1, name: 1 })          // project one nested field
db.employees.updateOne({ _id: 1 }, { $set: { "contact.phone": "99999" } })` },
        { type: "h", text: "Two traps with embedded documents" },
        { type: "list", items: [
          "**Whole-document equality is exact.** `find({ address: { city: \"Mumbai\" } })` only matches a document whose `address` is *exactly* `{ city: \"Mumbai\" }`: same fields, same values, **same field order**. These employees also have a `pin`, so nothing matches. Use dot notation: `{ \"address.city\": \"Mumbai\" }`.",
          "**`$set` on a parent replaces everything under it.** `$set: { contact: { phone: \"99999\" } }` writes a brand new `contact` and the email is gone. `$set: { \"contact.phone\": \"99999\" }` changes just that one field.",
        ] },
        { type: "warn", text: "Quotes matter. `{ address.city: \"Mumbai\" }` without quotes is a syntax error in JavaScript. Any key with a dot needs quotes, in filters, projections and update paths." },
        { type: "h", text: "Missing parents" },
        { type: "p", text: "Dev Menon has no `manager` at all. A filter such as `{ \"manager.id\": { $gt: 10 } }` simply does not match him, because there is no value to compare, and `$set: { \"manager.id\": 5 }` on him would create the `manager` document on the fly." },
        { type: "tip", text: "Embedding works best when the inner data is read together with the parent and belongs to just that parent: an address, contact details, a line item inside an order. Level 2's modeling lesson covers when to reference instead." },
      ],
      example: {
        title: "Whole-document match versus dot notation",
        code: `print(db.employees.countDocuments({ address: { city: "Mumbai" } }), db.employees.countDocuments({ "address.city": "Mumbai" }))
print(JSON.stringify(db.employees.findOne({ _id: 1 }, { _id: 0, "contact.email": 1, "address.city": 1 })))`,
        output: `0 2
{"contact":{"email":"asha@corp.com"},"address":{"city":"Mumbai"}}`,
        notes: [
          "The first count is 0 because every `address` also has a `pin`, so none equals `{ city: \"Mumbai\" }` exactly.",
          "A projection with dot notation returns only that nested field, still wrapped in its parent document.",
        ],
      },
      challenges: [
        {
          id: "delhi-employees",
          title: "Filter on a nested field",
          task: "Print the names of employees whose address city is Delhi, in `_id` order.",
          starter: `const names = db.employees.find({}).sort({ _id: 1 }).toArray().map((e) => e.name)
print(names.join(", "))`,
          expected: `Ravi Kumar, Dev Menon`,
          hints: [
            "Nested fields are addressed with a dot, inside quotes.",
            "`{ \"address.city\": \"Delhi\" }`.",
          ],
          solution: `const names = db.employees.find({ "address.city": "Delhi" }).sort({ _id: 1 }).toArray().map((e) => e.name)
print(names.join(", "))`,
          explain: "Dot notation walks into the `address` document and compares only the `city` field, so the `pin` does not matter.",
        },
        {
          id: "pune-trap",
          title: "Fix the whole-document match",
          task: "The starter tries to count employees in Pune by matching the whole `address`, and finds none. Make it count them (one person lives in Pune).",
          starter: `print(db.employees.countDocuments({ address: { city: "Pune" } }))`,
          expected: `1`,
          hints: [
            "The stored address also has a `pin`, so the whole-document match fails.",
            "Match the one field instead: `\"address.city\"`.",
          ],
          solution: `print(db.employees.countDocuments({ "address.city": "Pune" }))`,
          explain: "Comparing a field to a document compares the document as a whole, field for field and in the same order. Almost every time you want dot notation instead.",
        },
        {
          id: "update-one-nested-field",
          title: "Change one nested field only",
          task: "Set Asha's (`_id: 1`) `contact.phone` to `\"99999\"` without losing her email. The starter overwrites the whole `contact`. Print her `contact` with `JSON.stringify`.",
          starter: `db.employees.updateOne({ _id: 1 }, { $set: { contact: { phone: "99999" } } })
print(JSON.stringify(db.employees.findOne({ _id: 1 }).contact))`,
          expected: `{"email":"asha@corp.com","phone":"99999"}`,
          hints: [
            "Setting `contact` replaces the whole embedded document.",
            "Use the dotted path `\"contact.phone\"` as the key inside `$set`.",
          ],
          solution: `db.employees.updateOne({ _id: 1 }, { $set: { "contact.phone": "99999" } })
print(JSON.stringify(db.employees.findOne({ _id: 1 }).contact))`,
          explain: "With a dotted path, MongoDB updates just that leaf and leaves the siblings alone. The starter's version silently deleted the email, which is a very common production bug.",
        },
        {
          id: "manager-id-range",
          title: "An operator on a nested number",
          task: "Print the names of employees whose manager's `id` is greater than 11, in `_id` order. Dev Menon has no manager and must not appear.",
          starter: `const names = db.employees.find({}).sort({ _id: 1 }).toArray().map((e) => e.name)
print(names.join(", "))`,
          expected: `Meera Iyer, Kabir Shah`,
          hints: [
            "Operators go inside the field's value, as usual.",
            "`{ \"manager.id\": { $gt: 11 } }`.",
          ],
          solution: `const names = db.employees.find({ "manager.id": { $gt: 11 } }).sort({ _id: 1 }).toArray().map((e) => e.name)
print(names.join(", "))`,
          explain: "Meera and Kabir report to manager 12. Dev has no `manager.id` to compare, so the filter skips him. A missing field never satisfies a comparison operator.",
        },
      ],
      interview: [
        { q: "Why does find({ address: { city: \"Mumbai\" } }) not match a document with address { city: \"Mumbai\", pin: \"400001\" }?", a: "Equality against an embedded document compares the whole document: the same fields, values and field order. The stored address has an extra field, so it is not equal. To match on one field use dot notation: { \"address.city\": \"Mumbai\" }." },
        { q: "What is the difference between $set: { contact: { phone: x } } and $set: { \"contact.phone\": x }?", a: "The first replaces the whole contact document, deleting every other field in it (such as email). The second sets only the phone field inside contact and leaves its siblings, creating contact if it does not exist." },
        { q: "What happens to a filter on a nested field when the parent document is missing?", a: "There is nothing to compare, so comparison operators do not match. Only operators that test for absence, such as { \"manager.id\": { $exists: false } } or null equality, match those documents." },
      ],
    },
    {
      id: "array-queries",
      title: "Querying arrays",
      summary: "Match any element, all of several, an exact size, and the $elemMatch trap on arrays of documents.",
      minutes: 30,
      setup: `db.dropDatabase()
db.recipes.insertMany([
  { _id: 1, name: "Masala Dosa", tags: ["breakfast", "vegan", "south-indian"], ratings: [5, 4, 5], ingredients: [{ item: "rice", grams: 200 }, { item: "lentils", grams: 100 }, { item: "potato", grams: 150 }] },
  { _id: 2, name: "Paneer Tikka", tags: ["starter", "vegetarian", "grill"], ratings: [4, 4, 5, 3], ingredients: [{ item: "paneer", grams: 250 }, { item: "yogurt", grams: 100 }] },
  { _id: 3, name: "Dal Tadka", tags: ["main", "vegan", "comfort"], ratings: [5, 5], ingredients: [{ item: "lentils", grams: 150 }, { item: "ghee", grams: 20 }] },
  { _id: 4, name: "Egg Curry", tags: ["comfort", "egg", "main"], ratings: [3, 4, 2], ingredients: [{ item: "egg", grams: 300 }, { item: "tomato", grams: 200 }] },
  { _id: 5, name: "Fruit Salad", tags: ["dessert", "vegan"], ratings: [], ingredients: [{ item: "mango", grams: 200 }, { item: "banana", grams: 150 }] }
])`,
      theory: [
        { type: "p", text: "A query on an array field applies to the **elements**. The filter `{ tags: \"vegan\" }` means \"the array contains the value `vegan`\", and operators such as `{ ratings: { $gt: 4 } }` mean \"at least one element is greater than 4\". Most array queries need no special syntax at all." },
        { type: "code", label: "array operators", code: `db.recipes.find({ tags: "vegan" })                          // contains this element
db.recipes.find({ tags: { $all: ["vegan", "comfort"] } })    // contains all of these (any order)
db.recipes.find({ ratings: { $size: 3 } })                   // exactly 3 elements
db.recipes.find({ "tags.0": "main" })                        // the element at index 0
db.recipes.find({ tags: ["main", "comfort"] })               // the WHOLE array, exactly, in order` },
        { type: "h", text: "$elemMatch: one element must satisfy every condition" },
        { type: "p", text: "When an array holds documents, a filter with several conditions on its fields is checked **across the array**: one element may satisfy the first condition and a different element the second. `$elemMatch` forces all the conditions onto the **same element**." },
        { type: "code", label: "the difference", code: `// matches if SOME ingredient is lentils AND SOME ingredient (maybe another one) is over 120 g
db.recipes.find({ "ingredients.item": "lentils", "ingredients.grams": { $gt: 120 } })

// matches only if ONE ingredient is lentils AND over 120 g
db.recipes.find({ ingredients: { $elemMatch: { item: "lentils", grams: { $gt: 120 } } } })` },
        { type: "warn", text: "`$size` accepts only an exact number, never a range. To query \"more than 3 ratings\" you need `{ \"ratings.3\": { $exists: true } }` or a stored count field that you keep up to date." },
        { type: "tip", text: "`$in` works on arrays too: `{ tags: { $in: [\"egg\", \"grill\"] } }` matches a recipe with **any** of those tags, while `$all` needs **every** one." },
      ],
      example: {
        title: "Any element, any of several, and the empty array",
        code: `const names = (filter) => db.recipes.find(filter).sort({ _id: 1 }).toArray().map((r) => r.name).join(", ")
print(names({ tags: "vegan" }))
print(names({ tags: { $in: ["egg", "grill"] } }))
print(names({ ratings: { $size: 0 } }))`,
        output: `Masala Dosa, Dal Tadka, Fruit Salad
Paneer Tikka, Egg Curry
Fruit Salad`,
        notes: [
          "Three recipes carry the tag `vegan`. A single filter value is enough to search inside an array.",
          "`$size: 0` finds the recipe with no ratings yet.",
        ],
      },
      challenges: [
        {
          id: "vegan-and-comfort",
          title: "Contains all of these values",
          task: "Print the names of recipes tagged **both** `vegan` and `comfort`.",
          starter: `const names = db.recipes.find({ tags: "vegan" }).sort({ _id: 1 }).toArray().map((r) => r.name)
print(names.join(", "))`,
          expected: `Dal Tadka`,
          hints: [
            "`{ tags: \"vegan\" }` only checks one value.",
            "`$all` takes a list and requires every value to be present.",
          ],
          solution: `const names = db.recipes.find({ tags: { $all: ["vegan", "comfort"] } }).sort({ _id: 1 }).toArray().map((r) => r.name)
print(names.join(", "))`,
          explain: "`$all` is the array equivalent of AND. Written as `{ tags: \"vegan\", tags: \"comfort\" }` the second key would overwrite the first, which is why `$all` exists.",
        },
        {
          id: "exactly-three-ratings",
          title: "An exact array length",
          task: "Print the names of recipes that have exactly three ratings, in `_id` order.",
          starter: `const names = db.recipes.find({}).sort({ _id: 1 }).toArray().map((r) => r.name)
print(names.join(", "))`,
          expected: `Masala Dosa, Egg Curry`,
          hints: [
            "There is an operator for the number of elements in an array.",
            "`{ ratings: { $size: 3 } }`.",
          ],
          solution: `const names = db.recipes.find({ ratings: { $size: 3 } }).sort({ _id: 1 }).toArray().map((r) => r.name)
print(names.join(", "))`,
          explain: "`$size` compares the array length to a single number. Paneer Tikka has four ratings and Dal Tadka two, so neither matches.",
        },
        {
          id: "lentils-over-120",
          title: "One element, two conditions",
          task: "Find recipes with a **single ingredient** that is `lentils` and weighs more than 120 grams. The starter wrongly also returns Masala Dosa (lentils are 100 g there; the 200 g is the rice). Print the names.",
          starter: `const names = db.recipes.find({ "ingredients.item": "lentils", "ingredients.grams": { $gt: 120 } }).sort({ _id: 1 }).toArray().map((r) => r.name)
print(names.join(", "))`,
          expected: `Dal Tadka`,
          hints: [
            "The starter checks the two conditions on different elements.",
            "`$elemMatch` applies all its conditions to the same element.",
          ],
          solution: `const names = db.recipes.find({ ingredients: { $elemMatch: { item: "lentils", grams: { $gt: 120 } } } }).sort({ _id: 1 }).toArray().map((r) => r.name)
print(names.join(", "))`,
          explain: "In Masala Dosa, one ingredient is lentils (100 g) and another, rice, is over 120 g. Dotted conditions are matched independently, so the dosa passed. `$elemMatch` requires lentils *and* more than 120 g in the same ingredient.",
        },
        {
          id: "main-first-tag",
          title: "Match by array position",
          task: "Print the names of recipes whose **first** tag is `main`, in `_id` order.",
          starter: `const names = db.recipes.find({ tags: "main" }).sort({ _id: 1 }).toArray().map((r) => r.name)
print(names.join(", "))`,
          expected: `Dal Tadka`,
          hints: [
            "The starter finds `main` anywhere in the array, which also returns Egg Curry (its tags end with `main`).",
            "Array positions are addressed like nested fields, by index.",
            "`{ \"tags.0\": \"main\" }`.",
          ],
          solution: `const names = db.recipes.find({ "tags.0": "main" }).sort({ _id: 1 }).toArray().map((r) => r.name)
print(names.join(", "))`,
          explain: "`tags.0` is the first element. Egg Curry is tagged `main` too, but at the end of its list, so only a positional match leaves it out. Use positions only when the order of the array carries meaning.",
        },
      ],
      interview: [
        { q: "How does a filter like { ratings: { $gt: 4 } } behave on an array field?", a: "The comparison is applied to each element, and the document matches if at least one element satisfies it. So { ratings: { $gt: 4 } } means \"some rating is above 4\", not \"the array is greater than 4\"." },
        { q: "When do you need $elemMatch?", a: "When the array contains documents (or you put several conditions on the same array of scalars) and all conditions must hold for one single element. Without it, MongoDB checks each condition separately across the array, so different elements can satisfy different conditions and the document matches by accident." },
        { q: "What is the difference between $all and $in on an array field?", a: "$all requires every listed value to be present in the array (AND). $in requires at least one of the listed values to be present (OR). { tags: { $all: [\"a\", \"b\"] } } needs both a and b; { tags: { $in: [\"a\", \"b\"] } } needs either." },
      ],
    },
    {
      id: "operators-types-expr",
      title: "Regex, types, null & $expr",
      summary: "Pattern matching, filtering by BSON type, telling null from missing, and comparing two fields of one document.",
      minutes: 25,
      setup: `db.dropDatabase()
db.contacts.insertMany([
  { _id: 1, name: "Asha Rao", email: "asha@corp.com", phone: "98200-11111", budget: 100, spent: 40 },
  { _id: 2, name: "asha mehta", email: "ASHA.M@gmail.com", phone: null, budget: 50, spent: 80 },
  { _id: 3, name: "Ravi Kumar", email: "ravi@corp.com", budget: 70, spent: 70 },
  { _id: 4, name: "Rina Kapoor", email: "rina@gmail.com", phone: "99999-22222", budget: 20, spent: 5 },
  { _id: 5, name: "Kabir Shah", email: "kabir@corp.com", phone: 12345, budget: 10, spent: 10 }
])`,
      theory: [
        { type: "h", text: "Regular expressions" },
        { type: "p", text: "`{ field: /pattern/flags }` (or `{ $regex: \"pattern\", $options: \"i\" }`) matches strings against a regular expression. The `i` flag ignores case." },
        { type: "list", items: [
          "A pattern **anchored at the start** and case-sensitive, like `/^asha/`, can use an index efficiently.",
          "Unanchored patterns (`/gmail/`) and case-insensitive ones (`/^asha/i`) scan every index key or every document, so they are slow on big collections.",
          "For real text search use a **text index** (Level 4) or Atlas Search instead of regex.",
        ] },
        { type: "h", text: "Types, null and missing are three different things" },
        { type: "code", label: "telling them apart", code: `db.contacts.find({ phone: null })                    // phone is null OR the field is missing
db.contacts.find({ phone: { $exists: false } })      // the field is missing
db.contacts.find({ phone: { $type: "null" } })       // the field is present and null
db.contacts.find({ phone: { $type: "string" } })     // a string
db.contacts.find({ phone: { $type: "number" } })     // int, long, double or decimal` },
        { type: "p", text: "`$type` accepts a type name (`\"string\"`, `\"int\"`, `\"date\"`, `\"objectId\"`, `\"array\"`) or the numeric code. `\"number\"` is an alias that matches every numeric type. Mixed types in one field are legal and usually a data-quality bug, so `$type` is a good way to find them." },
        { type: "h", text: "$expr: compare fields of the same document" },
        { type: "p", text: "A normal filter compares a field with a constant. To compare two fields of the same document, wrap an aggregation expression in `$expr`: `{ $expr: { $gte: [\"$spent\", \"$budget\"] } }`. Field names are written as strings starting with `$`." },
        { type: "warn", text: "`$expr` cannot use an index for most comparisons between two fields, so it scans. If you filter on it a lot, store the result (for example an `overBudget` flag) and index that." },
      ],
      example: {
        title: "null, missing and type side by side",
        code: `const count = (filter) => db.contacts.countDocuments(filter)
print(count({ phone: null }), count({ phone: { $exists: false } }), count({ phone: { $type: "null" } }))
print(count({ phone: { $type: "string" } }), count({ phone: { $type: "number" } }))`,
        output: `2 1 1
2 1`,
        notes: [
          "`{ phone: null }` finds two documents: Asha Mehta (explicit `null`) and Ravi (field missing). The other two filters tell those apart.",
          "Kabir's phone was saved as the number 12345, the kind of inconsistency `$type` can find.",
        ],
      },
      challenges: [
        {
          id: "asha-any-case",
          title: "Names that start with asha, any case",
          task: "Print the names that begin with `asha`, ignoring case, in `_id` order.",
          starter: `const names = db.contacts.find({}).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          expected: `Asha Rao, asha mehta`,
          hints: [
            "A regular expression literal works as a filter value.",
            "`^` anchors at the start and the `i` flag ignores case: `/^asha/i`.",
          ],
          solution: `const names = db.contacts.find({ name: /^asha/i }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          explain: "Both \"Asha Rao\" and \"asha mehta\" match once case is ignored. Remember the cost: a case-insensitive regex cannot use a normal index efficiently. Storing a lowercase copy of the field, or using a case-insensitive index, is the production answer.",
        },
        {
          id: "numeric-phones",
          title: "Find the badly typed phone",
          task: "One contact has a phone saved as a number instead of a string. Print their name.",
          starter: `const names = db.contacts.find({ phone: { $type: "string" } }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          expected: `Kabir Shah`,
          hints: [
            "The starter lists the string phones instead.",
            "`\"number\"` is the type alias that covers int, long, double and decimal.",
          ],
          solution: `const names = db.contacts.find({ phone: { $type: "number" } }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          explain: "`$type` is how you hunt for mixed-type fields. Number-versus-string phone values break sorting, regex and equality in ways that are hard to spot by eye.",
        },
        {
          id: "explicit-null",
          title: "Null is not the same as missing",
          task: "Count the contacts whose `phone` is present and explicitly `null` (not those with no `phone` field). Print the number.",
          starter: `print(db.contacts.countDocuments({ phone: null }))`,
          expected: `1`,
          hints: [
            "`{ phone: null }` also matches documents where the field is absent, so it counts 2.",
            "`{ $type: \"null\" }` only matches a stored null.",
          ],
          solution: `print(db.contacts.countDocuments({ phone: { $type: "null" } }))`,
          explain: "Equality with `null` is deliberately forgiving: it matches both null values and missing fields. When the distinction matters, use `$type: \"null\"` for stored nulls and `$exists: false` for absent fields.",
        },
        {
          id: "over-budget",
          title: "Compare two fields",
          task: "Print the names of contacts who have spent **at least** as much as their `budget`, in `_id` order.",
          starter: `const names = db.contacts.find({}).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          expected: `asha mehta, Ravi Kumar, Kabir Shah`,
          hints: [
            "A plain filter cannot compare two fields. Wrap an expression in `$expr`.",
            "`{ $expr: { $gte: [\"$spent\", \"$budget\"] } }`.",
          ],
          solution: `const names = db.contacts.find({ $expr: { $gte: ["$spent", "$budget"] } }).sort({ _id: 1 }).toArray().map((c) => c.name)
print(names.join(", "))`,
          explain: "Inside `$expr`, `\"$spent\"` and `\"$budget\"` refer to the fields of the document being tested. Asha Mehta overspent (80 of 50) and Ravi and Kabir spent exactly their budget, so `$gte` includes all three.",
        },
      ],
      interview: [
        { q: "Why is a regex query often slow, and when can it use an index?", a: "A regex has to be evaluated against each candidate string. A case-sensitive pattern anchored at the start (/^abc/) can use an index range scan on the prefix. Unanchored or case-insensitive patterns have to examine every index key or document. For text search use a text index or Atlas Search." },
        { q: "How do you distinguish a null field from a missing field?", a: "{ field: null } matches both. { field: { $exists: false } } matches only documents without the field, and { field: { $type: \"null\" } } matches only documents where it is present and null." },
        { q: "How do you compare two fields of the same document in a query?", a: "Use $expr with an aggregation comparison, for example { $expr: { $gt: [\"$spent\", \"$budget\"] } }. It evaluates per document, usually cannot use an index for the field-to-field comparison, and is better replaced by a stored, indexed flag if it is a hot query." },
      ],
    },
    {
      id: "modeling-patterns",
      title: "Modeling: embed, reference & patterns",
      summary: "When to embed and when to reference, then the extended reference, computed and bucket patterns in practice.",
      minutes: 30,
      setup: `db.dropDatabase()
db.customers.insertMany([{ _id: 1, name: "Asha Rao" }, { _id: 2, name: "Ravi Kumar" }])
db.orders.insertMany([
  { _id: "o1", customerId: 1, items: [{ sku: "pen", qty: 3, price: 10 }, { sku: "book", qty: 1, price: 250 }] },
  { _id: "o2", customerId: 2, items: [{ sku: "bag", qty: 1, price: 900 }] },
  { _id: "o3", customerId: 1, items: [{ sku: "pen", qty: 10, price: 10 }, { sku: "ink", qty: 2, price: 60 }, { sku: "pad", qty: 1, price: 45 }] }
])`,
      theory: [
        { type: "p", text: "In MongoDB the schema follows the **queries**, not the other way round. The central decision is whether related data lives **inside** one document (embedded) or in **separate documents that point at each other** (referenced). Neither is always right." },
        { type: "list", items: [
          "**Embed** when the data is read together, the inner data belongs to one parent, and it is bounded: order line items, an address, a handful of tags. One read returns everything, and one document is updated atomically.",
          "**Reference** (store the other document's `_id`) when the related data is large or unbounded, is shared by many parents, or changes independently: a customer's orders, comments on a popular post. A reference costs a second query (or a `$lookup`).",
          "Many-to-many relations are usually modeled with an **array of ids** on one or both sides.",
        ] },
        { type: "h", text: "Patterns worth knowing" },
        { type: "list", items: [
          "**Extended reference**: copy the few fields you display most (a customer's name) into the referencing document, so the common read needs no second query. The price is keeping the copies in sync.",
          "**Computed**: store a result you would otherwise recompute on every read (item count, running total) and update it when the data changes.",
          "**Bucket**: group a stream of small records (sensor readings) into one document per time window, instead of one document per reading. Fewer documents, smaller indexes.",
          "**Subset**: embed only the most-read slice of a large list (the latest 10 reviews) and keep the rest in another collection.",
        ] },
        { type: "h", text: "Updating with a pipeline" },
        { type: "p", text: "An update can take an **aggregation pipeline** (an array) instead of an operator document, which lets you compute new values from existing fields in one atomic step: `updateMany({}, [{ $set: { itemCount: { $size: \"$items\" } } }])`. Note the square brackets." },
        { type: "warn", text: "Duplicated data is a decision, not a free lunch: every copy of a customer's name must be updated when the name changes. Copy only fields that rarely change, and only where the read benefit is real." },
        { type: "tip", text: "Ask three questions per relationship: How many on each side? Are they read together? Does the inner data change independently? Embedded answers (few, together, no) point to embedding; the opposite answers point to references." },
      ],
      example: {
        title: "A reference followed by a computed field",
        code: `const customer = db.customers.findOne({ name: "Ravi Kumar" })
print(db.orders.countDocuments({ customerId: customer._id }))
db.orders.updateMany({}, [{ $set: { itemCount: { $size: "$items" } } }])
print(db.orders.find().sort({ _id: 1 }).toArray().map((o) => o._id + "=" + o.itemCount).join(" "))`,
        output: `1
o1=2 o2=1 o3=3`,
        notes: [
          "Two reads follow the reference: one for the customer, one for their orders. A `$lookup` (Level 3) can do it in one round trip.",
          "The update pipeline reads each order's `items` array and stores its length, in a single atomic pass per document.",
        ],
      },
      challenges: [
        {
          id: "follow-reference",
          title: "Follow a reference",
          task: "Find Asha's orders by looking her up first, then querying orders by `customerId`. Print the order ids in order, separated by commas.",
          starter: `const customer = db.customers.findOne({ name: "Asha Rao" })
// TODO: find this customer's orders using customer._id
const ids = []
print(ids.join(", "))`,
          expected: `o1, o3`,
          hints: [
            "Orders keep the customer's `_id` in `customerId`.",
            "`db.orders.find({ customerId: customer._id })`, sorted by `_id`, then map to the ids.",
          ],
          solution: `const customer = db.customers.findOne({ name: "Asha Rao" })
const ids = db.orders.find({ customerId: customer._id }).sort({ _id: 1 }).toArray().map((o) => o._id)
print(ids.join(", "))`,
          explain: "Referencing is two simple reads: the parent, then the children by its `_id`. An index on `orders.customerId` (Level 4) keeps the second read fast however many orders exist.",
        },
        {
          id: "extended-reference",
          title: "Copy the customer name onto each order",
          task: "Add a `customerName` field to every order, copied from its customer (the extended reference pattern). A second query prints the names in order id order.",
          check: "verify",
          starter: `print("orders not updated yet")`,
          verify: `print(db.orders.find().sort({ _id: 1 }).toArray().map((o) => o.customerName).join(", "))`,
          expected: `Asha Rao, Ravi Kumar, Asha Rao`,
          hints: [
            "Loop over the orders and look up each customer with `findOne`.",
            "`db.orders.find().forEach((order) => { ... })`, then `updateOne` with `$set`.",
          ],
          solution: `db.orders.find().forEach((order) => {
  const customer = db.customers.findOne({ _id: order.customerId })
  db.orders.updateOne({ _id: order._id }, { $set: { customerName: customer.name } })
})`,
          explain: "Now an order list can show who ordered without touching `customers`. The trade-off is that renaming a customer means updating all of their orders as well, which is fine for rarely-changing data like a name.",
        },
        {
          id: "computed-counts",
          title: "Store item counts and unit totals",
          task: "Using one update with a pipeline, add `itemCount` (the number of items in the order) and `units` (the sum of the items' `qty`) to every order. A second query prints `id:itemCount:units` for each.",
          check: "verify",
          starter: `print("orders not updated yet")`,
          verify: `print(db.orders.find().sort({ _id: 1 }).toArray().map((o) => o._id + ":" + o.itemCount + ":" + o.units).join(" "))`,
          expected: `o1:2:4 o2:1:1 o3:3:13`,
          hints: [
            "Pass an array as the second argument of `updateMany` so you can use expressions.",
            "`$size: \"$items\"` counts elements; `$sum: \"$items.qty\"` adds up a field across them.",
          ],
          solution: `db.orders.updateMany({}, [
  { $set: { itemCount: { $size: "$items" }, units: { $sum: "$items.qty" } } }
])`,
          explain: "`$items.qty` collects the `qty` of every element into an array, and `$sum` adds that array up: 3 + 1 for o1, 1 for o2, 10 + 2 + 1 for o3. Storing the result means reports do not need to recompute it for every order.",
        },
        {
          id: "bucket-readings",
          title: "One document per hour, not per reading",
          task: "Three temperature readings (21.5, 21.7 and 22.1) arrive for sensor `s1` in the hour `\"2024-05-01T10\"`. Store them with the **bucket pattern**: one document per sensor and hour, with a `values` array and a `count`. A second query prints how many documents exist and the `count`.",
          check: "verify",
          starter: `for (const value of [21.5, 21.7, 22.1]) {
  db.readings.insertOne({ sensor: "s1", hour: "2024-05-01T10", value })
}`,
          verify: `print(db.readings.countDocuments(), db.readings.findOne().count)`,
          expected: `1 3`,
          hints: [
            "Use `updateOne` with the same filter every time: sensor and hour.",
            "`upsert: true` creates the bucket on the first reading; `$push` appends the value; `$inc` bumps `count`.",
          ],
          solution: `for (const value of [21.5, 21.7, 22.1]) {
  db.readings.updateOne(
    { sensor: "s1", hour: "2024-05-01T10" },
    { $push: { values: value }, $inc: { count: 1 } },
    { upsert: true }
  )
}`,
          explain: "The first call creates the hourly document; the next two find it and append. A sensor reporting every second now produces 24 documents a day instead of 86,400, and the index is correspondingly smaller. Level 6 shows MongoDB's built-in time series collections, which do this for you.",
        },
      ],
      interview: [
        { q: "How do you decide between embedding and referencing?", a: "Embed when the data is read together with its parent, belongs to just that parent and is bounded in size. Reference when the data is large or unbounded, shared between parents, or changes on its own. The access patterns decide: model for the queries the application runs most." },
        { q: "What is the extended reference pattern and its downside?", a: "Copy a few frequently displayed fields from the referenced document (such as a customer's name) into the referencing document, so the common read avoids a second query or join. The downside is that the copies can go stale and must be updated when the source changes, so copy only fields that rarely change." },
        { q: "Why use the bucket pattern for time series data?", a: "One document per measurement means huge numbers of tiny documents and a large index. Grouping measurements by a time window (and sensor) into one document with an array reduces document count, index size and per-document overhead, and makes range reads cheaper. Native time series collections apply the same idea automatically." },
      ],
    },
    {
      id: "schema-validation",
      title: "Schema validation with $jsonSchema",
      summary: "Enforce required fields, types and ranges at the database, and change or relax the rules safely.",
      minutes: 25,
      setup: `db.dropDatabase()
db.createCollection("members", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "email"],
      properties: {
        name: { bsonType: "string", minLength: 2 },
        email: { bsonType: "string", pattern: "^.+@.+$" },
        age: { bsonType: "int", minimum: 18, maximum: 120 },
        plan: { enum: ["free", "pro", "team"] }
      }
    }
  }
})
db.members.insertMany([
  { _id: 1, name: "Asha Rao", email: "asha@corp.com", age: 31, plan: "pro" },
  { _id: 2, name: "Ravi Kumar", email: "ravi@corp.com", plan: "free" }
])`,
      theory: [
        { type: "p", text: "MongoDB is schemaless by default, but you can attach **validation rules** to a collection. They are checked on every insert and update, so even a buggy service cannot write a malformed document. The rules are written as a `$jsonSchema` (the JSON Schema standard with BSON types) or as ordinary query operators." },
        { type: "code", label: "creating a validated collection", code: `db.createCollection("members", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "email"],
      properties: {
        name: { bsonType: "string", minLength: 2 },
        age: { bsonType: "int", minimum: 18 },
        plan: { enum: ["free", "pro", "team"] }
      }
    }
  }
})` },
        { type: "h", text: "How strict is it?" },
        { type: "list", items: [
          "`validationAction: \"error\"` (the default) **rejects** a write that breaks the rules with error **121** (`DocumentValidationFailed`). `\"warn\"` lets it through and writes a warning to the server log.",
          "`validationLevel: \"strict\"` (the default) checks every insert and update. `\"moderate\"` only validates updates to documents that already comply, so old bad documents can still be edited while you clean them up.",
          "Extra fields are allowed unless you add `additionalProperties: false`.",
        ] },
        { type: "h", text: "Changing the rules later" },
        { type: "code", label: "collMod", code: `db.runCommand({ collMod: "members", validationAction: "warn" })
db.runCommand({ collMod: "members", validator: { $jsonSchema: { /* new rules */ } } })` },
        { type: "p", text: "A new validator is **not** applied to documents already stored; it only affects future writes. To find existing documents that would fail a rule, use `$jsonSchema` as a query operator: `find({ $nor: [{ $jsonSchema: schema }] })`." },
        { type: "warn", text: "Numbers need care. In `mongosh`, `18` is an `int` but `18.5` is a `double`, so `bsonType: \"int\"` rejects the second. Use `bsonType: \"number\"` to accept every numeric type, and `\"long\"` or `\"decimal\"` where you really mean them." },
        { type: "tip", text: "Validation is the last line of defence, not the user experience. Validate in the application first for friendly messages, and keep the database rules for the invariants that must never break." },
      ],
      example: {
        title: "A rejected write and its error",
        code: `try {
  db.members.insertOne({ name: "Z", email: "z@corp.com" })
} catch (err) {
  print(err.code)
}
print(db.members.countDocuments())`,
        output: `121
2`,
        notes: [
          "`name: \"Z\"` is one character, shorter than `minLength: 2`, so the insert is refused and nothing is written.",
          "Error 121 is the code to look for in application error handling.",
        ],
      },
      challenges: [
        {
          id: "provoke-121",
          title: "Break a rule on purpose",
          task: "Insert a member whose `age` is `17` (the minimum is 18) with a valid name and email. Catch the error and print its code.",
          starter: `try {
  // TODO: insert a member with age 17
} catch (err) {
  print(err.code)
}`,
          expected: `121`,
          hints: [
            "The insert goes inside the `try` block.",
            "`db.members.insertOne({ name: \"Kabir Shah\", email: \"kabir@corp.com\", age: 17 })`.",
          ],
          solution: `try {
  db.members.insertOne({ name: "Kabir Shah", email: "kabir@corp.com", age: 17 })
} catch (err) {
  print(err.code)
}`,
          explain: "The database enforces `minimum: 18` regardless of which service sends the write. The `catch` is where you would translate the error into a clean 400 response.",
        },
        {
          id: "fix-the-document",
          title: "Make the document valid",
          task: "The starter's member is rejected and prints `rejected`. Change the document so the insert succeeds and prints `inserted`. Fix the data; do not change the rules.",
          starter: `try {
  db.members.insertOne({ name: "Kabir Shah", email: "kabir.corp.com", age: 17.5, plan: "enterprise" })
  print("inserted")
} catch (err) {
  print("rejected")
}`,
          expected: `inserted`,
          hints: [
            "Three fields break the rules: the email pattern, the age type and range, and the plan.",
            "The email needs an `@`, the age must be a whole number of at least 18, and the plan must be `free`, `pro` or `team`.",
          ],
          solution: `try {
  db.members.insertOne({ name: "Kabir Shah", email: "kabir@corp.com", age: 18, plan: "pro" })
  print("inserted")
} catch (err) {
  print("rejected")
}`,
          explain: "`17.5` is a double and below the minimum, the email has no `@`, and `enterprise` is not in the enum, so any one of them would reject the document. The validator reports a single failure, not a list, so fix them all.",
        },
        {
          id: "warn-instead-of-error",
          title: "Relax validation to warn only",
          task: "Switch the collection's `validationAction` to `warn` using `collMod`, then insert a document with no `email`. It must be accepted. Print the member count.",
          starter: `try {
  db.members.insertOne({ name: "Nisha Patel" })
} catch (err) {
  // rejected while validationAction is error
}
print(db.members.countDocuments())`,
          expected: `3`,
          hints: [
            "`db.runCommand({ collMod: \"members\", ... })` changes collection options.",
            "Set `validationAction: \"warn\"` before the insert.",
          ],
          solution: `db.runCommand({ collMod: "members", validationAction: "warn" })
try {
  db.members.insertOne({ name: "Nisha Patel" })
} catch (err) {
  // rejected while validationAction is error
}
print(db.members.countDocuments())`,
          explain: "In `warn` mode invalid documents are stored and a message goes to the server log. It is useful while introducing validation to an existing collection, so you can see how much data would fail before you start rejecting writes.",
        },
        {
          id: "find-violations",
          title: "Which existing documents would fail?",
          task: "You are about to make `age` required. Find the members that would fail that rule today by using `$jsonSchema` inside `$nor`. Print their names.",
          starter: `const names = db.members.find({ name: "nobody" }).toArray().map((m) => m.name)
print(names.join(", "))`,
          expected: `Ravi Kumar`,
          hints: [
            "`$jsonSchema` works as a query operator, not only as a validator.",
            "`{ $nor: [{ $jsonSchema: { required: [\"age\"] } }] }` matches documents that do *not* satisfy the schema.",
          ],
          solution: `const names = db.members.find({ $nor: [{ $jsonSchema: { required: ["age"] } }] }).toArray().map((m) => m.name)
print(names.join(", "))`,
          explain: "Only Ravi has no `age`. Running this check before tightening a validator tells you how much existing data needs fixing, because a new validator is never applied retroactively to stored documents.",
        },
      ],
      interview: [
        { q: "How does MongoDB validation work and what happens to documents that already exist?", a: "A $jsonSchema (or query-operator) validator is attached to the collection and checked on inserts and updates. Changing it affects future writes only; existing documents are not rechecked, and with validationLevel \"moderate\" updates to already-invalid documents are not validated either." },
        { q: "What is the difference between validationAction error and warn?", a: "error rejects a write that fails validation with code 121 (DocumentValidationFailed). warn lets the write through and logs a warning, which is useful when introducing rules to a collection that may contain data that would not pass." },
        { q: "If MongoDB is flexible, why add validation?", a: "Flexibility without any rules lets every service drift: missing required fields, wrong types, typos in enum values. Validation puts the invariants that must always hold (required fields, types, ranges, allowed values) in one place, the database, so no client can write a malformed document." },
      ],
    },
  ],
};

export default level;
