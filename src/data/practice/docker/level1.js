// Docker · Level 1 — Dockerfile basics. Schema: see src/data/practice/index.js.
// The answer is a Dockerfile; `files` (lesson) and `files` / `solutionFiles` (challenge) are the build context.
// Output checks run `docker run --rm <image> ...run`; "verify" checks pipe `docker image inspect` JSON to a jq script.
const APP_FILES = {
  "app.sh": `#!/bin/sh
echo "app \${APP_VERSION:-dev} on \${APP_ENV:-local}"
`,
  "config/settings.ini": `[server]
port=8080
`,
};

const level = {
  id: "docker-basics",
  title: "Dockerfile basics",
  summary: "Base images, RUN and CMD, copying files, working directories, environment variables, ENTRYPOINT and build arguments.",
  lessons: [
    {
      id: "from-run-cmd",
      title: "FROM, RUN & CMD",
      summary: "What an image is, how each instruction builds it, and what runs when a container starts.",
      minutes: 25,
      theory: [
        { type: "p", text: "An **image** is a read-only template: a file system plus metadata (which command to run, environment, user). A **container** is a running instance of an image with its own writable layer. A **Dockerfile** is the recipe that builds an image, one instruction at a time." },
        { type: "code", label: "a minimal Dockerfile", code: `FROM alpine:3.20                     # start from a base image
RUN apk add --no-cache curl          # run a command at BUILD time, saving the result as a layer
CMD ["echo", "hello"]                # the default command at RUN time` },
        { type: "list", items: [
          "`FROM` picks the base image. Pin a version (`alpine:3.20`), never rely on `latest`, so rebuilds are reproducible.",
          "`RUN` executes during `docker build`. Its effect on the file system is saved in the image; processes it started are not.",
          "`CMD` is the default command when the container starts. Arguments after the image name in `docker run image ...` replace it.",
          "Each instruction creates a **layer** that Docker caches, which Level 2 uses to make builds fast.",
        ] },
        { type: "code", label: "build and run", code: `docker build -t hello .        # build the Dockerfile in the current directory, tag it "hello"
docker run --rm hello          # start a container; --rm deletes it when it exits
docker run --rm hello date     # override CMD` },
        { type: "warn", text: "`RUN` and `CMD` are easy to mix up. `RUN echo hi` prints during the build and is gone; `CMD echo hi` prints every time a container starts." },
        { type: "tip", text: "Prefer the **exec form** with a JSON array, `CMD [\"echo\", \"hello\"]`. The shell form `CMD echo hello` wraps the command in `/bin/sh -c`, which matters for signals (Level 3)." },
      ],
      example: {
        title: "Build-time versus run-time",
        code: `FROM alpine:3.20
RUN echo "built" > /built.txt
CMD ["cat", "/built.txt"]`,
        output: `built`,
        notes: ["The file was written at build time by `RUN` and baked into the image; `CMD` reads it when the container starts."],
      },
      challenges: [
        {
          id: "default-command",
          title: "Give the image a default command",
          task: "Make the container print `hello from docker` when it starts with no arguments.",
          starter: `FROM alpine:3.20
RUN echo "hello from docker"`,
          expected: `hello from docker`,
          hints: ["`RUN` executes during the build only.", "Add `CMD [\"echo\", \"hello from docker\"]`."],
          solution: `FROM alpine:3.20
CMD ["echo", "hello from docker"]`,
          explain: "The starter printed the greeting while building, and the container itself printed nothing. `CMD` is what a container runs by default.",
        },
        {
          id: "install-a-tool",
          title: "Install a package at build time",
          task: "The container checks whether `jq` is installed and prints `jq ok` or `jq missing`. Install `jq` with `apk` during the build so it prints `jq ok`.",
          starter: `FROM alpine:3.20
CMD ["sh", "-c", "command -v jq >/dev/null && echo jq ok || echo jq missing"]`,
          expected: `jq ok`,
          hints: ["`RUN apk add --no-cache jq` installs it into the image.", "`--no-cache` avoids storing the package index in the layer."],
          solution: `FROM alpine:3.20
RUN apk add --no-cache jq
CMD ["sh", "-c", "command -v jq >/dev/null && echo jq ok || echo jq missing"]`,
          explain: "Everything a container needs must be installed at build time with `RUN`. Installing tools in a running container is lost the moment it is removed.",
        },
        {
          id: "override-at-run",
          title: "Override CMD from docker run",
          task: "This challenge runs the image as `docker run --rm image echo overridden`. Fix the Dockerfile so that works: the starter uses `ENTRYPOINT`, which makes the extra arguments go to `cat` instead.",
          run: ["echo", "overridden"],
          starter: `FROM alpine:3.20
ENTRYPOINT ["cat", "/etc/alpine-release"]`,
          expected: `overridden`,
          hints: ["Arguments after the image name replace `CMD`, but are appended to `ENTRYPOINT`.", "Use `CMD [\"cat\", \"/etc/alpine-release\"]` instead."],
          solution: `FROM alpine:3.20
CMD ["cat", "/etc/alpine-release"]`,
          explain: "With `ENTRYPOINT`, `docker run image echo overridden` ran `cat /etc/alpine-release echo overridden`, which fails. With `CMD`, the arguments replace the default command entirely. The next lesson but one explains when you want each.",
        },
      ],
      interview: [
        { q: "What is the difference between an image and a container?", a: "An image is an immutable, layered template: a file system plus configuration. A container is a running (or stopped) instance of an image with its own writable layer, process namespace, network and resource limits. Many containers can run from one image." },
        { q: "What is the difference between RUN and CMD?", a: "RUN executes at build time and its file system changes are saved as a layer in the image. CMD sets the default command that runs when a container starts; it does nothing during the build and is replaced by arguments passed to docker run." },
        { q: "Why should you avoid FROM image:latest?", a: "latest moves over time, so the same Dockerfile builds different images on different days, breaking reproducibility and potentially introducing incompatibilities or vulnerabilities silently. Pin a specific version (and ideally a digest) and update deliberately." },
      ],
    },
    {
      id: "copy-workdir-env",
      title: "COPY, WORKDIR & ENV",
      summary: "Put your files into the image, set the working directory, and configure the app with environment variables.",
      minutes: 25,
      files: APP_FILES,
      theory: [
        { type: "code", label: "getting your app into the image", code: `WORKDIR /app                       # create (if needed) and cd into /app for what follows
COPY app.sh .                      # copy from the build context into /app
COPY config/ ./config/             # copy a directory
ENV APP_ENV=production             # an environment variable baked into the image
CMD ["sh", "app.sh"]` },
        { type: "list", items: [
          "The **build context** is the directory you pass to `docker build` (usually `.`). `COPY` can only read files inside it.",
          "`WORKDIR` sets the directory for following `RUN`, `COPY`, `CMD` and `ENTRYPOINT` instructions. Use it instead of `RUN cd ...`, which only lasts for that one `RUN`.",
          "`ENV` values are visible at build time and in every container. Override them at run time with `docker run -e APP_ENV=staging`.",
          "`COPY` copies files; `ADD` also fetches URLs and unpacks archives. Prefer `COPY` for its predictability.",
        ] },
        { type: "warn", text: "Never put secrets in `ENV` or `COPY` them into an image: anyone who can pull the image can read them with `docker image inspect` or by extracting a layer. Pass secrets at run time, or use BuildKit `--secret` mounts at build time." },
        { type: "tip", text: "`docker run --rm image env` prints a container's environment, a quick way to check what an image sets." },
      ],
      example: {
        title: "An app with a working directory",
        code: `FROM alpine:3.20
WORKDIR /app
COPY app.sh .
CMD ["sh", "app.sh"]`,
        output: `app dev on local`,
        notes: ["`app.sh` falls back to `dev` and `local` when the variables are not set."],
      },
      challenges: [
        {
          id: "set-env",
          title: "Bake in the environment",
          task: "Set `APP_ENV` to `production` and `APP_VERSION` to `1.4.0` in the image, so the app prints `app 1.4.0 on production`.",
          starter: `FROM alpine:3.20
WORKDIR /app
COPY app.sh .
CMD ["sh", "app.sh"]`,
          expected: `app 1.4.0 on production`,
          hints: ["`ENV NAME=value` sets a variable for the build and for containers.", "One line can set several: `ENV APP_ENV=production APP_VERSION=1.4.0`."],
          solution: `FROM alpine:3.20
WORKDIR /app
COPY app.sh .
ENV APP_ENV=production APP_VERSION=1.4.0
CMD ["sh", "app.sh"]`,
          explain: "Baked-in `ENV` values are good defaults for non-secret settings. They can still be overridden per container with `-e`, which is how the same image runs in every environment.",
        },
        {
          id: "copy-config",
          title: "Copy a directory",
          task: "Copy the `config` directory into `/app/config`, and make the container print the port line from `settings.ini`.",
          starter: `FROM alpine:3.20
WORKDIR /app
COPY app.sh .
CMD ["sh", "-c", "grep port config/settings.ini || echo no config"]`,
          expected: `port=8080`,
          hints: ["`COPY config/ ./config/` copies the directory's contents into `./config` under the WORKDIR."],
          solution: `FROM alpine:3.20
WORKDIR /app
COPY app.sh .
COPY config/ ./config/
CMD ["sh", "-c", "grep port config/settings.ini || echo no config"]`,
          explain: "Relative destinations are resolved from `WORKDIR`. Copying exactly the directories the app needs, instead of `COPY . .`, keeps the image smaller and the build cache more effective.",
        },
        {
          id: "workdir-not-cd",
          title: "Use WORKDIR, not RUN cd",
          task: "The starter's `RUN cd /srv` has no lasting effect, so the file lands in `/`. Make `notes.txt` get created inside `/srv`, and the container print its full path.",
          starter: `FROM alpine:3.20
RUN mkdir -p /srv
RUN cd /srv
RUN touch notes.txt
CMD ["sh", "-c", "ls /srv/notes.txt 2>/dev/null || echo missing"]`,
          expected: `/srv/notes.txt`,
          hints: ["Each `RUN` starts a new shell in the current WORKDIR.", "Replace the `mkdir` and `cd` with `WORKDIR /srv`."],
          solution: `FROM alpine:3.20
WORKDIR /srv
RUN touch notes.txt
CMD ["sh", "-c", "ls /srv/notes.txt 2>/dev/null || echo missing"]`,
          explain: "Every `RUN` is a fresh shell, so a `cd` dies with it. `WORKDIR` persists for all later instructions and creates the directory if needed.",
        },
      ],
      interview: [
        { q: "What is the build context, and why does it matter?", a: "The directory (or archive) sent to the Docker builder with docker build. COPY and ADD can only read from it. A large context (node_modules, .git, data) slows every build and risks copying secrets, which is why .dockerignore exists." },
        { q: "What is the difference between COPY and ADD?", a: "COPY copies files and directories from the build context. ADD can also download URLs and automatically extract local tar archives. COPY is preferred because it does only what it says; use ADD only when you need extraction." },
        { q: "Why must secrets never be set with ENV or COPY in a Dockerfile?", a: "They become part of the image metadata or layers and are readable by anyone who can pull the image, via docker image inspect, docker history or by extracting layers. Pass secrets at run time (environment, mounted files, a secret manager) or use BuildKit secret mounts during the build." },
      ],
    },
    {
      id: "entrypoint-and-cmd",
      title: "ENTRYPOINT vs CMD",
      summary: "Make an image behave like a command, keep sensible default arguments, and know which one docker run replaces.",
      minutes: 25,
      theory: [
        { type: "p", text: "`ENTRYPOINT` fixes the executable a container always runs; `CMD` supplies default **arguments** to it. Arguments given to `docker run image ...` replace `CMD` but are appended to `ENTRYPOINT`." },
        { type: "code", label: "the combination", code: `ENTRYPOINT ["echo", "greeting:"]
CMD ["hello"]
# docker run img          -> echo greeting: hello
# docker run img goodbye  -> echo greeting: goodbye
# docker run --entrypoint sh img -c 'id'   -> override the entrypoint itself` },
        { type: "list", items: [
          "Use `CMD` alone for general images where users run different commands.",
          "Use `ENTRYPOINT` + `CMD` for an image that **is** a tool (`docker run mytool --help`).",
          "An entrypoint **script** (`ENTRYPOINT [\"/entrypoint.sh\"]`) can prepare configuration and then hand over with `exec \"$@\"`, so the real process becomes PID 1.",
        ] },
        { type: "warn", text: "An entrypoint script that runs the app without `exec` keeps the shell as PID 1. The shell does not forward SIGTERM, so `docker stop` waits 10 seconds and then kills the app." },
        { type: "tip", text: "Both must use the exec (JSON array) form to combine. With the shell form of `ENTRYPOINT`, `CMD` and run-time arguments are ignored completely." },
      ],
      example: {
        title: "A tool image with default arguments",
        code: `FROM alpine:3.20
ENTRYPOINT ["echo", "greeting:"]
CMD ["hello"]`,
        output: `greeting: hello`,
        notes: ["With no run arguments, CMD's `hello` is appended to the entrypoint."],
      },
      challenges: [
        {
          id: "tool-image",
          title: "Turn the image into a tool",
          task: "The image should always run `echo greeting:`, and append whatever arguments it is given. The check runs it as `docker run --rm image goodbye`.",
          run: ["goodbye"],
          starter: `FROM alpine:3.20
CMD ["echo", "greeting:", "hello"]`,
          expected: `greeting: goodbye`,
          hints: ["With only `CMD`, the argument `goodbye` replaces the whole command.", "Move `echo greeting:` into `ENTRYPOINT` and keep `hello` as the default `CMD`."],
          solution: `FROM alpine:3.20
ENTRYPOINT ["echo", "greeting:"]
CMD ["hello"]`,
          explain: "The starter tried to run a program called `goodbye`. With `ENTRYPOINT` fixed and `CMD` as default arguments, run-time arguments replace only the defaults.",
        },
        {
          id: "entrypoint-script-exec",
          title: "An entrypoint script that hands over",
          task: "Write the Dockerfile so `entrypoint.sh` runs first (it prints `preparing`), then execs the command from `CMD`, which prints `app started`.",
          files: { "entrypoint.sh": `#!/bin/sh
set -e
echo preparing
exec "$@"
` },
          starter: `FROM alpine:3.20
COPY entrypoint.sh /entrypoint.sh
CMD ["echo", "app started"]`,
          expected: `preparing
app started`,
          hints: ["Make the script executable during the build with `RUN chmod +x`.", "`ENTRYPOINT [\"/entrypoint.sh\"]` receives CMD as its arguments, and `exec \"$@\"` runs them."],
          solution: `FROM alpine:3.20
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]
CMD ["echo", "app started"]`,
          explain: "This is the standard pattern of official images such as postgres: the script prepares (migrations, config templating) and `exec` replaces the shell with the app, so the app becomes PID 1 and receives signals directly.",
        },
        {
          id: "inspect-entrypoint",
          title: "Check the configuration, not just the output",
          task: "Configure the image as a tool: `ENTRYPOINT [\"cat\"]` with the default argument `CMD [\"/etc/os-release\"]`. The check reads the image metadata and prints the entrypoint, then the cmd.",
          check: "verify",
          verify: `jq -r '((.Config.Entrypoint // []) | join(" ")), ((.Config.Cmd // []) | join(" "))'`,
          starter: `FROM alpine:3.20
CMD ["cat", "/etc/os-release"]`,
          expected: `cat
/etc/os-release`,
          hints: ["Split the command: the executable into `ENTRYPOINT`, the argument into `CMD`."],
          solution: `FROM alpine:3.20
ENTRYPOINT ["cat"]
CMD ["/etc/os-release"]`,
          explain: "`docker image inspect` shows `Config.Entrypoint` and `Config.Cmd` separately. Reading the metadata is how you find out what an unfamiliar image will run before you start it.",
        },
      ],
      interview: [
        { q: "What is the difference between ENTRYPOINT and CMD?", a: "ENTRYPOINT sets the executable the container always runs; CMD provides default arguments (or the default command when there is no entrypoint). Arguments to docker run replace CMD and are appended to ENTRYPOINT; --entrypoint overrides the entrypoint itself." },
        { q: "Why do entrypoint scripts end with exec \"$@\"?", a: "exec replaces the shell process with the target command, so the application becomes PID 1 and receives signals such as SIGTERM directly from docker stop. Without exec the shell stays PID 1, does not forward signals, and the container is killed after the stop timeout." },
        { q: "When would you use ENTRYPOINT in a Dockerfile?", a: "When the image wraps a single tool or application and users should only pass arguments, for example a CLI image (docker run mytool --version), or with a wrapper script that prepares the environment before exec-ing the main process." },
      ],
    },
    {
      id: "build-args-and-labels",
      title: "Build arguments & labels",
      summary: "Parameterize builds with ARG, and attach metadata with LABEL and EXPOSE.",
      minutes: 20,
      theory: [
        { type: "code", label: "ARG versus ENV", code: `ARG ALPINE_VERSION=3.20
FROM alpine:\${ALPINE_VERSION}           # ARG before FROM can parameterize the base image
ARG APP_VERSION=dev                     # set with: docker build --build-arg APP_VERSION=1.2.0 .
ENV APP_VERSION=\${APP_VERSION}           # copy it into ENV if the running app needs it
LABEL org.opencontainers.image.version=\${APP_VERSION}
EXPOSE 8080                             # documents the port; does not publish it` },
        { type: "list", items: [
          "`ARG` exists **only during the build**. Containers do not see it unless you copy it into an `ENV`.",
          "An `ARG` declared before `FROM` is only usable in `FROM` lines; declare it again after `FROM` to use it in later instructions.",
          "`LABEL` attaches metadata (version, source repository, maintainer). The `org.opencontainers.image.*` keys are the standard.",
          "`EXPOSE` is documentation and a hint for tools; publishing a port still needs `docker run -p 8080:8080`.",
        ] },
        { type: "warn", text: "Build arguments are recorded in the image history. Like `ENV`, they are not a safe place for passwords or tokens." },
        { type: "tip", text: "CI pipelines usually pass `--build-arg APP_VERSION=$GIT_SHA` and set the version label, so every image can be traced back to the commit that built it." },
      ],
      example: {
        title: "A default build argument reaches the app through ENV",
        code: `FROM alpine:3.20
ARG APP_VERSION=dev
ENV APP_VERSION=\${APP_VERSION}
CMD ["sh", "-c", "echo version $APP_VERSION"]`,
        output: `version dev`,
        notes: ["With `--build-arg APP_VERSION=1.2.0` the same Dockerfile would print `version 1.2.0`."],
      },
      challenges: [
        {
          id: "arg-is-build-only",
          title: "Make a build argument visible at run time",
          task: "The image is built with `ARG RELEASE=2024.06` as a default, but the container prints an empty release. Make the container print `release 2024.06`.",
          starter: `FROM alpine:3.20
ARG RELEASE=2024.06
CMD ["sh", "-c", "echo release $RELEASE"]`,
          expected: `release 2024.06`,
          hints: ["`ARG` values disappear after the build.", "Copy it into the environment: `ENV RELEASE=${RELEASE}`."],
          solution: `FROM alpine:3.20
ARG RELEASE=2024.06
ENV RELEASE=\${RELEASE}
CMD ["sh", "-c", "echo release $RELEASE"]`,
          explain: "`ARG` is for the build; `ENV` is for the container. Bridging them with `ENV X=${X}` is the standard way to stamp a build-time value into the runtime.",
        },
        {
          id: "label-and-expose",
          title: "Add metadata",
          task: "Add the OCI label `org.opencontainers.image.version` with value `1.4.0`, and expose port `8080/tcp`. The check prints the label, then the exposed ports.",
          check: "verify",
          verify: `jq -r '.Config.Labels["org.opencontainers.image.version"] // "none", ((.Config.ExposedPorts // {}) | keys | join(","))'`,
          starter: `FROM alpine:3.20
CMD ["true"]`,
          expected: `1.4.0
8080/tcp`,
          hints: ["`LABEL org.opencontainers.image.version=1.4.0`.", "`EXPOSE 8080`."],
          solution: `FROM alpine:3.20
LABEL org.opencontainers.image.version=1.4.0
EXPOSE 8080
CMD ["true"]`,
          explain: "Both end up in the image metadata, where registries, scanners and humans can read them. `EXPOSE` alone does not open anything on the host.",
        },
      ],
      interview: [
        { q: "What is the difference between ARG and ENV?", a: "ARG defines a variable available only during the build (settable with --build-arg) and is not present in running containers. ENV sets an environment variable that exists both during the build and in every container, and can be overridden with docker run -e." },
        { q: "Does EXPOSE publish a port?", a: "No. EXPOSE only documents which ports the application listens on and is used by tools (and -P). To make a port reachable from the host you still publish it with docker run -p host:container or a ports entry in Compose." },
        { q: "How do you trace an image back to the code that built it?", a: "Pass the commit SHA and version as build arguments and record them in OCI labels (org.opencontainers.image.revision, .version, .source), tag the image with the version or SHA, and keep the build logs. docker image inspect then shows the labels." },
      ],
    },
  ],
};

export default level;
