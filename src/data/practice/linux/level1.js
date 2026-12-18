// Linux & Bash · Level 1 — Shell basics. Schema: see src/data/practice/index.js.
// Everything runs as the user `learner` in /home/learner/work of the practice container, with no network.
// Outputs avoid dates, sizes and owners that vary; `stat -c` and sorted listings keep them stable.
const level = {
  id: "linux-basics",
  title: "Shell basics",
  summary: "Moving around the file system, creating and moving files, permissions, redirection, pipes and globbing.",
  lessons: [
    {
      id: "files-and-paths",
      title: "Files, directories & paths",
      summary: "Where you are, absolute and relative paths, and creating, copying, moving and removing files.",
      minutes: 25,
      setup: `mkdir -p project/src project/docs
printf 'print("hi")\\n' > project/src/main.py
printf '# Notes\\n' > project/docs/notes.md
printf 'temp\\n' > project/scratch.tmp`,
      theory: [
        { type: "p", text: "The shell always has a **current directory**. `pwd` prints it, `cd dir` changes it, and every relative path is resolved from it. An **absolute** path starts with `/` and means the same thing wherever you are; a **relative** path such as `project/src` depends on where you stand." },
        { type: "code", label: "the everyday commands", code: `pwd                     # where am I
ls -A project            # list, including hidden files (but not . and ..)
cd project/src && cd ..  # .. is the parent, . is the current directory, ~ is your home
mkdir -p a/b/c           # create nested directories; no error if they exist
cp file copy             # copy (cp -r for directories)
mv old new               # rename or move
rm file                  # delete a file (rm -r for a directory). There is no undo.` },
        { type: "list", items: [
          "`mkdir -p` is idempotent: running it twice is fine, which is what you want in scripts.",
          "`mv` renames when the target is a new name, and moves into a directory when the target is an existing directory.",
          "`find project -type f | sort` lists every file under a directory, one path per line, in a stable order.",
        ] },
        { type: "warn", text: "`rm -rf` deletes without asking and without a recycle bin. Never run it with a variable that might be empty: `rm -rf \"$DIR\"/` with an empty `DIR` becomes `rm -rf /`. Prefer `rm -rf -- \"${DIR:?}\"`, which refuses to run if `DIR` is unset or empty." },
        { type: "tip", text: "Press Tab to complete paths. It saves typing and, more importantly, tells you immediately when a path does not exist." },
      ],
      example: {
        title: "Listing a tree in a stable order",
        code: `find project -type f | sort
cd project/src && pwd | sed 's#.*/work/##'`,
        output: `project/docs/notes.md
project/scratch.tmp
project/src/main.py
project/src`,
        notes: [
          "`find` prints paths relative to where it started. `sort` fixes the order, because `find` returns entries in whatever order the file system stores them.",
          "The `sed` only trims the home-directory prefix so the output is the same on every machine.",
        ],
      },
      challenges: [
        {
          id: "make-tests-dir",
          title: "Create a nested directory",
          task: "Create `project/tests/unit`, including any missing parents, then print every directory under `project`, sorted.",
          starter: `# TODO: create project/tests/unit
find project -type d | sort`,
          expected: `project
project/docs
project/src
project/tests
project/tests/unit`,
          hints: ["`mkdir` has a flag that creates missing parent directories.", "`mkdir -p project/tests/unit`."],
          solution: `mkdir -p project/tests/unit
find project -type d | sort`,
          explain: "Without `-p`, `mkdir project/tests/unit` fails because `project/tests` does not exist yet. With it, every missing level is created and an existing one is not an error.",
        },
        {
          id: "copy-and-rename",
          title: "Copy one file, rename another",
          task: "Copy `project/src/main.py` to `project/src/main_backup.py`, and rename `project/docs/notes.md` to `project/docs/README.md`. This changes files, so a check lists every file under `project`.",
          check: "verify",
          starter: `echo "nothing changed yet"`,
          verify: `find project -type f | sort`,
          expected: `project/docs/README.md
project/scratch.tmp
project/src/main.py
project/src/main_backup.py`,
          hints: ["`cp source target` copies; `mv source target` renames.", "Use the full relative paths for both arguments."],
          solution: `cp project/src/main.py project/src/main_backup.py
mv project/docs/notes.md project/docs/README.md`,
          explain: "`cp` leaves the original in place, `mv` does not. Renaming is just a move to a new name in the same directory, so there is no separate rename command.",
        },
        {
          id: "remove-temp",
          title: "Delete the temporary file",
          task: "Remove `project/scratch.tmp`, then print the files under `project`, sorted.",
          starter: `find project -type f | sort`,
          expected: `project/docs/notes.md
project/src/main.py`,
          hints: ["`rm path` deletes one file."],
          solution: `rm project/scratch.tmp
find project -type f | sort`,
          explain: "`rm` removes the directory entry immediately. Use `rm -i` to be asked first when you are deleting by hand, and never guess with wildcards on important data.",
        },
        {
          id: "relative-from-src",
          title: "Use a relative path from somewhere else",
          task: "Change into `project/src`, then from there print the first line of `project/docs/notes.md` using a **relative** path (with `..`).",
          starter: `cd project/src
head -n 1 notes.md 2>/dev/null || echo "not found"`,
          expected: `# Notes`,
          hints: ["From `project/src`, the parent `project` is `..`.", "`head -n 1 ../docs/notes.md`."],
          solution: `cd project/src
head -n 1 ../docs/notes.md`,
          explain: "`..` climbs one level to `project`, then `docs/notes.md` descends again. Relative paths keep scripts working wherever the project is checked out, as long as they start from a known directory.",
        },
      ],
      interview: [
        { q: "What is the difference between an absolute and a relative path?", a: "An absolute path starts at the root (/) and identifies the same file from anywhere. A relative path is resolved from the current working directory, so the same text can point to different files depending on where you run it." },
        { q: "Why is rm -rf \"$DIR/\" dangerous in a script, and how do you guard it?", a: "If DIR is empty or unset the command becomes rm -rf /, deleting everything the user can delete. Use ${DIR:?} so the shell aborts on an empty value, quote the variable, and consider set -u so unset variables are errors." },
        { q: "What does mkdir -p do and why is it preferred in scripts?", a: "It creates all missing parent directories and does not fail if the directory already exists, so the command is idempotent and safe to re-run." },
      ],
    },
    {
      id: "permissions",
      title: "Permissions & ownership",
      summary: "Read, write and execute for user, group and others, chmod in both notations, and why scripts need +x.",
      minutes: 25,
      setup: `printf '#!/bin/bash\\necho deployed\\n' > deploy.sh
printf 'secret=1\\n' > .env
printf 'public\\n' > index.html
chmod 644 deploy.sh .env index.html`,
      theory: [
        { type: "p", text: "Every file has an **owner**, a **group**, and three sets of permissions: for the owner (**u**ser), the **g**roup, and everyone else (**o**thers). Each set says whether you may **r**ead, **w**rite, or e**x**ecute (for a directory, x means you may enter it)." },
        { type: "code", label: "reading permissions", code: `stat -c '%A %a %n' deploy.sh
# -rw-r--r-- 644 deploy.sh
#  user=rw-  group=r--  others=r--
# octal: r=4 w=2 x=1, so rw- = 6, r-- = 4` },
        { type: "code", label: "changing them", code: `chmod +x deploy.sh        # add execute for everyone
chmod u+x,go-r .env       # symbolic: user gets x, group and others lose r
chmod 600 .env            # octal: owner rw, nobody else anything
chmod -R g+w shared/      # recursively` },
        { type: "list", items: [
          "A script runs as `./deploy.sh` only with the **x** bit set and a **shebang** line (`#!/bin/bash`) naming its interpreter. `bash deploy.sh` works without x.",
          "Secrets such as `.env` files and private keys should be `600` (owner only). SSH refuses a private key that others can read.",
          "`chown user:group file` changes ownership, and usually requires root.",
        ] },
        { type: "warn", text: "`chmod -R 777` \"fixes\" permission errors by giving every user on the machine write access. It is never the right answer on a server; find out which user needs which access instead." },
        { type: "tip", text: "`umask` sets the permissions new files start with. With the common `022`, new files are `644` and new directories `755`." },
      ],
      example: {
        title: "Inspecting permissions",
        code: `stat -c '%A %a %n' deploy.sh .env index.html
[ -x deploy.sh ] && echo executable || echo "not executable"`,
        output: `-rw-r--r-- 644 deploy.sh
-rw-r--r-- 644 .env
-rw-r--r-- 644 index.html
not executable`,
        notes: [
          "`[ -x file ]` tests whether you may execute the file. Bash's test operators are covered in Level 3.",
        ],
      },
      challenges: [
        {
          id: "make-executable",
          title: "Make the script executable",
          task: "Give `deploy.sh` execute permission so it can run as `./deploy.sh`, then run it that way.",
          starter: `./deploy.sh 2>/dev/null || echo "permission denied"`,
          expected: `deployed`,
          hints: ["`chmod +x file` adds execute permission.", "The script already has a `#!/bin/bash` shebang."],
          solution: `chmod +x deploy.sh
./deploy.sh`,
          explain: "Running `./deploy.sh` asks the kernel to execute the file, which needs the x bit; the kernel then reads the shebang to know which interpreter to start.",
        },
        {
          id: "lock-down-secrets",
          title: "Lock down the secrets file",
          task: "Make `.env` readable and writable by its owner only (octal `600`). This changes a file, so a check prints its permissions.",
          check: "verify",
          starter: `echo "unchanged"`,
          verify: `stat -c '%A %a' .env`,
          expected: `-rw------- 600`,
          hints: ["Owner rw is 6, nobody else gets anything: 0 and 0.", "`chmod 600 .env`."],
          solution: `chmod 600 .env`,
          explain: "`600` removes read access from the group and others. On a shared server, a world-readable `.env` leaks every credential in it to any user who can log in.",
        },
        {
          id: "symbolic-chmod",
          title: "Change permissions symbolically",
          task: "Using the **symbolic** form, give the group write access to `index.html` and remove read access for others. Print its permissions in both notations.",
          starter: `stat -c '%A %a' index.html`,
          expected: `-rw-rw---- 660`,
          hints: ["`g+w` adds write for the group, `o-r` removes read for others.", "Combine them with a comma: `chmod g+w,o-r index.html`."],
          solution: `chmod g+w,o-r index.html
stat -c '%A %a' index.html`,
          explain: "Symbolic modes change only the bits you name and keep the rest, which is safer than octal when you do not know a file's current mode.",
        },
        {
          id: "octal-for-script",
          title: "The usual mode for a script",
          task: "Set `deploy.sh` to the common script mode: owner can read, write and execute; group and others can read and execute. Use octal, and print the result.",
          starter: `stat -c '%A %a' deploy.sh`,
          expected: `-rwxr-xr-x 755`,
          hints: ["rwx is 7 and r-x is 5.", "`chmod 755 deploy.sh`."],
          solution: `chmod 755 deploy.sh
stat -c '%A %a' deploy.sh`,
          explain: "`755` is the standard for programs and directories: everyone may run or enter them, only the owner may change them.",
        },
      ],
      interview: [
        { q: "What do the permissions 755 and 644 mean?", a: "Each digit is a sum of read (4), write (2) and execute (1) for user, group and others. 755 is rwxr-xr-x: the owner can do everything, others can read and execute (typical for scripts and directories). 644 is rw-r--r--: owner can read and write, everyone else only read (typical for files)." },
        { q: "What does the execute bit mean on a directory?", a: "It allows entering the directory and accessing files inside it by name. Without x you cannot cd into it or open its files even if you know their names; r alone only lets you list the names." },
        { q: "Why is chmod 777 a bad fix for a permission error?", a: "It gives every user and process on the machine permission to modify (and execute) the file, which is a security hole. The right fix is to identify which user or group needs access and grant exactly that, for example with chown or a group permission." },
      ],
    },
    {
      id: "redirection-and-pipes",
      title: "Redirection & pipes",
      summary: "stdout and stderr, writing and appending to files, /dev/null, tee, and chaining commands with pipes.",
      minutes: 30,
      setup: `printf 'INFO start\\nERROR disk full\\nINFO retry\\nERROR timeout\\nINFO done\\n' > app.log`,
      theory: [
        { type: "p", text: "Every process has three standard streams: **stdin** (0, input), **stdout** (1, normal output) and **stderr** (2, errors and diagnostics). The shell can connect them to files or to other processes, and that is most of the power of the command line." },
        { type: "code", label: "redirection", code: `cmd > out.txt          # stdout to a file (overwrite)
cmd >> out.txt         # stdout to a file (append)
cmd 2> err.txt         # stderr to a file
cmd > all.txt 2>&1     # both into one file (order matters: redirect stdout first)
cmd 2>/dev/null        # discard errors
cmd < input.txt        # read stdin from a file` },
        { type: "h", text: "Pipes" },
        { type: "p", text: "`a | b` connects a's stdout to b's stdin, so small tools combine into a pipeline: `grep ERROR app.log | wc -l` counts error lines. Only stdout flows through a pipe; stderr still goes to the terminal unless you redirect it (`2>&1 |`)." },
        { type: "list", items: [
          "`tee file` copies its input to a file **and** to stdout, so you can save and keep processing (`tee -a` appends).",
          "`wc -l` counts lines, `head -n 3` / `tail -n 3` keep the first or last lines, `tail -f` follows a growing log.",
          "A pipeline's exit status is the **last** command's, unless you `set -o pipefail` (Level 3).",
        ] },
        { type: "warn", text: "`> file` truncates the file before the command runs, so `sort file > file` leaves you with an empty file. Write to a new file and move it into place, or use `sponge` from moreutils." },
        { type: "tip", text: "`2>&1` means \"send stderr to wherever stdout currently goes\". That is why `> file 2>&1` captures both, while `2>&1 > file` captures only stdout." },
      ],
      example: {
        title: "Count, save and append",
        code: `grep -c ERROR app.log
grep ERROR app.log > errors.txt
echo "ERROR manual" >> errors.txt
wc -l < errors.txt`,
        output: `2
3`,
        notes: [
          "`grep -c` counts matching lines. `wc -l < file` prints only the number, without the file name.",
        ],
      },
      challenges: [
        {
          id: "count-info",
          title: "Count with a pipe",
          task: "Using a pipe from `grep` into `wc -l`, print how many lines of `app.log` contain `INFO`.",
          starter: `cat app.log | wc -l`,
          expected: `3`,
          hints: ["`grep INFO app.log` keeps only the INFO lines.", "Pipe that into `wc -l`."],
          solution: `grep INFO app.log | wc -l`,
          explain: "The pipe streams grep's output straight into wc without a temporary file. (`grep -c INFO app.log` does the same in one process.)",
        },
        {
          id: "split-streams",
          title: "Separate output from errors",
          task: "The command `ls app.log missing.log` prints one line to stdout and an error to stderr. Send stdout to `found.txt` and stderr to `errors.txt`. A check prints both files' line counts.",
          check: "verify",
          starter: `ls app.log missing.log > found.txt`,
          verify: `echo "found=$(wc -l < found.txt) errors=$(wc -l < errors.txt 2>/dev/null || echo 0)"`,
          expected: `found=1 errors=1`,
          hints: ["`>` redirects stream 1, `2>` redirects stream 2.", "`ls app.log missing.log > found.txt 2> errors.txt`."],
          solution: `ls app.log missing.log > found.txt 2> errors.txt`,
          explain: "Keeping errors apart from data is why stderr exists: a script can parse stdout safely while diagnostics go elsewhere.",
          allowExit: true,
        },
        {
          id: "silence-errors",
          title: "Discard the noise",
          task: "`cat app.log missing.log` prints the log, then an error because `missing.log` does not exist. Keep the last two lines of the combined output, but make sure the error message never reaches the pipe.",
          starter: `cat app.log missing.log 2>&1 | tail -n 2`,
          expected: `ERROR timeout
INFO done`,
          hints: ["The starter merges stderr into the pipe with `2>&1`, so the error becomes the last line.", "Send stderr to `/dev/null` instead: `2>/dev/null`."],
          solution: `cat app.log missing.log 2>/dev/null | tail -n 2`,
          explain: "With `2>&1` the error joins the data stream and `tail` keeps it. Discarding stderr leaves only the file content. Use `/dev/null` deliberately: silencing errors you did not expect hides real problems.",
        },
        {
          id: "tee-and-count",
          title: "Save and keep going with tee",
          task: "In one pipeline, save the ERROR lines to `errors.txt` with `tee`, and print how many there are. A check prints the saved file then the count it should have printed.",
          check: "verify",
          starter: `grep ERROR app.log | wc -l`,
          verify: `cat errors.txt 2>/dev/null || echo "(no errors.txt)"`,
          expected: `ERROR disk full
ERROR timeout`,
          hints: ["`tee file` writes its input to the file and passes it on.", "`grep ERROR app.log | tee errors.txt | wc -l`."],
          solution: `grep ERROR app.log | tee errors.txt | wc -l`,
          explain: "`tee` is the T-junction of a pipeline: the data is saved and continues downstream unchanged. It is also how you write to a root-owned file from a normal shell: `echo x | sudo tee /etc/file`.",
        },
      ],
      interview: [
        { q: "What are stdin, stdout and stderr?", a: "The three standard file descriptors every process starts with: 0 is input, 1 is normal output, 2 is error and diagnostic output. Keeping 1 and 2 separate lets you pipe or save the data while still seeing errors, or log errors separately." },
        { q: "What is the difference between > file 2>&1 and 2>&1 > file?", a: "Redirections apply left to right. > file 2>&1 first points stdout at the file, then points stderr at the same place, so both go to the file. 2>&1 > file first points stderr at the current stdout (the terminal), then moves only stdout to the file, so errors still appear on screen." },
        { q: "Why does sort data.txt > data.txt produce an empty file?", a: "The shell opens and truncates data.txt for output before sort starts, so sort reads an already empty file. Write to a temporary file and mv it over the original, or use a tool like sponge." },
      ],
    },
    {
      id: "globbing-and-quoting",
      title: "Globbing, quoting & brace expansion",
      summary: "How the shell expands *, ? and {a,b} before a command runs, and why quoting decides what a command sees.",
      minutes: 25,
      setup: `mkdir -p reports
touch reports/jan.csv reports/feb.csv reports/mar.csv reports/summary.txt "reports/q1 final.csv"`,
      theory: [
        { type: "p", text: "Before a command runs, the **shell** rewrites its arguments: it expands variables, wildcards and braces, then splits the result into words. The command never sees `*.csv`; it sees the list of matching file names. Understanding this step explains most \"weird\" shell behaviour." },
        { type: "code", label: "expansions", code: `ls reports/*.csv          # * matches any characters (not a leading dot)
ls reports/???.csv        # ? matches exactly one character
echo file{1,2,3}.txt      # brace expansion: file1.txt file2.txt file3.txt
mkdir -p logs/{app,db}    # creates two directories
echo {01..03}             # 01 02 03` },
        { type: "h", text: "Quoting" },
        { type: "list", items: [
          "**Double quotes** keep the text as one word and still expand variables: `\"$name\"`.",
          "**Single quotes** keep everything literal, no expansion at all: `'$HOME'` is five characters.",
          "**Unquoted** variables are split on spaces and globbed. A file named `q1 final.csv` becomes two arguments, `q1` and `final.csv`.",
        ] },
        { type: "warn", text: "Always quote variables that hold file names: `rm \"$file\"`, not `rm $file`. Unquoted, a name with a space or a `*` turns into several arguments or a wildcard, and the command acts on the wrong files." },
        { type: "tip", text: "If a glob matches nothing, Bash passes the pattern through unchanged (`*.log` stays literally `*.log`). `shopt -s nullglob` makes it expand to nothing instead, which is safer in loops." },
      ],
      example: {
        title: "What the command actually receives",
        code: `printf '[%s]\\n' reports/*.csv
name="q1 final.csv"
printf '[%s]\\n' $name
printf '[%s]\\n' "$name"`,
        output: `[reports/feb.csv]
[reports/jan.csv]
[reports/mar.csv]
[reports/q1 final.csv]
[q1]
[final.csv]
[q1 final.csv]`,
        notes: [
          "`printf '[%s]\\n'` prints each argument it receives on its own line, in brackets, which makes word splitting visible.",
          "Globs are sorted alphabetically. Unquoted `$name` was split into two arguments; quoted, it stayed one.",
        ],
      },
      challenges: [
        {
          id: "three-letter-csv",
          title: "Match only the monthly reports",
          task: "Print the monthly reports, the CSV files whose name before `.csv` is exactly three characters, one per line, using a `?` glob.",
          starter: `printf '%s\\n' reports/*.csv`,
          expected: `reports/feb.csv
reports/jan.csv
reports/mar.csv`,
          hints: ["`?` matches exactly one character.", "`reports/???.csv`."],
          solution: `printf '%s\\n' reports/???.csv`,
          explain: "`*` also matched `q1 final.csv`. Three question marks match exactly three characters, so only the month files remain.",
        },
        {
          id: "count-with-space",
          title: "Handle a file name with a space",
          task: "Count the lines in the file named `q1 final.csv` (it is empty, so the answer is 0). The starter breaks on the space. Print only the number.",
          starter: `file=reports/q1 final.csv
wc -l < $file 2>/dev/null || echo "broken"`,
          expected: `0`,
          hints: ["Quote the value when you assign it, and quote the variable when you use it.", "`file=\"reports/q1 final.csv\"` then `wc -l < \"$file\"`."],
          solution: `file="reports/q1 final.csv"
wc -l < "$file"`,
          explain: "Unquoted, the assignment itself fails (`final.csv` is treated as a command) and the redirection gets two words. Quoting keeps the name as one argument everywhere.",
          allowExit: true,
        },
        {
          id: "brace-dirs",
          title: "Create several directories at once",
          task: "With one `mkdir` and brace expansion, create `env/dev`, `env/staging` and `env/prod`. A check lists the directories under `env`.",
          check: "verify",
          starter: `mkdir -p env`,
          verify: `find env -mindepth 1 -type d | sort`,
          expected: `env/dev
env/prod
env/staging`,
          hints: ["`{a,b,c}` expands to three words.", "`mkdir -p env/{dev,staging,prod}`."],
          solution: `mkdir -p env/{dev,staging,prod}`,
          explain: "The shell expands the braces into three paths before `mkdir` runs, so it receives three arguments. Unlike a glob, brace expansion does not depend on files existing.",
        },
        {
          id: "literal-dollar",
          title: "Print a literal dollar sign",
          task: "Print exactly `Cost: $5 for $USER` (with the literal text `$USER`, not the user name).",
          starter: `echo "Cost: $5 for $USER"`,
          expected: `Cost: $5 for $USER`,
          hints: ["Double quotes still expand `$5` and `$USER`.", "Single quotes keep everything literal."],
          solution: `echo 'Cost: $5 for $USER'`,
          explain: "In double quotes, `$5` is the fifth positional argument (empty here) and `$USER` is expanded. Single quotes stop all expansion, which is what you want for literal text, regular expressions and awk programs.",
        },
      ],
      interview: [
        { q: "Who expands *.txt, the shell or the command?", a: "The shell. Before running the command it replaces the glob with the sorted list of matching file names, so the program receives the expanded arguments. If nothing matches, Bash passes the pattern unchanged unless nullglob or failglob is set." },
        { q: "What is the difference between single and double quotes in Bash?", a: "Single quotes make everything literal with no expansion. Double quotes keep the content as one word but still expand variables, command substitutions and arithmetic. Use double quotes around variables, and single quotes for literal text such as regexes or awk programs." },
        { q: "Why should you quote \"$var\" in scripts?", a: "Unquoted variables undergo word splitting and globbing, so values containing spaces, tabs, newlines or wildcard characters become several arguments or match files. Quoting preserves the value as a single argument, which prevents both bugs and security issues." },
      ],
    },
  ],
};

export default level;
