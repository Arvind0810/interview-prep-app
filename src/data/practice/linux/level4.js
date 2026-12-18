// Linux & Bash · Level 4 — Processes, environment & tools. Schema: see src/data/practice/index.js.
// The container has no network, but loopback works: the HTTP lesson starts its own server on 127.0.0.1.
const level = {
  id: "linux-system",
  title: "Processes, environment & tools",
  summary: "Background jobs and signals, the environment and PATH, JSON with jq and curl, and archives and disk usage.",
  lessons: [
    {
      id: "processes-and-signals",
      title: "Processes, jobs & signals",
      summary: "Run work in the background, wait for it, read exit statuses, and stop processes with the right signal.",
      minutes: 30,
      setup: `printf '#!/bin/bash\\ntrap "echo graceful; exit 0" TERM\\nwhile true; do sleep 0.1; done\\n' > worker.sh
chmod +x worker.sh`,
      theory: [
        { type: "p", text: "Every running program is a **process** with a PID, a parent, an owner and an exit status. The shell can start processes in the background, wait for them, and send them **signals**." },
        { type: "code", label: "jobs", code: `long_task &          # run in the background; $! is its PID
pid=$!
wait "$pid"          # block until it finishes; $? is then its exit status
ps -o pid,stat,cmd   # list processes
pgrep -f worker.sh   # find PIDs by command line` },
        { type: "h", text: "Signals" },
        { type: "list", items: [
          "`SIGTERM` (15, the default of `kill`) asks a process to stop. It can catch it and shut down cleanly.",
          "`SIGINT` (2) is Ctrl-C. `SIGHUP` (1) often means \"reload your configuration\".",
          "`SIGKILL` (9) cannot be caught: the kernel ends the process immediately, with no clean-up. Use it only when TERM has failed.",
          "A process killed by signal N exits with status 128 + N, so `143` is TERM and `137` is KILL.",
        ] },
        { type: "warn", text: "`kill -9` as a first resort leaves half-written files, open transactions and stale lock files. Send TERM, wait a few seconds, and escalate only if the process is still there." },
        { type: "tip", text: "Docker stops a container by sending TERM to PID 1, waiting 10 seconds, then sending KILL. An app that ignores TERM always takes 10 seconds to stop and never shuts down cleanly." },
      ],
      example: {
        title: "Background work and exit statuses",
        code: `(sleep 0.2; exit 3) &
pid=$!
wait "$pid"
echo "status $?"`,
        output: `status 3`,
        notes: ["`wait` returns the background job's exit status, so failures in parallel work are not lost."],
      },
      challenges: [
        {
          id: "parallel-and-wait",
          title: "Run two jobs in parallel and collect their statuses",
          task: "Start the two subshells in the background, wait for each, and print both exit statuses as `first=0 second=4`.",
          starter: `(sleep 0.2; exit 0)
(sleep 0.1; exit 4)
echo "first=? second=?"`,
          expected: `first=0 second=4`,
          hints: ["Add `&` and save `$!` after each.", "`wait \"$a\"; ra=$?` and the same for the second."],
          solution: `(sleep 0.2; exit 0) & a=$!
(sleep 0.1; exit 4) & b=$!
wait "$a"; ra=$?
wait "$b"; rb=$?
echo "first=$ra second=$rb"`,
          explain: "Both jobs run at the same time. Waiting on each PID separately keeps each exit status; a bare `wait` with no arguments would return 0 and hide the failure.",
        },
        {
          id: "graceful-stop",
          title: "Stop a worker gracefully",
          task: "`worker.sh` loops forever and prints `graceful` when it receives SIGTERM. Start it in the background, give it a moment, stop it with the **right** signal, wait for it, and print its exit status. Its output must include `graceful`.",
          starter: `./worker.sh & pid=$!
sleep 0.3
kill -9 "$pid"
wait "$pid"
echo "status $?"`,
          expected: `graceful
status 0`,
          hints: ["SIGKILL cannot be caught, so the trap never runs and the status is 137.", "Use plain `kill \"$pid\"` (SIGTERM)."],
          solution: `./worker.sh & pid=$!
sleep 0.3
kill "$pid"
wait "$pid"
echo "status $?"`,
          explain: "With TERM, the worker's trap ran its clean-up and exited 0. With `kill -9` it vanished mid-loop and the shell reported 137 (128 + 9): no clean-up was possible.",
        },
        {
          id: "exit-code-of-signal",
          title: "Decode a signal exit status",
          task: "Start `sleep 5` in the background, send it SIGINT, wait for it, and print the signal number computed from its exit status (status minus 128).",
          starter: `sleep 5 & pid=$!
kill -INT "$pid"
echo "signal ?"`,
          expected: `signal 2`,
          hints: ["`wait \"$pid\"` returns 130 for a process ended by SIGINT.", "`echo \"signal $(( status - 128 ))\"`."],
          solution: `sleep 5 & pid=$!
kill -INT "$pid"
wait "$pid"; status=$?
echo "signal $(( status - 128 ))"`,
          explain: "Exit statuses above 128 encode the signal. Reading `137` in a container log as \"KILL, probably out of memory\" or `143` as \"TERM, a normal stop\" is a routine on-call skill.",
        },
      ],
      interview: [
        { q: "What is the difference between SIGTERM and SIGKILL?", a: "SIGTERM asks a process to terminate and can be caught, so the process can finish requests, flush data and release resources. SIGKILL is handled by the kernel, cannot be caught or ignored, and ends the process immediately with no clean-up." },
        { q: "How do you run tasks in parallel in a shell script and still detect failures?", a: "Start each with & and record $!, then wait on each PID individually and check its exit status. A bare wait returns 0 regardless of the jobs' results." },
        { q: "A container keeps exiting with code 137. What does it mean?", a: "137 is 128 + 9: the process received SIGKILL. In containers this is most often the out-of-memory killer enforcing the memory limit, or a forced stop after the TERM grace period expired." },
      ],
    },
    {
      id: "environment-and-path",
      title: "The environment & PATH",
      summary: "Environment variables, export, per-command overrides, PATH lookup and loading .env files.",
      minutes: 25,
      setup: `mkdir -p bin
printf '#!/bin/bash\\necho "greet from bin"\\n' > bin/greet
chmod +x bin/greet
printf 'APP_PORT=9090\\nAPP_ENV=staging\\n' > .env
printf '#!/bin/bash\\necho "port=\${APP_PORT:-unset} env=\${APP_ENV:-unset}"\\n' > show.sh
chmod +x show.sh`,
      theory: [
        { type: "p", text: "The **environment** is a set of `NAME=value` strings copied into every process when it starts. It is how you pass configuration to programs without changing their code: databases URLs, ports, feature flags." },
        { type: "code", label: "working with the environment", code: `env | sort                 # everything exported to child processes
export APP_ENV=prod        # set and export for every command started afterwards
APP_ENV=test ./show.sh     # set for this one command only
unset APP_ENV              # remove it
set -a; . ./.env; set +a   # load a .env file, exporting every variable it defines` },
        { type: "h", text: "PATH" },
        { type: "p", text: "When you type a command without a slash, the shell searches each directory in `$PATH`, left to right, for an executable with that name. `command -v name` shows which one would run. That is why `./script.sh` needs the `./`: the current directory is (rightly) not in PATH." },
        { type: "warn", text: "Never put `.` (the current directory) at the front of PATH. Any directory you `cd` into could then override `ls` or `sudo` with a malicious script of the same name." },
        { type: "tip", text: "Twelve-factor apps read all configuration from the environment. In containers you set it with `-e`, an env file, or Compose's `environment:`; in CI, with secrets mapped to variables." },
      ],
      example: {
        title: "Exported or not",
        code: `APP_PORT=1111
./show.sh
export APP_PORT
./show.sh
APP_ENV=dev ./show.sh`,
        output: `port=unset env=unset
port=1111 env=unset
port=1111 env=dev`,
        notes: ["Until it is exported, a variable is invisible to the child process. `NAME=value cmd` exports it to that single command."],
      },
      challenges: [
        {
          id: "load-dotenv",
          title: "Load a .env file",
          task: "Load the variables from `.env` so that `./show.sh` sees them, then run it.",
          starter: `. ./.env
./show.sh`,
          expected: `port=9090 env=staging`,
          hints: ["Sourcing sets the variables in your shell but does not export them.", "Wrap it: `set -a; . ./.env; set +a`."],
          solution: `set -a
. ./.env
set +a
./show.sh`,
          explain: "`set -a` marks every variable assigned afterwards for export, so sourcing the file exports them all. The starter's variables existed in the shell but were not passed to `show.sh`.",
        },
        {
          id: "add-to-path",
          title: "Put a tools directory on PATH",
          task: "Make the command `greet` (in `./bin`) runnable by name, without a path, by adding the directory to `PATH`. Run `greet`.",
          starter: `greet 2>/dev/null || echo "greet: not found"`,
          expected: `greet from bin`,
          hints: ["Prepend the absolute path: `export PATH=\"$PWD/bin:$PATH\"`.", "Use `$PWD` so the entry does not depend on the current directory later."],
          solution: `export PATH="$PWD/bin:$PATH"
greet`,
          explain: "Prepending puts your directory first, so it wins over system commands of the same name; appending would do the opposite. Use an absolute path: a relative entry breaks as soon as you `cd`.",
        },
        {
          id: "one-command-override",
          title: "Override a setting for one command",
          task: "With `.env` loaded (as above), run `./show.sh` once with `APP_ENV=ci` for that command only, then once more normally.",
          starter: `set -a; . ./.env; set +a
./show.sh
./show.sh`,
          expected: `port=9090 env=ci
port=9090 env=staging`,
          hints: ["Prefix the command with the assignment: `APP_ENV=ci ./show.sh`."],
          solution: `set -a; . ./.env; set +a
APP_ENV=ci ./show.sh
./show.sh`,
          explain: "A `NAME=value` prefix changes the environment of that one process only; the shell's own value is untouched, which is why the second run still says `staging`.",
        },
      ],
      interview: [
        { q: "How does the shell find the program for a command like ls?", a: "If the name has no slash, it checks aliases, functions and builtins, then searches each directory in PATH in order and runs the first executable file with that name. command -v or type shows which one is used." },
        { q: "What is the difference between FOO=bar cmd and export FOO=bar; cmd?", a: "FOO=bar cmd sets FOO in the environment of that single command only. export changes the current shell, so every command started afterwards gets FOO until it is unset." },
        { q: "How do you pass configuration to an application without hardcoding it?", a: "Through environment variables (twelve-factor style), set by the deployment: a .env file loaded at start-up, systemd Environment=, docker run -e or an env file, or Kubernetes ConfigMaps and Secrets. Secrets should come from a secret store, not from files in the repository." },
      ],
    },
    {
      id: "json-and-http",
      title: "JSON with jq & HTTP with curl",
      summary: "Call an API with curl, check status codes, and query and reshape JSON with jq.",
      minutes: 30,
      setup: `mkdir -p api
printf '%s' '[{"id":1,"name":"Asha","role":"admin","active":true},{"id":2,"name":"Ravi","role":"dev","active":false},{"id":3,"name":"Meera","role":"dev","active":true}]' > api/users.json
printf '%s' '{"status":"ok","version":"2.3.1"}' > api/health.json
nohup python3 -m http.server 8000 --bind 127.0.0.1 --directory api > /dev/null 2>&1 &
for i in $(seq 1 50); do curl -s -o /dev/null http://127.0.0.1:8000/health.json && break; sleep 0.1; done`,
      theory: [
        { type: "p", text: "Most of the tools you script against speak HTTP and JSON. `curl` makes the request; `jq` queries the JSON like `awk` queries text." },
        { type: "code", label: "curl", code: `curl -s http://127.0.0.1:8000/users.json                   # -s: no progress bar
curl -s -o /dev/null -w '%{http_code}\\n' http://.../missing   # print only the status code
curl -sf http://.../health.json || echo "down"              # -f: fail (exit 22) on HTTP errors
curl -s -X POST -H 'Content-Type: application/json' -d '{"a":1}' http://.../items` },
        { type: "code", label: "jq", code: `jq '.version'                       # a field
jq -r '.[].name'                    # each element's name, raw (no quotes)
jq '[.[] | select(.active)] | length'
jq -r '.[] | "\\(.id) \\(.name)"'      # string interpolation
jq 'group_by(.role) | map({role: .[0].role, n: length})'` },
        { type: "warn", text: "Without `-f`, curl exits 0 even for a 404 or 500 response, so `curl url && deploy` happily continues after a failed health check. Use `-f` (or check `%{http_code}`) in scripts." },
        { type: "tip", text: "`jq -r` prints strings without quotes, which is what you want when the value feeds another command. `jq -e` sets the exit status from the result, useful in `if`." },
      ],
      example: {
        title: "A health check and a field",
        code: `curl -s http://127.0.0.1:8000/health.json | jq -r '.status'
curl -s -o /dev/null -w '%{http_code}\\n' http://127.0.0.1:8000/missing.json`,
        output: `ok
404`,
        notes: ["The local server in the lesson's setup serves the files in `api/`."],
      },
      challenges: [
        {
          id: "active-user-names",
          title: "Names of the active users",
          task: "Fetch `/users.json` and print the names of the active users, one per line, without quotes.",
          starter: `curl -s http://127.0.0.1:8000/users.json | jq '.[].name'`,
          expected: `Asha
Meera`,
          hints: ["`select(.active)` keeps only matching elements.", "`jq -r '.[] | select(.active) | .name'`."],
          solution: `curl -s http://127.0.0.1:8000/users.json | jq -r '.[] | select(.active) | .name'`,
          explain: "`.[]` iterates the array, `select` filters, `.name` projects, and `-r` drops the JSON quotes. The starter printed every name, quoted.",
        },
        {
          id: "count-by-role",
          title: "Count users per role",
          task: "Print `role count` for each role, sorted by role.",
          starter: `curl -s http://127.0.0.1:8000/users.json | jq -r '.[].role'`,
          expected: `admin 1
dev 2`,
          hints: ["`group_by(.role)` makes an array of arrays.", "`jq -r 'group_by(.role)[] | \"\\(.[0].role) \\(length)\"'`."],
          solution: `curl -s http://127.0.0.1:8000/users.json | jq -r 'group_by(.role)[] | "\\(.[0].role) \\(length)"'`,
          explain: "`group_by` sorts by the key and groups equal values, so the output is already in role order. It is jq's equivalent of `GROUP BY role`.",
        },
        {
          id: "fail-on-404",
          title: "Make a failed request fail the script",
          task: "Request `/missing.json` so that curl itself exits with an error on the 404, and print `down` in that case.",
          starter: `curl -s http://127.0.0.1:8000/missing.json > /dev/null && echo up || echo down`,
          expected: `down`,
          hints: ["`-f` makes curl return a non-zero status for HTTP errors (400 and above).", "`curl -sf ... > /dev/null && echo up || echo down`."],
          solution: `curl -sf http://127.0.0.1:8000/missing.json > /dev/null && echo up || echo down`,
          explain: "The starter printed `up` because a 404 is a successful HTTP exchange as far as curl is concerned. `-f` turns HTTP errors into exit status 22, which is what a deploy script's health check needs.",
        },
      ],
      interview: [
        { q: "How do you check an HTTP endpoint's status code from a shell script?", a: "curl -s -o /dev/null -w '%{http_code}' URL prints just the code; or curl -sf URL makes curl exit non-zero on HTTP errors so you can use it directly in if or with &&." },
        { q: "How do you extract a field from JSON in a shell script?", a: "With jq, for example jq -r '.data.items[].id'. Use -r for raw strings, select() to filter, and avoid grep or sed on JSON because they break on formatting changes and escaping." },
        { q: "Why does curl url && deploy not protect you from a failing health check?", a: "By default curl exits 0 whenever it receives any HTTP response, including 4xx and 5xx. Without -f (or an explicit status check), the && sees success and the deploy continues." },
      ],
    },
    {
      id: "archives-and-disk",
      title: "Archives & disk usage",
      summary: "Create and inspect tar archives, compress them, and find what is using disk space.",
      minutes: 25,
      setup: `mkdir -p site/css site/img logs
printf 'body{}\\n' > site/css/main.css
printf '<h1>hi</h1>\\n' > site/index.html
head -c 300000 /dev/zero > site/img/hero.png
head -c 5000 /dev/zero > logs/a.log
head -c 90000 /dev/zero > logs/b.log`,
      theory: [
        { type: "code", label: "tar", code: `tar -czf site.tar.gz site/            # c: create, z: gzip, f: archive file
tar -tzf site.tar.gz                   # t: list contents without extracting
tar -xzf site.tar.gz -C /tmp/restore   # x: extract into a directory
tar -czf code.tar.gz --exclude='*.log' app/` },
        { type: "code", label: "disk usage", code: `df -h                    # free space per file system
du -sh site               # total size of a directory
du -k --max-depth=1 . | sort -n    # size of each subdirectory, in KiB, smallest first
find . -type f -size +100k         # large files` },
        { type: "list", items: [
          "`du` measures what files use on disk, `df` what the file system has left. They can disagree when a deleted file is still held open by a process.",
          "`-h` prints human sizes (K, M, G); use `-k` or `-b` when the output feeds `sort -n` or a script.",
          "`gzip file` compresses in place to `file.gz`; `gzip -l` shows the ratio.",
        ] },
        { type: "warn", text: "Extracting an archive from an untrusted source can write files outside the target directory (paths like `../../etc`). GNU tar strips those by default, but always list (`-t`) an unknown archive before extracting it." },
        { type: "tip", text: "When a disk is full but `du` finds nothing big, look for deleted-but-open files: `lsof +L1`. Restarting the process that holds them frees the space." },
      ],
      example: {
        title: "Archive and list",
        code: `tar -czf site.tar.gz site/
tar -tzf site.tar.gz | sort`,
        output: `site/
site/css/
site/css/main.css
site/img/
site/img/hero.png
site/index.html`,
        notes: ["Listing an archive is free and safe; extract only once you know what is inside."],
      },
      challenges: [
        {
          id: "archive-without-images",
          title: "Archive the site without images",
          task: "Create `site.tar.gz` from `site/` but exclude every `.png` file. A check lists the archive's files.",
          check: "verify",
          starter: `tar -czf site.tar.gz site/`,
          verify: `tar -tzf site.tar.gz | grep -v '/$' | sort`,
          expected: `site/css/main.css
site/index.html`,
          hints: ["`--exclude` takes a glob; quote it so the shell does not expand it.", "`tar -czf site.tar.gz --exclude='*.png' site/`."],
          solution: `tar -czf site.tar.gz --exclude='*.png' site/`,
          explain: "Excluding build artefacts, logs and media keeps backups and deploy bundles small. The quotes matter: unquoted, the shell might expand `*.png` before tar sees it.",
        },
        {
          id: "biggest-directory",
          title: "Which directory is biggest?",
          task: "Print the name of the largest top-level directory under the current directory (`logs` or `site`), measured with `du`.",
          starter: `ls -d */ | head -n 1`,
          expected: `site`,
          hints: ["`du -sk logs site` prints sizes in KiB.", "Sort numerically, take the last line, print the second field: `sort -n | tail -n 1 | cut -f2`."],
          solution: `du -sk logs site | sort -n | tail -n 1 | cut -f2`,
          explain: "`-k` gives a plain number that `sort -n` can rank; `-h` output (like `300K` and `92K`) would not sort correctly with `-n`. `du` separates size and name with a tab, which is what `cut` splits on by default.",
        },
        {
          id: "large-files",
          title: "Find files over 50 KiB",
          task: "List the files larger than 50 KiB anywhere under the current directory, sorted.",
          starter: `find . -type f | sort`,
          expected: `./logs/b.log
./site/img/hero.png`,
          hints: ["`find` has a `-size` test; `+50k` means more than 50 KiB."],
          solution: `find . -type f -size +50k | sort`,
          explain: "`find -size` answers \"what is eating my disk\" without opening any file. `du` tells you which directory; `find -size` tells you which files.",
        },
      ],
      interview: [
        { q: "What is the difference between du and df, and why can they disagree?", a: "du sums the disk usage of the files it can see; df reports the file system's used and free blocks. They disagree when a deleted file is still open by a process (its space is not freed until the process closes it), when there are mount overlays, or because of reserved blocks." },
        { q: "How do you see what is inside a tar.gz without extracting it?", a: "tar -tzf archive.tar.gz lists the paths. Do this for any archive you did not create, to catch absolute paths or ../ components before extracting." },
        { q: "A server's disk is full. How do you find the cause?", a: "df -h to find the full file system, then du -xk --max-depth=1 / | sort -n to walk down to the large directory, find -size +100M for big files, check logs and docker images, and lsof +L1 for deleted files still held open." },
      ],
    },
  ],
};

export default level;
