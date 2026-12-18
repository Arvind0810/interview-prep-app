// Linux & Bash · Level 3 — Bash scripting. Schema: see src/data/practice/index.js.
// Answers are whole scripts run with `bash answer.sh`; arguments, where a challenge needs them, are set with `set --`.
const level = {
  id: "linux-scripting",
  title: "Bash scripting",
  summary: "Variables and expansions, tests and conditionals, loops and arrays, functions, exit codes, strict mode and traps.",
  lessons: [
    {
      id: "variables-and-expansion",
      title: "Variables & parameter expansion",
      summary: "Assigning and using variables, defaults, string operations, command substitution and arithmetic.",
      minutes: 25,
      setup: `printf 'report-2024-05.csv\\n' > latest.txt`,
      theory: [
        { type: "p", text: "A variable is assigned with **no spaces** around `=` (`name=value`) and read with `$name` or `${name}`. Everything is a string; Bash only treats values as numbers inside arithmetic `$(( ))`." },
        { type: "code", label: "expansions you will use", code: `name="world"; echo "hello $name"
file=$(cat latest.txt)                # command substitution: the output of a command
echo "\${PORT:-8080}"                  # default if PORT is unset or empty
echo "\${DB_URL:?DB_URL is required}"  # abort with an error if unset or empty
echo "\${file%.csv}"                   # remove a suffix  -> report-2024-05
echo "\${file#report-}"                # remove a prefix  -> 2024-05.csv
echo "\${file^^}"                      # upper case
echo "\${#file}"                       # length
echo $(( 7 * 6 ))                     # arithmetic -> 42` },
        { type: "list", items: [
          "`export NAME=value` makes a variable visible to child processes (commands you start); a plain assignment stays in the current shell.",
          "Positional parameters: `$1`, `$2` ... are arguments, `$#` is how many, `\"$@\"` is all of them, each kept as one word.",
          "`$?` is the exit status of the last command, `$$` is the shell's process id.",
        ] },
        { type: "warn", text: "`name = value` (with spaces) is not an assignment: Bash runs a command called `name` with the arguments `=` and `value`. It is the most common first-script error." },
        { type: "tip", text: "Use `${VAR:-default}` for optional settings and `${VAR:?message}` for required ones at the top of a script. The script then documents and enforces its own configuration." },
      ],
      example: {
        title: "Defaults, trimming and arithmetic",
        code: `file=$(cat latest.txt)
echo "\${file%.csv}"
echo "port \${PORT:-8080}"
echo $(( \${#file} * 2 ))`,
        output: `report-2024-05
port 8080
36`,
        notes: ["`${#file}` is 18 characters, doubled with arithmetic expansion."],
      },
      challenges: [
        {
          id: "month-from-name",
          title: "Extract the month from a file name",
          task: "Read the file name from `latest.txt` and print only its date part (`2024-05`), using prefix and suffix removal, no external tools.",
          starter: `file=$(cat latest.txt)
echo "$file"`,
          expected: `2024-05`,
          hints: ["`${var#prefix}` removes a prefix, `${var%suffix}` a suffix.", "Do it in two steps: strip `report-`, then strip `.csv`."],
          solution: `file=$(cat latest.txt)
month=\${file#report-}
echo "\${month%.csv}"`,
          explain: "Parameter expansion edits strings inside Bash itself, with no `sed` or `cut` process. In loops over many files that difference adds up.",
        },
        {
          id: "required-setting",
          title: "Fail fast on a missing setting",
          task: "The script must stop with an error if `DB_URL` is not set, **before** it prints `connecting`. Make it so, using parameter expansion. (It runs with `DB_URL` unset, so it should print nothing on stdout and exit non-zero.)",
          starter: `echo "connecting to $DB_URL"`,
          expected: ``,
          allowExit: true,
          hints: ["`${VAR:?message}` aborts the script when VAR is unset or empty.", "Put `: \"${DB_URL:?DB_URL is required}\"` on the first line (`:` is a no-op command)."],
          solution: `: "\${DB_URL:?DB_URL is required}"
echo "connecting to $DB_URL"`,
          explain: "The starter happily printed `connecting to ` with an empty URL and carried on. `${DB_URL:?}` prints the message to stderr and exits, so a misconfigured deploy fails loudly at the first line.",
        },
        {
          id: "sum-arguments",
          title: "Add up the arguments",
          task: "The script is called with the numbers `3 4 5` (set by the first line). Print their sum using arithmetic expansion.",
          starter: `set -- 3 4 5
echo "$@"`,
          expected: `12`,
          hints: ["Loop over `\"$@\"` and add each to a total with `$(( ))`.", "`total=$(( total + n ))`."],
          solution: `set -- 3 4 5
total=0
for n in "$@"; do
  total=$(( total + n ))
done
echo "$total"`,
          explain: "`set --` replaces the positional parameters, a handy way to test argument handling. `$(( ))` does integer arithmetic; for decimals use `bc` or `awk`.",
        },
      ],
      interview: [
        { q: "What is the difference between $* and \"$@\"?", a: "\"$@\" expands to every argument as a separate word, preserving arguments that contain spaces. $* (and \"$*\") joins them into one string. Use \"$@\" to pass arguments through to another command." },
        { q: "How do you give a variable a default value, or require it?", a: "${VAR:-default} expands to default when VAR is unset or empty. ${VAR:=default} also assigns it. ${VAR:?message} aborts the script with the message when it is unset or empty." },
        { q: "What is the difference between a shell variable and an environment variable?", a: "A shell variable exists only in the current shell. export makes it an environment variable, which is copied into the environment of every child process started afterwards. Children can never change the parent's variables." },
      ],
    },
    {
      id: "tests-and-conditionals",
      title: "Tests & conditionals",
      summary: "if, [[ ]], file and string tests, numeric comparisons, case statements and short-circuit operators.",
      minutes: 25,
      setup: `mkdir -p data
printf 'x\\n' > data/input.csv
: > data/empty.csv`,
      theory: [
        { type: "p", text: "`if` runs a command and takes the **then** branch when its exit status is 0. The command is usually a test: `[[ ... ]]` in Bash (or the older, more fragile `[ ... ]`)." },
        { type: "code", label: "tests", code: `if [[ -f data/input.csv ]]; then echo exists; fi
[[ -d dir ]]        # is a directory          [[ -s file ]]   # exists and is not empty
[[ -x file ]]       # executable               [[ -z "$s" ]]   # empty string
[[ "$a" == "$b" ]]  # string equality          [[ $s == *.csv ]]  # glob match
[[ $s =~ ^[0-9]+$ ]]                           # regex match
(( count > 10 ))    # arithmetic comparison (or [[ $count -gt 10 ]])` },
        { type: "code", label: "case and short-circuits", code: `case "$1" in
  start|run) echo starting ;;
  stop)      echo stopping ;;
  *)         echo "usage: $0 start|stop" >&2; exit 2 ;;
esac

mkdir -p out && echo ready     # run the second only if the first succeeds
grep -q x file || echo missing # run the second only if the first fails` },
        { type: "warn", text: "`[[ $a > $b ]]` compares **strings**, so `10 > 9` is false. Compare numbers with `(( a > b ))` or `-gt`, `-lt`, `-eq`." },
        { type: "tip", text: "Use `grep -q` in conditions: it prints nothing and exits as soon as it finds a match, so `if grep -q ERROR log; then` is both quiet and fast." },
      ],
      example: {
        title: "File tests",
        code: `for f in data/input.csv data/empty.csv data/missing.csv; do
  if [[ -s $f ]]; then echo "$f has data"
  elif [[ -e $f ]]; then echo "$f is empty"
  else echo "$f is missing"; fi
done`,
        output: `data/input.csv has data
data/empty.csv is empty
data/missing.csv is missing`,
        notes: ["`-s` is true only for a file with content; `-e` for anything that exists."],
      },
      challenges: [
        {
          id: "numeric-compare",
          title: "Compare numbers, not strings",
          task: "Print `big` when `count` is greater than 9, otherwise `small`. `count` is 10, so the answer is `big`; the starter gets it wrong.",
          starter: `count=10
if [[ $count < 9 ]]; then echo small; else echo big; fi
if [[ $count > 9 ]]; then echo big; else echo small; fi`,
          expected: `big`,
          hints: ["Inside `[[ ]]`, `<` and `>` compare text: \"10\" sorts before \"9\".", "Use arithmetic: `if (( count > 9 )); then`."],
          solution: `count=10
if (( count > 9 )); then echo big; else echo small; fi`,
          explain: "As strings, \"10\" comes before \"9\" because `1` < `9`, so the starter printed contradictory answers. `(( ))` compares integers.",
        },
        {
          id: "dispatch-with-case",
          title: "Dispatch on a subcommand",
          task: "The script receives a command as `$1` (the first line sets it to `restart`). Using `case`, print `stopping` then `starting` for `restart`, `starting` for `start`, `stopping` for `stop`, and `unknown` otherwise.",
          starter: `set -- restart
if [[ $1 == start ]]; then echo starting; fi`,
          expected: `stopping
starting`,
          hints: ["`case \"$1\" in pattern) commands ;; esac`.", "`restart) echo stopping; echo starting ;;`."],
          solution: `set -- restart
case "$1" in
  start)   echo starting ;;
  stop)    echo stopping ;;
  restart) echo stopping; echo starting ;;
  *)       echo unknown ;;
esac`,
          explain: "`case` is clearer than a chain of `if`s for subcommands, supports alternatives (`start|run)`) and globs, and the final `*)` catches everything else.",
        },
        {
          id: "only-if-it-worked",
          title: "Run the next step only when it should",
          task: "On one line, create `out/` and, only if that succeeded, print `ready`. On a second line, print `no data` only if `data/input.csv` is empty, using `[[ -s ]]` and `||`. It has content, so only `ready` should appear.",
          starter: `mkdir out; echo ready
echo "no data"`,
          expected: `ready`,
          hints: ["`&&` runs the right side only when the left side succeeded; `||` only when it failed.", "`[[ -s data/input.csv ]] || echo \"no data\"`."],
          solution: `mkdir -p out && echo ready
[[ -s data/input.csv ]] || echo "no data"`,
          explain: "`a && b` and `a || b` are compact conditionals. The starter printed `no data` unconditionally, and would print `ready` even if `mkdir` failed.",
        },
      ],
      interview: [
        { q: "What is the difference between [ ] and [[ ]] in Bash?", a: "[ is a regular command (test), so its arguments undergo word splitting and globbing and unquoted empty variables break it. [[ ]] is Bash syntax: it does not split or glob variables, supports &&, || inside, pattern matching with == and regex with =~. Prefer [[ ]] in Bash scripts." },
        { q: "How does if decide which branch to take?", a: "It runs the command after if and checks its exit status: 0 means true and runs the then branch, anything else runs else. Tests like [[ ]] are commands that exit 0 or 1, but any command (grep -q, mkdir) can be used." },
        { q: "How do you compare numbers in Bash?", a: "Use arithmetic context (( a > b )) or the -gt, -lt, -eq, -ne, -ge, -le operators inside [[ ]]. The < and > operators inside [[ ]] compare strings lexicographically." },
      ],
    },
    {
      id: "loops-and-arrays",
      title: "Loops & arrays",
      summary: "for and while loops, reading a file line by line, and indexed and associative arrays.",
      minutes: 25,
      setup: `printf '%s\\n' 'web-1 up' 'web-2 down' 'db-1 up' 'cache-1 down' > hosts.txt`,
      theory: [
        { type: "code", label: "loops", code: `for f in *.csv; do echo "$f"; done          # over a glob
for i in {1..3}; do echo "$i"; done          # over a range
while IFS= read -r line; do                  # over the lines of a file, safely
  echo "got: $line"
done < hosts.txt
while read -r host state; do ...; done < hosts.txt   # split each line into fields` },
        { type: "list", items: [
          "`IFS= read -r line` keeps leading spaces and backslashes exactly as they are. Plain `read line` trims and interprets them.",
          "`break` leaves a loop, `continue` skips to the next iteration.",
          "Do not write `for line in $(cat file)`: it splits on every space, not on lines.",
        ] },
        { type: "code", label: "arrays", code: `hosts=(web-1 web-2 db-1)
echo "\${hosts[0]}"          # first element
echo "\${#hosts[@]}"         # length
hosts+=(cache-1)            # append
for h in "\${hosts[@]}"; do echo "$h"; done

declare -A port=([web]=80 [db]=5432)   # associative array (a map)
echo "\${port[db]}"` },
        { type: "warn", text: "A `while read` loop fed by a pipe (`cat file | while read ...`) runs in a subshell, so variables set inside it are lost after the loop. Redirect the file into the loop (`done < file`) instead." },
        { type: "tip", text: "`mapfile -t lines < file` reads a whole file into an array, one element per line, in one step." },
      ],
      example: {
        title: "Reading fields line by line",
        code: `while read -r host state; do
  [[ $state == down ]] && echo "ALERT $host"
done < hosts.txt`,
        output: `ALERT web-2
ALERT cache-1`,
        notes: ["`read -r host state` splits each line on whitespace into two variables."],
      },
      challenges: [
        {
          id: "count-up-hosts",
          title: "Count the healthy hosts",
          task: "Count how many hosts are `up` with a `while read` loop, and print `up=N` after the loop. The starter loses the count.",
          starter: `up=0
cat hosts.txt | while read -r host state; do
  [[ $state == up ]] && up=$(( up + 1 ))
done
echo "up=$up"`,
          expected: `up=2`,
          hints: ["The pipe puts the loop in a subshell; changes to `up` vanish when it ends.", "Feed the file with a redirect: `done < hosts.txt`."],
          solution: `up=0
while read -r host state; do
  [[ $state == up ]] && up=$(( up + 1 ))
done < hosts.txt
echo "up=$up"`,
          explain: "Each side of a pipe runs in its own process, so the loop's `up` was a copy. Redirecting the file keeps the loop in the current shell, and the variable survives.",
        },
        {
          id: "array-of-down",
          title: "Collect into an array",
          task: "Collect the names of the hosts that are `down` into an array, then print how many there are and the list joined by commas, as `2: web-2,cache-1`.",
          starter: `down=()
echo "\${#down[@]}: "`,
          expected: `2: web-2,cache-1`,
          hints: ["Append with `down+=(\"$host\")` inside the loop.", "Join with `IFS=,` and `\"${down[*]}\"` (the `*` form joins using the first character of IFS)."],
          solution: `down=()
while read -r host state; do
  [[ $state == down ]] && down+=("$host")
done < hosts.txt
(IFS=,; echo "\${#down[@]}: \${down[*]}")`,
          explain: "`\"${arr[@]}\"` gives separate words, `\"${arr[*]}\"` gives one string joined by the first character of `IFS`. Setting IFS inside `( )` keeps the change from leaking into the rest of the script.",
        },
        {
          id: "port-map",
          title: "Look values up in a map",
          task: "Using an associative array of service ports (`web` 80, `db` 5432, `cache` 6379), print `service:port` for `db` then `cache`.",
          starter: `echo "db:? cache:?"`,
          expected: `db:5432
cache:6379`,
          hints: ["`declare -A port=([web]=80 [db]=5432 [cache]=6379)`.", "Read with `${port[db]}`."],
          solution: `declare -A port=([web]=80 [db]=5432 [cache]=6379)
for s in db cache; do
  echo "$s:\${port[$s]}"
done`,
          explain: "Associative arrays (Bash 4+) are the shell's dictionaries. Note macOS ships Bash 3.2, which lacks them, one more reason to run scripts in a known Linux environment.",
        },
      ],
      interview: [
        { q: "How do you read a file line by line in Bash correctly?", a: "while IFS= read -r line; do ...; done < file. IFS= keeps leading and trailing whitespace, -r stops backslashes being interpreted, and redirecting the file (instead of piping into the loop) keeps variables set inside the loop." },
        { q: "Why do variables set inside cat file | while read ... disappear?", a: "Each part of a pipeline runs in a separate subshell, so the loop modifies a copy of the variables that is discarded when the subshell exits. Redirect the input with done < file, or use lastpipe or process substitution." },
        { q: "What is the difference between \"${arr[@]}\" and \"${arr[*]}\"?", a: "\"${arr[@]}\" expands to each element as a separate word, preserving elements with spaces. \"${arr[*]}\" joins all elements into a single word separated by the first character of IFS." },
      ],
    },
    {
      id: "functions-and-strict-mode",
      title: "Functions, exit codes, strict mode & traps",
      summary: "Write reusable functions, return meaningful exit codes, stop on errors with set -euo pipefail, and clean up with trap.",
      minutes: 30,
      setup: `printf 'alpha\\nbeta\\n' > input.txt`,
      theory: [
        { type: "code", label: "functions", code: `log() { echo "[$1] $2" >&2; }        # write diagnostics to stderr
backup() {
  local src=$1                        # local: does not leak into the caller
  cp "$src" "$src.bak" || return 1    # return sets the function's exit status (0-255)
}
backup config.yml && log info "backed up"` },
        { type: "p", text: "Every command returns an **exit status**: 0 means success, anything else is an error code. Scripts should do the same with `exit N`, so the callers (CI, cron, other scripts) can react." },
        { type: "h", text: "Strict mode" },
        { type: "list", items: [
          "`set -e`: exit as soon as a command fails (with exceptions: conditions, `&&`/`||` chains).",
          "`set -u`: using an unset variable is an error, which catches typos like `$DIRR`.",
          "`set -o pipefail`: a pipeline fails if **any** command in it fails, not just the last one.",
          "Together, `set -euo pipefail` at the top of a script turns silent failures into loud ones.",
        ] },
        { type: "h", text: "Cleaning up with trap" },
        { type: "code", label: "trap", code: `tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT      # runs when the script exits, for any reason
trap 'echo interrupted >&2; exit 130' INT TERM` },
        { type: "warn", text: "`set -e` does not fire inside `if` conditions, on the left of `&&`/`||`, or in a pipeline without `pipefail`. It is a safety net, not a substitute for checking the commands that matter." },
        { type: "tip", text: "Exit codes above 128 mean \"killed by a signal\": 130 is Ctrl-C (SIGINT, 2 + 128), 137 is SIGKILL (9 + 128), often the out-of-memory killer in containers." },
      ],
      example: {
        title: "pipefail makes a failing pipeline visible",
        code: `grep missing nofile.txt | wc -l
echo "without pipefail: $?"
set -o pipefail
grep missing nofile.txt 2>/dev/null | wc -l
echo "with pipefail: $?"`,
        output: `0
without pipefail: 0
0
with pipefail: 2`,
        notes: ["grep failed (status 2: the file does not exist), but without `pipefail` the pipeline reports `wc`'s success."],
      },
      challenges: [
        {
          id: "stop-on-error",
          title: "Stop at the first failure",
          task: "The script copies a file that does not exist and then reports success. Add strict mode so it stops at the failure: nothing should be printed on stdout, and the script must exit non-zero.",
          starter: `cp missing.txt backup.txt 2>/dev/null
echo "backup done"`,
          expected: ``,
          allowExit: true,
          hints: ["`set -e` makes the script exit when a command fails.", "Put `set -euo pipefail` on the first line."],
          solution: `set -euo pipefail
cp missing.txt backup.txt 2>/dev/null
echo "backup done"`,
          explain: "Without strict mode, Bash ignores the failed `cp` and the script reports success, which is how broken backups go unnoticed for months. With `set -e` it exits with `cp`'s status.",
        },
        {
          id: "function-with-return",
          title: "A function that reports failure",
          task: "Write `require_file`, which returns 0 when its argument is a non-empty file and 1 otherwise. Print `ok` or `missing` for `input.txt` and `nope.txt`, as shown.",
          starter: `require_file() {
  echo "TODO"
}
for f in input.txt nope.txt; do
  if require_file "$f"; then echo "$f ok"; else echo "$f missing"; fi
done`,
          expected: `input.txt ok
nope.txt missing`,
          hints: ["The function's exit status is that of its last command, or `return N`.", "Its body can simply be `[[ -s $1 ]]`."],
          solution: `require_file() {
  [[ -s $1 ]]
}
for f in input.txt nope.txt; do
  if require_file "$f"; then echo "$f ok"; else echo "$f missing"; fi
done`,
          explain: "The starter's `echo` always succeeds, so both files looked fine. A function's status is the status of its last command, so a function ending in a test is already a predicate usable in `if`.",
        },
        {
          id: "cleanup-with-trap",
          title: "Always clean up the temp file",
          task: "The script creates a temporary file and then fails halfway. Use `trap` so the temp file is removed whatever happens. A check counts the leftover `work.*` files in `/tmp`.",
          check: "verify",
          allowExit: true,
          starter: `set -e
tmp=$(mktemp /tmp/work.XXXXXX)
echo "partial" > "$tmp"
false
rm -f "$tmp"`,
          verify: `ls /tmp/work.* 2>/dev/null | wc -l`,
          expected: `0`,
          hints: ["`trap 'commands' EXIT` runs when the script exits for any reason.", "Set the trap right after `mktemp`, before anything can fail."],
          solution: `set -e
tmp=$(mktemp /tmp/work.XXXXXX)
trap 'rm -f "$tmp"' EXIT
echo "partial" > "$tmp"
false
rm -f "$tmp"`,
          explain: "With `set -e`, the failing `false` ends the script before its `rm`, leaving the temp file behind. An `EXIT` trap runs on success, on `set -e` failures and on `exit`, so temp files, locks and background jobs are always released.",
        },
      ],
      interview: [
        { q: "What does set -euo pipefail do?", a: "-e exits the script when a command fails, -u treats use of unset variables as an error, and -o pipefail makes a pipeline fail if any of its commands fail rather than only the last. Together they make scripts fail loudly instead of continuing with bad state." },
        { q: "How do you make sure a script cleans up temporary files even when it fails?", a: "Register a trap on EXIT right after creating them: trap 'rm -f \"$tmp\"' EXIT. It runs whenever the shell exits, including set -e failures and explicit exit calls; add INT and TERM handlers for signals." },
        { q: "What does an exit code of 137 mean in a container?", a: "128 + 9: the process was killed with SIGKILL, very often by the kernel's out-of-memory killer because the container exceeded its memory limit." },
      ],
    },
  ],
};

export default level;
