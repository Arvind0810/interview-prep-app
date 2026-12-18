// Linux & Bash · Level 2 — Text processing. Schema: see src/data/practice/index.js.
// The lessons share one small web access log so each tool's strengths are easy to compare.
const ACCESS_LOG = `printf '%s\\n' \\
  '10.0.0.1 GET /api/users 200 120' \\
  '10.0.0.2 GET /api/orders 500 340' \\
  '10.0.0.1 POST /api/orders 201 95' \\
  '10.0.0.3 GET /health 200 2' \\
  '10.0.0.2 GET /api/users 200 110' \\
  '10.0.0.4 DELETE /api/orders/7 403 15' \\
  '10.0.0.1 GET /api/orders 500 410' \\
  '10.0.0.3 GET /health 200 3' > access.log`;

const level = {
  id: "linux-text",
  title: "Text processing",
  summary: "grep, cut, sort, uniq, sed, awk, find and xargs: turning logs and files into answers with one pipeline.",
  lessons: [
    {
      id: "grep-and-regex",
      title: "grep & regular expressions",
      summary: "Search lines with patterns, count, invert, show context, and match whole words or extended regex.",
      minutes: 25,
      setup: ACCESS_LOG,
      theory: [
        { type: "p", text: "`grep pattern file` prints every line that matches a **regular expression**. It is the first tool you reach for in logs, config files and code. Each log line here is `ip method path status ms`." },
        { type: "code", label: "the flags you use daily", code: `grep 500 access.log          # lines containing 500
grep -c 500 access.log       # count them
grep -v /health access.log   # invert: lines NOT matching
grep -i error app.log        # ignore case
grep -n TODO *.js            # with line numbers
grep -r "apiKey" src/        # search a directory tree
grep -E ' (4|5)[0-9]{2} ' access.log   # extended regex: 4xx or 5xx status
grep -o '/api/[a-z]*' access.log      # print only the matching part` },
        { type: "list", items: [
          "In a regex, `.` is any character, `^` and `$` anchor the start and end of a line, `[0-9]` is a class, `*` repeats the previous item zero or more times.",
          "`-E` enables extended syntax: `+`, `?`, `{n}`, `|` and `( )` without backslashes.",
          "`-w` matches whole words, `-F` treats the pattern as a fixed string (no regex), which is faster and safer for user input.",
        ] },
        { type: "warn", text: "`grep 500` also matches `1500 ms` or an id `5001`. Anchor your pattern to the field you mean, for example `' 500 '` with surrounding spaces, or use awk to compare a specific column." },
        { type: "tip", text: "`grep -c` counts lines, not occurrences. To count every occurrence use `grep -o pattern file | wc -l`." },
      ],
      example: {
        title: "Counting and inverting",
        code: `grep -c ' 500 ' access.log
grep -v /health access.log | wc -l`,
        output: `2
6`,
        notes: [
          "Two requests failed with status 500. Six lines remain once the two health checks are removed.",
        ],
      },
      challenges: [
        {
          id: "client-errors",
          title: "Find the 4xx and 5xx responses",
          task: "Print every line whose status is a 4xx or 5xx code, using one extended regex.",
          starter: `grep ' 500 ' access.log`,
          expected: `10.0.0.2 GET /api/orders 500 340
10.0.0.4 DELETE /api/orders/7 403 15
10.0.0.1 GET /api/orders 500 410`,
          hints: ["`-E` lets you write alternation with `|`.", "`grep -E ' (4|5)[0-9]{2} ' access.log`."],
          solution: `grep -E ' (4|5)[0-9]{2} ' access.log`,
          explain: "The spaces anchor the match to the status column, and `(4|5)[0-9]{2}` is any three-digit code starting with 4 or 5. The 403 is a client error the starter missed.",
        },
        {
          id: "only-paths",
          title: "Print only the matching part",
          task: "Print just the `/api/...` path of every API request, one per line, in log order. Use `grep -o`.",
          starter: `grep /api access.log`,
          expected: `/api/users
/api/orders
/api/orders
/api/users
/api/orders/7
/api/orders`,
          hints: ["`-o` prints only the part of the line that matched.", "A path is `/api/` followed by letters, digits and slashes: `/api/[a-z0-9/]*`."],
          solution: `grep -o '/api/[a-z0-9/]*' access.log`,
          explain: "`-o` turns grep into an extractor. Combined with `sort | uniq -c` (next lesson), it becomes a quick \"top endpoints\" report.",
        },
        {
          id: "count-ip",
          title: "Count one client's requests exactly",
          task: "Count the requests from the IP `10.0.0.1` only. Anchor the pattern so that, for example, `10.0.0.10` would never match.",
          starter: `grep -c 10.0.0 access.log`,
          expected: `3`,
          hints: ["`^` anchors to the start of the line, and the IP is followed by a space.", "Escape the dots, or use `-F` with a fixed string plus anchoring via a space: `grep -c '^10\\.0\\.0\\.1 ' access.log`."],
          solution: `grep -c '^10\\.0\\.0\\.1 ' access.log`,
          explain: "An unescaped `.` matches any character, and without anchoring `10.0.0.1` matches inside `10.0.0.12`. The `^` and the trailing space pin it to the first field.",
        },
      ],
      interview: [
        { q: "How would you find all 5xx errors in a log and count them?", a: "grep -cE ' 5[0-9]{2} ' access.log, anchoring the pattern to the status field so it does not match numbers elsewhere in the line. For structured logs, awk '$4 >= 500' or jq is more precise." },
        { q: "What is the difference between grep, grep -E and grep -F?", a: "grep uses basic regular expressions where +, ?, | and grouping need backslashes. grep -E uses extended regex where they work directly. grep -F matches fixed strings with no regex at all, which is faster and safe for arbitrary user input." },
        { q: "How do you search a whole codebase for a string, ignoring a directory?", a: "grep -rn \"pattern\" . --exclude-dir=node_modules (or use ripgrep, which respects .gitignore by default). -r recurses and -n shows line numbers." },
      ],
    },
    {
      id: "cut-sort-uniq",
      title: "cut, sort & uniq",
      summary: "Pick columns, sort numerically or by field, deduplicate, and build the classic top-N report.",
      minutes: 25,
      setup: ACCESS_LOG,
      theory: [
        { type: "p", text: "Many questions about a log are \"which values, how often?\". Three small tools answer them: `cut` extracts columns, `sort` orders lines, and `uniq` collapses **adjacent** duplicates (so it always comes after `sort`)." },
        { type: "code", label: "the toolkit", code: `cut -d' ' -f1 access.log            # field 1, splitting on spaces
cut -d, -f2,4 data.csv               # fields 2 and 4 of a CSV
sort file                            # alphabetical
sort -n file                         # numeric
sort -k5,5n -r access.log            # by field 5, numerically, descending
sort -u file                         # sorted and unique
uniq -c                              # prefix each line with its count (input must be sorted)` },
        { type: "h", text: "The top-N pipeline" },
        { type: "code", label: "most frequent values", code: `cut -d' ' -f1 access.log | sort | uniq -c | sort -rn | head -3` },
        { type: "warn", text: "Without `-n`, `sort` compares text: `95` sorts after `410` because `9` > `4`. Use `-n` for numbers, and `-k` to sort by a specific field rather than the whole line." },
        { type: "tip", text: "`uniq -c` pads its counts with spaces. Pipe through `awk '{print $2, $1}'` or `sed 's/^ *//'` when you need clean output." },
      ],
      example: {
        title: "Unique clients",
        code: `cut -d' ' -f1 access.log | sort -u
cut -d' ' -f1 access.log | sort -u | wc -l`,
        output: `10.0.0.1
10.0.0.2
10.0.0.3
10.0.0.4
4`,
        notes: ["`sort -u` sorts and removes duplicates in one step."],
      },
      challenges: [
        {
          id: "top-clients",
          title: "Requests per client, busiest first",
          task: "Print `count ip` for each client, busiest first, ties broken by IP ascending. Strip the leading spaces `uniq -c` adds.",
          starter: `cut -d' ' -f1 access.log | uniq -c`,
          expected: `3 10.0.0.1
2 10.0.0.2
2 10.0.0.3
1 10.0.0.4`,
          hints: ["`uniq -c` needs sorted input.", "Then `sort -k1,1nr -k2,2` and strip spaces with `sed 's/^ *//'`."],
          solution: `cut -d' ' -f1 access.log | sort | uniq -c | sed 's/^ *//' | sort -k1,1nr -k2,2`,
          explain: "The starter's `uniq -c` only merged adjacent duplicates, so the same IP was counted in several pieces. Sort first, count, then sort by the count (numeric, reversed) with the IP as tie-breaker.",
        },
        {
          id: "slowest-three",
          title: "The three slowest requests",
          task: "Print the three lines with the largest response time (field 5), slowest first.",
          starter: `sort -r access.log | head -3`,
          expected: `10.0.0.1 GET /api/orders 500 410
10.0.0.2 GET /api/orders 500 340
10.0.0.1 GET /api/users 200 120`,
          hints: ["Sort by field 5 only, numerically, in reverse: `-k5,5nr`.", "`-t' '` sets the separator if you need it; spaces are the default."],
          solution: `sort -k5,5nr access.log | head -3`,
          explain: "`-k5,5` restricts the key to the fifth field, `n` compares numerically and `r` reverses. The starter sorted whole lines as text, which ranks by IP address.",
        },
        {
          id: "distinct-methods",
          title: "Which HTTP methods appear?",
          task: "Print the distinct HTTP methods (field 2) in alphabetical order, one per line.",
          starter: `cut -d' ' -f2 access.log`,
          expected: `DELETE
GET
POST`,
          hints: ["`cut -d' ' -f2` extracts the method.", "`sort -u` sorts and deduplicates."],
          solution: `cut -d' ' -f2 access.log | sort -u`,
          explain: "`cut` plus `sort -u` is the shell equivalent of `SELECT DISTINCT method`.",
        },
      ],
      interview: [
        { q: "Why must uniq be preceded by sort?", a: "uniq only collapses adjacent identical lines, so duplicates that are not next to each other are counted separately. Sorting first brings identical lines together; sort -u combines both steps when you do not need counts." },
        { q: "How do you find the 10 most frequent IP addresses in an access log?", a: "cut -d' ' -f1 access.log | sort | uniq -c | sort -rn | head -10 (or awk '{print $1}' instead of cut for whitespace-separated logs)." },
        { q: "Why does sort put 95 after 410, and how do you fix it?", a: "By default sort compares lexically, character by character, so 9 > 4. Use sort -n for numeric comparison, and -k to choose the field to sort on." },
      ],
    },
    {
      id: "sed-editing",
      title: "sed: stream editing",
      summary: "Substitute text, edit files in place, delete or print line ranges, and use capture groups.",
      minutes: 25,
      setup: `printf '%s\\n' 'APP_ENV=development' 'DB_HOST=localhost' 'DB_PORT=5432' '# DEBUG=true' 'LOG_LEVEL=debug' > app.conf`,
      theory: [
        { type: "p", text: "`sed` applies editing commands to each line of a stream. Its most common job is **substitution**: `s/old/new/` replaces the first match on each line, `s/old/new/g` replaces all of them." },
        { type: "code", label: "everyday sed", code: `sed 's/localhost/db.internal/' app.conf     # print the edited text
sed -i 's/debug/info/' app.conf             # edit the file in place (GNU sed)
sed '/^#/d' app.conf                        # delete comment lines
sed -n '2,3p' app.conf                      # print only lines 2 to 3
sed -E 's/^([A-Z_]+)=.*/\\1/' app.conf       # capture groups: keep only the keys
sed 's#/usr/local#/opt#g' paths.txt         # any delimiter avoids escaping slashes` },
        { type: "list", items: [
          "Without `-i`, sed never changes the file; it prints the result. Check the output first, then add `-i`.",
          "An address before the command limits it: `/^DB_/s/=.*/=x/` only edits lines starting with `DB_`.",
          "`-E` enables extended regex, so groups are `( )` and references are `\\1`, `\\2`.",
        ] },
        { type: "warn", text: "`sed -i` differs between GNU (Linux) and BSD (macOS) sed: macOS needs `sed -i ''`. In scripts meant for both, write to a temporary file and `mv` it, or use a portable tool." },
        { type: "tip", text: "For config files, prefer anchoring on the key: `s/^LOG_LEVEL=.*/LOG_LEVEL=info/` changes exactly one setting whatever its current value." },
      ],
      example: {
        title: "Substitute and strip comments",
        code: `sed 's/localhost/db.internal/' app.conf | sed '/^#/d'`,
        output: `APP_ENV=development
DB_HOST=db.internal
DB_PORT=5432
LOG_LEVEL=debug`,
        notes: ["Nothing changed on disk: without `-i`, sed only prints."],
      },
      challenges: [
        {
          id: "set-log-level",
          title: "Change one setting in place",
          task: "Edit `app.conf` in place so `LOG_LEVEL` is `info`, whatever its current value. A check prints the file.",
          check: "verify",
          starter: `sed 's/debug/info/' app.conf`,
          verify: `cat app.conf`,
          expected: `APP_ENV=development
DB_HOST=localhost
DB_PORT=5432
# DEBUG=true
LOG_LEVEL=info`,
          hints: ["`-i` edits the file instead of printing.", "Anchor on the key: `s/^LOG_LEVEL=.*/LOG_LEVEL=info/`."],
          solution: `sed -i 's/^LOG_LEVEL=.*/LOG_LEVEL=info/' app.conf`,
          explain: "The starter only printed, and its pattern `debug` would also have changed any other line containing that word. Anchoring on `^LOG_LEVEL=` targets exactly the setting.",
        },
        {
          id: "only-keys",
          title: "Extract the keys",
          task: "Print only the setting names (the part before `=`) of the non-comment lines.",
          starter: `sed '/^#/d' app.conf`,
          expected: `APP_ENV
DB_HOST
DB_PORT
LOG_LEVEL`,
          hints: ["Delete comments first, then substitute.", "`sed -E '/^#/d; s/=.*//'`."],
          solution: `sed -E '/^#/d; s/=.*//' app.conf`,
          explain: "Two commands separated by `;`: delete comment lines, then remove everything from `=` to the end. (`cut -d= -f1` would also work once comments are gone.)",
        },
        {
          id: "lines-two-to-three",
          title: "Print a range of lines",
          task: "Print only lines 2 and 3 of `app.conf`.",
          starter: `head -n 3 app.conf`,
          expected: `DB_HOST=localhost
DB_PORT=5432`,
          hints: ["`-n` stops sed from printing every line.", "`sed -n '2,3p' app.conf`."],
          solution: `sed -n '2,3p' app.conf`,
          explain: "`-n` suppresses the default output and `p` prints only the addressed lines. It is the quickest way to look at a slice of a large file.",
        },
      ],
      interview: [
        { q: "How do you replace a string in a file in place with sed?", a: "sed -i 's/old/new/g' file on GNU sed (macOS needs sed -i '' ...). Without -i sed prints the result and leaves the file alone, which is a good way to preview the change." },
        { q: "How do you change a config value regardless of its current value?", a: "Anchor on the key and replace the whole line: sed -i 's/^KEY=.*/KEY=new/' file. Matching only the old value is fragile and can hit other lines." },
        { q: "What are capture groups in sed?", a: "Parts of the pattern in parentheses (with -E) that can be referred to in the replacement as \\1, \\2, and so on, for example sed -E 's/^([a-z]+)=(.*)/\\2=\\1/' to swap keys and values." },
      ],
    },
    {
      id: "awk-columns",
      title: "awk: columns, filters & totals",
      summary: "Select fields, filter on numeric conditions, sum and group with associative arrays.",
      minutes: 30,
      setup: ACCESS_LOG,
      theory: [
        { type: "p", text: "`awk` reads input line by line, splits each line into fields `$1`, `$2`, ... (whitespace by default), and runs `pattern { action }` rules. It handles the questions grep and cut cannot: numeric comparisons, sums, averages, group-by." },
        { type: "code", label: "awk patterns", code: `awk '{print $1, $3}' access.log               # columns 1 and 3
awk '$4 >= 500' access.log                     # lines where field 4 is >= 500
awk '{sum += $5} END {print sum}' access.log   # total of field 5
awk -F, '{print $2}' data.csv                  # comma-separated
awk '{n[$1]++} END {for (ip in n) print ip, n[ip]}' access.log   # count per value` },
        { type: "list", items: [
          "`NR` is the line number, `NF` the number of fields, `$NF` the last field.",
          "`BEGIN { }` runs before any input, `END { }` after the last line, which is where totals are printed.",
          "Associative arrays (`n[$1]++`) are awk's group-by. Their iteration order is unspecified, so pipe to `sort` when order matters.",
        ] },
        { type: "warn", text: "Write awk programs in **single quotes**. In double quotes, the shell would expand `$1` and `$4` as its own positional parameters before awk ever sees them." },
        { type: "tip", text: "`printf` in awk formats numbers: `printf \"%.1f\\n\", total / NR` prints one decimal place." },
      ],
      example: {
        title: "Filter numerically and total",
        code: `awk '$4 >= 400 {print $3, $4}' access.log
awk '{ms += $5} END {print ms}' access.log`,
        output: `/api/orders 500
/api/orders/7 403
/api/orders 500
1095`,
        notes: ["`$4 >= 400` compares as numbers, which grep cannot do."],
      },
      challenges: [
        {
          id: "average-latency",
          title: "Average response time",
          task: "Print the average of field 5 over all requests, with one decimal place.",
          starter: `awk '{ms += $5} END {print ms}' access.log`,
          expected: `136.9`,
          hints: ["`NR` in the `END` block is the number of lines read.", "`printf \"%.1f\\n\", ms / NR`."],
          solution: `awk '{ms += $5} END {printf "%.1f\\n", ms / NR}' access.log`,
          explain: "1095 ms over 8 requests is 136.875, printed as 136.9. Accumulating during the scan and finishing in `END` is the core awk pattern.",
        },
        {
          id: "time-per-path",
          title: "Total time per endpoint",
          task: "Sum field 5 per path (field 3) and print `path total`, sorted by path.",
          starter: `awk '{print $3, $5}' access.log`,
          expected: `/api/orders 845
/api/orders/7 15
/api/users 230
/health 5`,
          hints: ["Use an array keyed by the path: `t[$3] += $5`.", "Print in `END` with `for (p in t)`, then pipe to `sort`."],
          solution: `awk '{t[$3] += $5} END {for (p in t) print p, t[p]}' access.log | sort`,
          explain: "This is `GROUP BY path SUM(ms)` in one line. The `sort` is needed because awk does not promise any order when iterating an array.",
        },
        {
          id: "slow-gets",
          title: "Combine two conditions",
          task: "Print the IP and time of GET requests that took more than 90 ms, in log order. The starter also lets a slow POST through.",
          starter: `awk '$5 > 90 {print $1, $5}' access.log`,
          expected: `10.0.0.1 120
10.0.0.2 340
10.0.0.2 110
10.0.0.1 410`,
          hints: ["Combine conditions with `&&`.", "`$2 == \"GET\" && $5 > 90`."],
          solution: `awk '$2 == "GET" && $5 > 90 {print $1, $5}' access.log`,
          explain: "The starter also printed the 95 ms POST. `&&` adds the method condition. String comparison uses `\"GET\"` in double quotes inside the single-quoted program.",
        },
      ],
      interview: [
        { q: "When would you use awk instead of grep or cut?", a: "When you need numeric comparisons, arithmetic (sums, averages), per-key aggregation, or to reformat several fields at once. grep only filters by pattern and cut only extracts columns." },
        { q: "How do you sum a column with awk?", a: "awk '{s += $N} END {print s}' file, where N is the column number. Use -F to set a different field separator, for example -F, for CSV." },
        { q: "Why must awk programs be in single quotes on the command line?", a: "So the shell does not expand $1, $2 and other dollar expressions as its own variables before awk runs. Single quotes pass the program to awk literally." },
      ],
    },
    {
      id: "find-and-xargs",
      title: "find & xargs",
      summary: "Search the file tree by name, type, size and age, and act on the results safely.",
      minutes: 25,
      setup: `mkdir -p app/src app/logs app/node_modules/lib
printf 'a\\n' > app/src/index.js
printf 'b\\n' > app/src/util.js
printf 'c\\n' > app/node_modules/lib/dep.js
head -c 2048 /dev/zero > app/logs/old.log
printf 'x\\n' > app/logs/today.log
printf 'n\\n' > "app/src/my notes.txt"`,
      theory: [
        { type: "p", text: "`find` walks a directory tree and prints every path matching a set of tests. It is how you locate files by name, type, size or age, and act on them." },
        { type: "code", label: "common find tests", code: `find app -name '*.js'                   # by name (quote the pattern!)
find app -type d                        # directories only (f for files)
find app -size +1k                      # larger than 1 KiB
find app -mtime +7                      # modified more than 7 days ago
find app -name node_modules -prune -o -name '*.js' -print   # skip a directory
find app -name '*.log' -delete          # delete matches (careful)` },
        { type: "h", text: "Acting on results" },
        { type: "list", items: [
          "`-exec cmd {} +` runs `cmd` with many paths at once; `{} \\;` runs it once per path.",
          "`xargs` turns lines of input into arguments: `find ... | xargs wc -l`. File names with spaces break it unless you use **null separators**: `find ... -print0 | xargs -0 ...`.",
        ] },
        { type: "warn", text: "Quote the pattern in `-name '*.js'`. Unquoted, the shell may expand `*.js` against the current directory before find sees it, and you search for the wrong names." },
        { type: "tip", text: "Run a `find` without `-delete` or `-exec rm` first and read the list. Then add the action." },
      ],
      example: {
        title: "Find by type and size",
        code: `find app -type f -name '*.js' | sort
find app -type f -size +1k`,
        output: `app/node_modules/lib/dep.js
app/src/index.js
app/src/util.js
app/logs/old.log`,
        notes: ["`-size +1k` means more than 1 KiB; only the 2 KiB log qualifies."],
      },
      challenges: [
        {
          id: "skip-node-modules",
          title: "Search without node_modules",
          task: "List the `.js` files under `app`, skipping anything inside `node_modules`, sorted.",
          starter: `find app -name '*.js' | sort`,
          expected: `app/src/index.js
app/src/util.js`,
          hints: ["`-prune` stops find descending into a directory.", "`find app -name node_modules -prune -o -name '*.js' -print`."],
          solution: `find app -name node_modules -prune -o -name '*.js' -print | sort`,
          explain: "`-prune` marks the directory as not-to-be-entered, `-o` means OR, and the explicit `-print` applies only to the second branch. On big projects this also makes the search much faster.",
        },
        {
          id: "count-lines-safely",
          title: "Count lines in files with spaces in their names",
          task: "Print the total number of lines across every `.txt` and `.js` file under `app/src` using `find` and `xargs`, safe for names with spaces. Print only the total line, as `N total`.",
          starter: `find app/src -type f | xargs wc -l | tail -n 1`,
          expected: `3 total`,
          hints: ["Use null separators on both sides: `-print0` and `xargs -0`.", "`wc -l` prints a `total` line at the end; strip leading spaces with `sed 's/^ *//'`."],
          solution: `find app/src -type f -print0 | xargs -0 wc -l | tail -n 1 | sed 's/^ *//'`,
          explain: "Without `-print0`/`-0`, `my notes.txt` became two arguments, `my` and `notes.txt`, both of which do not exist. Null bytes cannot appear in file names, so they are the only fully safe separator.",
          allowExit: true,
        },
        {
          id: "delete-logs",
          title: "Delete the log files",
          task: "Delete every `.log` file under `app`. A check lists the remaining files.",
          check: "verify",
          starter: `find app -name '*.log'`,
          verify: `find app -type f | sort`,
          expected: `app/node_modules/lib/dep.js
app/src/index.js
app/src/my notes.txt
app/src/util.js`,
          hints: ["Check the list first, then add the action.", "`find app -name '*.log' -delete`."],
          solution: `find app -name '*.log' -delete`,
          explain: "`-delete` removes exactly what the same command listed a moment ago. Keeping the dry run and the destructive run identical except for the action is the safest habit.",
        },
      ],
      interview: [
        { q: "How do you safely handle file names with spaces when piping find into another command?", a: "Use find ... -print0 | xargs -0 cmd, or find ... -exec cmd {} +. Null separators cannot appear in file names, while newline or space separation breaks on names containing them." },
        { q: "How would you delete log files older than 7 days?", a: "find /var/log/app -name '*.log' -mtime +7 -delete, after first running it without -delete to review the list. Often logrotate is the better long-term answer." },
        { q: "What is the difference between -exec cmd {} \\; and -exec cmd {} +?", a: "With \\; find runs the command once per file. With + it passes as many files as fit into one command line, like xargs, which is much faster for many files." },
      ],
    },
  ],
};

export default level;
