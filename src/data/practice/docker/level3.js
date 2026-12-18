// Docker · Level 3 — Production images. Schema: see src/data/practice/index.js.
// Most checks read the image metadata (`docker image inspect`) because these properties are configuration, not output.
const level = {
  id: "docker-production",
  title: "Production images",
  summary: "Run as a non-root user, add a healthcheck, handle signals as PID 1, and declare volumes and safe defaults.",
  lessons: [
    {
      id: "non-root-user",
      title: "Run as a non-root user",
      summary: "Create a dedicated user, give it only the files it needs, and switch to it with USER.",
      minutes: 25,
      theory: [
        { type: "p", text: "By default a container's process runs as **root** (UID 0). Containers are isolated, but root inside a container is still root to the kernel: a container escape, a mounted host directory or a misconfigured volume becomes far more dangerous. Production images should run as an unprivileged user." },
        { type: "code", label: "a dedicated user", code: `FROM alpine:3.20
RUN addgroup -S app && adduser -S -G app app      # Debian: groupadd -r app && useradd -r -g app app
WORKDIR /app
COPY --chown=app:app . .                          # files owned by the app user
USER app                                          # everything after this, and the container, runs as app
CMD ["./server"]` },
        { type: "list", items: [
          "`USER` affects later `RUN` instructions and the running container. Install packages **before** switching, since that needs root.",
          "`COPY --chown=user:group` sets ownership while copying, avoiding a separate `RUN chown` layer that duplicates the files.",
          "Ports below 1024 need extra privileges; let the app listen on 8080 and map it with `-p 80:8080`.",
          "Kubernetes can enforce this: `runAsNonRoot: true` refuses to start an image whose user is root.",
        ] },
        { type: "warn", text: "`USER 1000` with no matching user works but leaves `$HOME` and the user name undefined, which some programs trip over. Create the user explicitly, or use a base image that provides one (distroless's `nonroot`)." },
        { type: "tip", text: "`docker run --rm image id` shows the user and groups a container runs as. Add it to your image review checklist." },
      ],
      example: {
        title: "Who am I inside the container?",
        code: `FROM alpine:3.20
RUN adduser -D -H appuser
USER appuser
CMD ["id", "-un"]`,
        output: `appuser`,
        notes: ["Without the `USER` line, this would print `root`."],
      },
      challenges: [
        {
          id: "switch-user",
          title: "Drop root",
          task: "Create a user `app` and make the container run as it. The check prints the user configured in the image metadata.",
          check: "verify",
          verify: `jq -r '.Config.User // "root"'`,
          starter: `FROM alpine:3.20
CMD ["id", "-un"]`,
          expected: `app`,
          hints: ["`RUN adduser -D app` creates the user on Alpine.", "Then `USER app`."],
          solution: `FROM alpine:3.20
RUN adduser -D app
USER app
CMD ["id", "-un"]`,
          explain: "`Config.User` is empty (root) in the starter. Setting `USER` records it in the image, so every container started from it, and every orchestrator policy that checks it, sees a non-root user.",
        },
        {
          id: "owned-files",
          title: "Give the user its files",
          task: "The app runs as `app` and must be able to write `data/state.txt` inside `/app`. The starter's directory belongs to root, so the write fails. Fix ownership so the container prints `saved`.",
          files: { "app.sh": `#!/bin/sh
mkdir -p data && echo ok > data/state.txt && echo saved
` },
          starter: `FROM alpine:3.20
RUN adduser -D app
WORKDIR /app
COPY app.sh .
USER app
CMD ["sh", "-c", "sh app.sh 2>/dev/null || echo 'permission denied'"]`,
          expected: `saved`,
          hints: ["`WORKDIR` creates `/app` owned by root.", "Change its owner while still root: `RUN chown app:app /app`, or `COPY --chown=app:app` plus creating the directory with the right owner."],
          solution: `FROM alpine:3.20
RUN adduser -D app
WORKDIR /app
COPY --chown=app:app app.sh .
RUN chown app:app /app
USER app
CMD ["sh", "-c", "sh app.sh 2>/dev/null || echo 'permission denied'"]`,
          explain: "Switching to a non-root user is half the job; the user also needs write access exactly where the app writes, and nowhere else. Do the `chown` before `USER`, while the build still runs as root.",
        },
      ],
      interview: [
        { q: "Why should containers not run as root?", a: "UID 0 inside the container is UID 0 on the host kernel (unless user namespaces are used). A container escape, a mounted host path or a writable sensitive file then gives an attacker root-level access. Running as an unprivileged user limits the damage of any compromise." },
        { q: "How do you run a container as a non-root user?", a: "Create a user in the Dockerfile (adduser or useradd), give it ownership of only the paths it writes (COPY --chown, chown before USER), and set USER. Orchestrators can enforce it with runAsNonRoot or a fixed runAsUser." },
        { q: "Your non-root app cannot bind to port 80. What do you do?", a: "Listen on an unprivileged port such as 8080 inside the container and publish it as 80 on the host or load balancer (-p 80:8080, a Service port mapping). Avoid running as root or granting CAP_NET_BIND_SERVICE just for the port." },
      ],
    },
    {
      id: "healthchecks",
      title: "Healthchecks",
      summary: "Tell Docker how to tell whether the app inside is actually working, not just running.",
      minutes: 20,
      theory: [
        { type: "p", text: "A running process is not necessarily a working service: it may be deadlocked or unable to reach its database. A `HEALTHCHECK` runs a command inside the container at an interval; its exit status (0 healthy, 1 unhealthy) is shown in `docker ps` and used by Compose `depends_on: condition: service_healthy` and by Swarm." },
        { type: "code", label: "HEALTHCHECK", code: `HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \\
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1` },
        { type: "list", items: [
          "`--start-period` gives a slow-starting app time before failures count.",
          "`--retries` is how many consecutive failures mark the container unhealthy.",
          "The command runs **inside** the container, so the tool it uses (wget, curl, a tiny binary) must be in the image.",
          "Kubernetes ignores `HEALTHCHECK`; it uses its own liveness and readiness probes, which you configure in the pod spec.",
        ] },
        { type: "warn", text: "Keep the health endpoint cheap and honest. A check that queries every dependency can take the whole fleet down when one dependency is slow; a check that always returns 200 tells you nothing." },
        { type: "tip", text: "`docker inspect --format '{{json .State.Health}}' container` shows the last results and their output, which is where to look when a container is stuck in `starting`." },
      ],
      example: {
        title: "A healthcheck in the image metadata",
        code: `FROM alpine:3.20
HEALTHCHECK --interval=30s CMD ["true"]
CMD ["true"]`,
        output: ``,
        notes: ["The container prints nothing; the healthcheck lives in the image configuration, which the challenge inspects."],
      },
      challenges: [
        {
          id: "add-healthcheck",
          title: "Add a healthcheck",
          task: "Add a healthcheck that runs `wget -qO- http://127.0.0.1:8080/health` every 15 seconds with 3 retries. The check prints the configured interval in seconds and the retries.",
          check: "verify",
          verify: `jq -r 'if .Config.Healthcheck then "\\(.Config.Healthcheck.Interval / 1000000000) \\(.Config.Healthcheck.Retries)" else "none" end'`,
          starter: `FROM alpine:3.20
CMD ["sleep", "3600"]`,
          expected: `15 3`,
          hints: ["`HEALTHCHECK --interval=15s --retries=3 CMD wget -qO- http://127.0.0.1:8080/health || exit 1`.", "Busybox in Alpine provides `wget`, so nothing needs installing."],
          solution: `FROM alpine:3.20
HEALTHCHECK --interval=15s --retries=3 CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["sleep", "3600"]`,
          explain: "Docker stores the interval in nanoseconds, hence the division. With this in place `docker ps` shows `healthy` or `unhealthy`, and Compose can wait for the service to be healthy before starting its dependents.",
        },
      ],
      interview: [
        { q: "What does a Docker HEALTHCHECK do?", a: "It runs a command inside the container periodically; exit 0 means healthy and non-zero unhealthy. The status appears in docker ps and inspect, Compose can make dependents wait for healthy, and Swarm replaces unhealthy tasks. Kubernetes uses its own probes instead." },
        { q: "What makes a good health endpoint?", a: "It is cheap, fast and reflects whether this instance can serve traffic. Liveness should check the process itself (not dependencies) so it does not cascade restarts; readiness can include critical dependencies so traffic is withheld when they are down." },
        { q: "What is the difference between liveness and readiness probes in Kubernetes?", a: "A failing liveness probe restarts the container (the process is broken). A failing readiness probe removes the pod from load balancing without restarting it (it is temporarily unable to serve). Mixing them up causes restart loops or traffic to unready pods." },
      ],
    },
    {
      id: "signals-and-pid1",
      title: "Exec form, PID 1 & graceful shutdown",
      summary: "Why the shell form of CMD breaks docker stop, and how exec form and an init process fix it.",
      minutes: 25,
      theory: [
        { type: "p", text: "The first process in a container is **PID 1**. `docker stop` sends it SIGTERM, waits 10 seconds, then sends SIGKILL. So whatever runs as PID 1 must receive SIGTERM and shut the app down cleanly." },
        { type: "code", label: "shell form versus exec form", code: `CMD node server.js                 # shell form: PID 1 is /bin/sh -c "node server.js"
CMD ["node", "server.js"]          # exec form: PID 1 is node itself

ENTRYPOINT ["tini", "--"]          # a tiny init as PID 1: forwards signals, reaps zombies
CMD ["node", "server.js"]` },
        { type: "list", items: [
          "With the **shell form**, `/bin/sh` is PID 1 and does not forward SIGTERM to the app; the app is killed after the timeout with no chance to finish requests.",
          "The kernel gives PID 1 no default signal handlers: if the app itself does not handle SIGTERM, it is ignored. An init such as `tini` (or `docker run --init`) fixes that and also reaps zombie processes.",
          "`STOPSIGNAL SIGQUIT` changes the signal `docker stop` sends, for apps (like nginx) that use a different one for graceful shutdown.",
        ] },
        { type: "warn", text: "A container that always takes exactly 10 seconds to stop is the symptom of this problem. It also means in-flight requests are cut off on every deploy." },
        { type: "tip", text: "In the app, handle SIGTERM by stopping accepting new work, finishing in-flight requests and closing connections, then exiting. Set the orchestrator's grace period longer than that drain time." },
      ],
      example: {
        title: "Exec form in the metadata",
        code: `FROM alpine:3.20
CMD ["echo", "exec form"]`,
        output: `exec form`,
        notes: ["`Config.Cmd` is `[\"echo\", \"exec form\"]`; with the shell form it would be `[\"/bin/sh\", \"-c\", \"echo exec form\"]`."],
      },
      challenges: [
        {
          id: "exec-form",
          title: "Make the app PID 1",
          task: "Rewrite the `CMD` in exec form so the program, not a shell, is PID 1. The check prints the first element of the configured command.",
          check: "verify",
          verify: `jq -r '.Config.Cmd[0]'`,
          starter: `FROM alpine:3.20
CMD sleep 3600`,
          expected: `sleep`,
          hints: ["The shell form is stored as `[\"/bin/sh\", \"-c\", \"sleep 3600\"]`.", "Use a JSON array: `CMD [\"sleep\", \"3600\"]`."],
          solution: `FROM alpine:3.20
CMD ["sleep", "3600"]`,
          explain: "With the shell form, `docker stop` signals `/bin/sh`, which ignores it, and `sleep` is killed 10 seconds later. In exec form `sleep` is PID 1 and receives the signal itself.",
        },
        {
          id: "add-init",
          title: "Add an init process",
          task: "Install `tini` and make it the entrypoint, running the app (`sleep 3600`) as its child. The check prints the entrypoint and command joined.",
          check: "verify",
          verify: `jq -r '((.Config.Entrypoint // []) + (.Config.Cmd // [])) | join(" ")'`,
          starter: `FROM alpine:3.20
CMD ["sleep", "3600"]`,
          expected: `/sbin/tini -- sleep 3600`,
          hints: ["`RUN apk add --no-cache tini` installs it at `/sbin/tini`.", "`ENTRYPOINT [\"/sbin/tini\", \"--\"]` and keep the `CMD`."],
          solution: `FROM alpine:3.20
RUN apk add --no-cache tini
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sleep", "3600"]`,
          explain: "tini becomes PID 1, forwards SIGTERM to the app and reaps orphaned child processes. `--` separates tini's own options from the command it runs.",
        },
        {
          id: "stop-signal",
          title: "Change the stop signal",
          task: "This app shuts down gracefully on `SIGQUIT`, not SIGTERM. Configure the image so `docker stop` sends `SIGQUIT`. The check prints the configured stop signal.",
          check: "verify",
          verify: `jq -r '.Config.StopSignal // "SIGTERM (default)"'`,
          starter: `FROM alpine:3.20
CMD ["sleep", "3600"]`,
          expected: `SIGQUIT`,
          hints: ["There is a Dockerfile instruction named after exactly this setting."],
          solution: `FROM alpine:3.20
STOPSIGNAL SIGQUIT
CMD ["sleep", "3600"]`,
          explain: "nginx and some other servers treat SIGQUIT as graceful shutdown and SIGTERM as fast shutdown. `STOPSIGNAL` records the right signal in the image so every `docker stop` uses it.",
        },
      ],
      interview: [
        { q: "Why does a container take 10 seconds to stop?", a: "docker stop sent SIGTERM to PID 1, it did not exit, and Docker killed it with SIGKILL after the default 10 second timeout. Common causes: the shell form of CMD (sh as PID 1 does not forward signals), an app that ignores SIGTERM, or an entrypoint script without exec." },
        { q: "What is special about PID 1 in a container?", a: "Signals sent to PID 1 have no default action unless the process installs a handler, so an app that does not handle SIGTERM ignores it. PID 1 must also reap orphaned zombie processes. An init like tini or docker run --init handles both." },
        { q: "What is the difference between the shell form and the exec form of CMD?", a: "The shell form (CMD cmd args) runs /bin/sh -c 'cmd args', so the shell is PID 1 and variables are expanded by it. The exec form (CMD [\"cmd\", \"args\"]) runs the program directly as PID 1, which receives signals, and does no shell processing." },
      ],
    },
    {
      id: "volumes-and-defaults",
      title: "Volumes & safe runtime defaults",
      summary: "Declare where data lives, keep the image immutable, and ship defaults that are safe in production.",
      minutes: 20,
      theory: [
        { type: "p", text: "A container's writable layer disappears with the container. Data that must survive, such as database files and uploads, belongs in a **volume** (managed by Docker) or a **bind mount** (a host path). `VOLUME /data` in a Dockerfile declares a mount point, so data written there is kept outside the container's layer." },
        { type: "code", label: "at run time", code: `docker volume create pgdata
docker run -d -v pgdata:/var/lib/postgresql/data postgres:16      # named volume
docker run --rm -v "$PWD":/work -w /work alpine ls                # bind mount of the current directory
docker run --read-only --tmpfs /tmp myapp                         # immutable root, scratch space in memory` },
        { type: "list", items: [
          "Treat images as **immutable**: configuration comes from the environment, state lives in volumes, so any container can be replaced at any time.",
          "`--read-only` makes the root file system read-only, which blocks a whole class of attacks; give the app a `tmpfs` for scratch files.",
          "Bake **safe** defaults into `ENV` (production mode, sensible log level) and require secrets at run time instead of shipping dev values.",
        ] },
        { type: "warn", text: "Bind-mounting the Docker socket (`-v /var/run/docker.sock:/var/run/docker.sock`) gives the container full control of the host's Docker, equivalent to root on the machine. Only do it for tools that truly need it." },
        { type: "tip", text: "Compose declares volumes, environment and read-only settings next to each service, so the safe run-time setup is versioned with the code instead of living in someone's shell history." },
      ],
      example: {
        title: "A declared volume",
        code: `FROM alpine:3.20
VOLUME /data
CMD ["sh", "-c", "touch /data/ok && echo written"]`,
        output: `written`,
        notes: ["Docker created an anonymous volume at `/data` for this container; data there is not part of the container's layer."],
      },
      challenges: [
        {
          id: "declare-volume",
          title: "Declare the data directory",
          task: "The app keeps its database in `/var/lib/app`. Declare it as a volume so its data is kept outside the container's writable layer. The check prints the image's declared volumes.",
          check: "verify",
          verify: `jq -r '(.Config.Volumes // {}) | keys | join(",") | if . == "" then "none" else . end'`,
          starter: `FROM alpine:3.20
RUN mkdir -p /var/lib/app
CMD ["sleep", "3600"]`,
          expected: `/var/lib/app`,
          hints: ["`VOLUME /var/lib/app`."],
          solution: `FROM alpine:3.20
RUN mkdir -p /var/lib/app
VOLUME /var/lib/app
CMD ["sleep", "3600"]`,
          explain: "Declaring the volume documents where state lives and guarantees that, even when someone forgets `-v`, the data is not silently written into a layer that disappears with the container.",
        },
        {
          id: "safe-defaults",
          title: "Ship production-safe defaults",
          task: "Set `NODE_ENV=production` and `LOG_LEVEL=info` as defaults in the image (the starter ships development values). The check prints the two values from the image environment.",
          check: "verify",
          verify: `jq -r '[.Config.Env[] | select(startswith("NODE_ENV=") or startswith("LOG_LEVEL="))] | sort | join(" ")'`,
          starter: `FROM alpine:3.20
ENV NODE_ENV=development LOG_LEVEL=debug
CMD ["sleep", "3600"]`,
          expected: `LOG_LEVEL=info NODE_ENV=production`,
          hints: ["Change the values in the `ENV` line."],
          solution: `FROM alpine:3.20
ENV NODE_ENV=production LOG_LEVEL=info
CMD ["sleep", "3600"]`,
          explain: "An image's defaults are what runs when nobody overrides them, which in practice is often production. Debug logging can leak data and dev mode can disable security features, so the safe value must be the default and dev the override.",
        },
      ],
      interview: [
        { q: "What is the difference between a volume and a bind mount?", a: "A volume is storage managed by Docker (created with docker volume create or automatically), independent of the host's directory layout and portable across hosts with drivers. A bind mount maps a specific host path into the container, which is handy in development but couples the container to the host file system." },
        { q: "Why should containers be immutable?", a: "If configuration comes from the environment and state lives in volumes or external services, any container can be stopped and replaced by a new one from the same image at any time. That enables rolling deploys, autoscaling and fast recovery, and makes drift between environments impossible." },
        { q: "Why is mounting /var/run/docker.sock into a container dangerous?", a: "Access to the Docker socket allows starting privileged containers and mounting the host's root file system, which is equivalent to root access on the host. Only trusted tooling should get it, and alternatives like rootless Docker or a socket proxy limit the risk." },
      ],
    },
  ],
};

export default level;
