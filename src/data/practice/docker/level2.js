// Docker · Level 2 — Building well. Schema: see src/data/practice/index.js.
// "verify" checks read `docker image inspect` (plus SizeMB): layer counts via .RootFS.Layers, size via .SizeMB.
const NODE_APP = {
  "package.json": `{ "name": "shop", "version": "1.0.0" }
`,
  "server.js": `console.log("server")
`,
  ".env": `DB_PASSWORD=hunter2
`,
  "node_modules/left-pad/index.js": `module.exports = 1
`,
  "notes/todo.md": `- ship it
`,
};

const level = {
  id: "docker-building",
  title: "Building well",
  summary: "Layers and the build cache, a lean build context with .dockerignore, multi-stage builds and keeping images small.",
  lessons: [
    {
      id: "layers-and-cache",
      title: "Layers & the build cache",
      summary: "Why instruction order decides how fast rebuilds are, and how to keep the number of layers sensible.",
      minutes: 25,
      files: NODE_APP,
      theory: [
        { type: "p", text: "Each `RUN`, `COPY` and `ADD` instruction produces a **layer**: the file-system changes it made. Docker caches every layer. On a rebuild, it reuses a cached layer as long as the instruction **and everything before it** are unchanged; the first changed instruction, and every one after it, is rebuilt." },
        { type: "code", label: "order for the cache", code: `# Slow: any source change invalidates the dependency install
COPY . .
RUN npm ci

# Fast: dependencies are reinstalled only when package*.json changes
COPY package.json package-lock.json ./
RUN npm ci
COPY . .` },
        { type: "list", items: [
          "Put what changes **least** first (base image, system packages, dependency manifests) and what changes **most** last (your source code).",
          "Chain related commands in one `RUN` with `&&`, and clean up in the **same** `RUN`. A file deleted in a later layer still takes space in the earlier one.",
          "`docker history image` lists the layers and the size each one added.",
        ] },
        { type: "warn", text: "`RUN apt-get update` in one layer and `RUN apt-get install x` in another is a classic bug: the cached `update` layer can be months old, so the install fetches stale package lists or fails. Always run them in the same `RUN`." },
        { type: "tip", text: "With BuildKit, `RUN --mount=type=cache,target=/root/.npm npm ci` keeps the package manager's download cache between builds without putting it in the image." },
      ],
      example: {
        title: "Counting layers",
        code: `FROM alpine:3.20
RUN mkdir /app
RUN echo one > /app/a
RUN echo two > /app/b
CMD ["ls", "/app"]`,
        output: `a
b`,
        notes: ["Three `RUN` instructions added three layers on top of the base image's one."],
      },
      challenges: [
        {
          id: "fewer-layers",
          title: "Combine related commands",
          task: "Produce the same files with a **single** `RUN` instruction. The check prints the number of layers in the image (the alpine base has one).",
          check: "verify",
          verify: `jq '.RootFS.Layers | length'`,
          starter: `FROM alpine:3.20
RUN mkdir /app
RUN echo one > /app/a
RUN echo two > /app/b
CMD ["ls", "/app"]`,
          expected: `2`,
          hints: ["Join the commands with `&&` in one `RUN`.", "`RUN mkdir /app && echo one > /app/a && echo two > /app/b`."],
          solution: `FROM alpine:3.20
RUN mkdir /app && echo one > /app/a && echo two > /app/b
CMD ["ls", "/app"]`,
          explain: "Fewer layers matters less than it used to, but grouping commands that belong together keeps clean-up in the same layer as the mess, which is what actually shrinks images.",
        },
        {
          id: "manifest-first",
          title: "Copy the manifest before the source",
          task: "Restructure the Dockerfile so `package.json` is copied and the (simulated) dependency install runs **before** the rest of the source is copied. The check prints the instructions' order from the image history labels: the `install` label must come before `source`.",
          check: "verify",
          verify: `jq -r '.Config.Labels.order'`,
          starter: `FROM alpine:3.20
WORKDIR /app
COPY . .
RUN echo "installed $(cat package.json | wc -c) bytes of deps" > deps.txt
LABEL order="source,install"
CMD ["cat", "deps.txt"]`,
          expected: `install,source`,
          hints: ["`COPY package.json ./` first, then the `RUN`, then `COPY . .`.", "Update the label to describe the new order: `LABEL order=\"install,source\"`."],
          solution: `FROM alpine:3.20
WORKDIR /app
COPY package.json ./
RUN echo "installed $(cat package.json | wc -c) bytes of deps" > deps.txt
COPY . .
LABEL order="install,source"
CMD ["cat", "deps.txt"]`,
          explain: "Now editing `server.js` invalidates only the final `COPY`, and the expensive install step is served from cache. On a real Node or Go project this turns a two-minute rebuild into a few seconds. (The label is only there so the check can see the order you chose.)",
        },
      ],
      interview: [
        { q: "How does Docker's build cache decide what to rebuild?", a: "Each instruction's layer is cached keyed on the instruction and its inputs (for COPY, the files' checksums) and on all previous layers. At the first instruction whose key changed, the cache is invalidated and that instruction and all following ones are rebuilt." },
        { q: "How do you structure a Dockerfile so dependency installs are cached?", a: "Copy only the dependency manifests (package.json and lockfile, go.mod and go.sum, requirements.txt) and run the install, then copy the rest of the source. Code changes then reuse the cached dependency layer." },
        { q: "Why should apt-get update and apt-get install be in the same RUN?", a: "If they are separate, the update layer gets cached and later builds install against an old package index, which can fail or install outdated versions. Combining them (and cleaning /var/lib/apt/lists in the same RUN) keeps the index fresh and the layer small." },
      ],
    },
    {
      id: "dockerignore",
      title: "A lean build context with .dockerignore",
      summary: "Keep secrets, dependencies and junk out of the build context and the image.",
      minutes: 20,
      files: NODE_APP,
      theory: [
        { type: "p", text: "`docker build .` sends the whole directory to the builder as the **build context**. A `.dockerignore` file excludes paths from it, with the same syntax as `.gitignore`. Excluded files cannot be copied into the image, even by `COPY . .`." },
        { type: "code", label: ".dockerignore", code: `.git
node_modules
.env
*.log
notes/
Dockerfile
.dockerignore` },
        { type: "list", items: [
          "**Security**: `.env`, credentials and SSH keys never reach the builder, so a careless `COPY . .` cannot leak them into a layer.",
          "**Speed**: `node_modules` and `.git` can be hundreds of megabytes that are uploaded on every build for nothing.",
          "**Correctness**: dependencies should be installed in the image for its platform, not copied from your laptop.",
        ] },
        { type: "warn", text: "Once a secret is in an image layer, deleting it in a later instruction does not remove it: the earlier layer still contains it. The only fix is to rebuild without it and rotate the secret." },
        { type: "tip", text: "Start from an allow-list when you can: ignore everything with `*`, then re-include what the image needs with `!src/`, `!package.json`." },
      ],
      example: {
        title: "What COPY . . picks up without a .dockerignore",
        code: `FROM alpine:3.20
WORKDIR /app
COPY . .
CMD ["sh", "-c", "find . -type f | sort"]`,
        output: `./.env
./Dockerfile
./node_modules/left-pad/index.js
./notes/todo.md
./package.json
./server.js`,
        notes: ["The database password in `.env` is now inside the image."],
      },
      challenges: [
        {
          id: "ignore-the-junk",
          title: "Keep secrets and dependencies out",
          task: "Write a `.dockerignore` (the challenge's second file) that excludes `.env`, `node_modules`, `notes`, the `Dockerfile` and the `.dockerignore` itself, so the image contains only `package.json` and `server.js`.",
          starter: `FROM alpine:3.20
WORKDIR /app
COPY . .
CMD ["sh", "-c", "find . -type f | sort"]`,
          starterFiles: { ".dockerignore": `# TODO
` },
          solutionFiles: { ".dockerignore": `.env
node_modules
notes
Dockerfile
.dockerignore
` },
          expected: `./package.json
./server.js`,
          hints: ["One path or pattern per line, like `.gitignore`.", "List `.env`, `node_modules`, `notes`, `Dockerfile` and `.dockerignore`."],
          solution: `FROM alpine:3.20
WORKDIR /app
COPY . .
CMD ["sh", "-c", "find . -type f | sort"]`,
          explain: "The Dockerfile did not change at all; the context did. With the ignore file in place, `COPY . .` can no longer leak the password or ship your laptop's `node_modules`.",
        },
      ],
      interview: [
        { q: "What is .dockerignore for?", a: "It excludes files from the build context sent to the builder. That speeds up builds, keeps secrets (.env, keys) and local artefacts (node_modules, .git) out of the image, and prevents COPY . . from picking them up." },
        { q: "You accidentally built an image with a secret file in it, then added RUN rm secret. Is it safe?", a: "No. The secret remains in the earlier layer and can be extracted from the image or its history. Rebuild without the secret (and add it to .dockerignore), delete the old image from registries, and rotate the secret." },
        { q: "Why not copy node_modules from the host into the image?", a: "They may contain binaries built for a different OS or CPU architecture, include dev dependencies, and bloat the context. Install dependencies inside the image (npm ci) from the lockfile instead." },
      ],
    },
    {
      id: "multi-stage-builds",
      title: "Multi-stage builds",
      summary: "Build in one stage with all the tools, ship only the result in a small final stage.",
      minutes: 30,
      theory: [
        { type: "p", text: "A build often needs compilers, package managers and dev dependencies that the running app does not. A **multi-stage** Dockerfile has several `FROM` lines: early stages build, and the final stage copies only the artefacts it needs with `COPY --from=stage`. Everything else is discarded." },
        { type: "code", label: "a Go service", code: `FROM golang:1.23-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12
COPY --from=build /out/server /server
USER nonroot
ENTRYPOINT ["/server"]` },
        { type: "list", items: [
          "Name stages with `AS name` and refer to them in `COPY --from=name`.",
          "The final image contains only its own base plus what you copied: often 10 to 50 times smaller than the build stage, with far fewer packages to patch.",
          "`docker build --target build .` stops at a stage, handy for running tests in CI.",
        ] },
        { type: "warn", text: "A statically linked binary (Go with `CGO_ENABLED=0`, Rust with musl) can run on `scratch` or distroless. A dynamically linked one needs the right libc in the final stage, or it fails with a confusing \"not found\" error." },
        { type: "tip", text: "Small final images are not only about disk: fewer packages means fewer vulnerabilities reported by scanners, and faster pulls when you scale out." },
      ],
      example: {
        title: "Build with Python, ship without it",
        code: `FROM alpine:3.20 AS build
RUN apk add --no-cache python3
RUN mkdir /out && python3 -c "print(sum(range(101)))" > /out/report.txt

FROM alpine:3.20
COPY --from=build /out/report.txt /report.txt
CMD ["sh", "-c", "cat /report.txt; command -v python3 || echo 'no python in final image'"]`,
        output: `5050
no python in final image`,
        notes: ["Python generated the report in the first stage; the final image has only the report."],
      },
      challenges: [
        {
          id: "ship-only-the-artefact",
          title: "Drop the build tools from the final image",
          task: "The single-stage image keeps Python, which the app does not need at run time. Split it into a `build` stage that generates `/out/report.txt` and a final `alpine:3.20` stage that only copies the report. The check prints the image size rounded to MB and whether it is under 20 MB.",
          check: "verify",
          verify: `jq -r '.SizeMB < 20'`,
          starter: `FROM alpine:3.20
RUN apk add --no-cache python3
RUN mkdir /out && python3 -c "print(sum(range(101)))" > /out/report.txt
CMD ["cat", "/out/report.txt"]`,
          expected: `true`,
          hints: ["Name the first stage: `FROM alpine:3.20 AS build`.", "Start a second `FROM alpine:3.20` and `COPY --from=build /out/report.txt /report.txt`."],
          solution: `FROM alpine:3.20 AS build
RUN apk add --no-cache python3
RUN mkdir /out && python3 -c "print(sum(range(101)))" > /out/report.txt

FROM alpine:3.20
COPY --from=build /out/report.txt /report.txt
CMD ["cat", "/report.txt"]`,
          explain: "The single-stage image carried roughly 40 MB of Python the app never uses; the final stage is just alpine plus a tiny file. The same pattern applies to compilers, test tools and dev dependencies.",
        },
        {
          id: "copy-only-what-you-need",
          title: "Copy only the artefact",
          task: "The build stage leaves a binary (`/out/app`) and a large build log (`/out/build.log`) in `/out`. The final stage copies the whole directory. Copy only the binary into `/app/`, so the container lists just `app`.",
          starter: `FROM alpine:3.20 AS build
RUN mkdir /out && echo "#!/bin/sh" > /out/app && chmod +x /out/app && head -c 100000 /dev/zero > /out/build.log

FROM alpine:3.20
COPY --from=build /out/ /app/
CMD ["ls", "/app"]`,
          expected: `app`,
          hints: ["`COPY --from` can copy a single file.", "`COPY --from=build /out/app /app/app`."],
          solution: `FROM alpine:3.20 AS build
RUN mkdir /out && echo "#!/bin/sh" > /out/app && chmod +x /out/app && head -c 100000 /dev/zero > /out/build.log

FROM alpine:3.20
COPY --from=build /out/app /app/app
CMD ["ls", "/app"]`,
          explain: "A multi-stage build only helps if the final `COPY --from` is selective. Copying a whole output directory drags logs, caches and intermediate files into the image you ship.",
        },
      ],
      interview: [
        { q: "What is a multi-stage build and why use it?", a: "A Dockerfile with several FROM stages where earlier stages build or test and the final stage copies only the needed artefacts with COPY --from. The shipped image excludes compilers, package managers and source code, so it is smaller, faster to pull and has a smaller attack surface." },
        { q: "Can you run a Go binary in a scratch image?", a: "Yes if it is statically linked (CGO_ENABLED=0). You may still need CA certificates for TLS and time zone data copied in, or use a distroless static image that includes them. A dynamically linked binary needs a compatible libc." },
        { q: "How do you run tests in a multi-stage build without shipping test tools?", a: "Add a test stage (FROM build AS test, RUN go test ./...) and build it in CI with --target test, or make the final stage depend on it. The final image still only copies the binary from the build stage." },
      ],
    },
    {
      id: "image-size",
      title: "Keeping images small",
      summary: "Clean up in the same layer, choose a slim base, and measure the result.",
      minutes: 20,
      theory: [
        { type: "list", items: [
          "**Base image**: `alpine` (about 8 MB) and distroless images are far smaller than full distributions; `-slim` variants of Debian-based images are a good middle ground when you need glibc.",
          "**Same-layer clean-up**: download, use and delete temporary files inside one `RUN`. Deleting in a later `RUN` hides the files but the earlier layer still ships them.",
          "**No caches**: `apk add --no-cache`, `apt-get install --no-install-recommends` followed by `rm -rf /var/lib/apt/lists/*`, `pip install --no-cache-dir`.",
          "**Measure**: `docker image ls` shows the size, `docker history` shows which instruction added what.",
        ] },
        { type: "code", label: "same-layer clean-up", code: `# 30 MB shipped, even though it is \"deleted\"
RUN head -c 30000000 /dev/urandom > /tmp/blob
RUN rm /tmp/blob

# nothing shipped
RUN head -c 30000000 /dev/urandom > /tmp/blob && sha256sum /tmp/blob > /blob.sha && rm /tmp/blob` },
        { type: "warn", text: "Do not chase the smallest image at any cost. Alpine uses musl, not glibc, which occasionally breaks native dependencies or changes DNS behaviour. Measure, and pick the smallest base your app runs correctly on." },
        { type: "tip", text: "`docker image inspect image --format '{{.Size}}'` prints the size in bytes, which is easy to assert in CI so images cannot silently grow." },
      ],
      example: {
        title: "Measuring an image",
        code: `FROM alpine:3.20
CMD ["true"]`,
        output: ``,
        notes: ["This image runs `true` and prints nothing. Its size is the alpine base, roughly 8 MB, which the challenge below compares against."],
      },
      challenges: [
        {
          id: "clean-up-same-layer",
          title: "Delete in the same layer",
          task: "The build downloads (simulates) a 30 MB blob, records its checksum and deletes it in a separate step, so the image is still over 30 MB. Do it in one `RUN` so the image stays under 20 MB. The check prints whether it is under 20 MB.",
          check: "verify",
          verify: `jq -r '.SizeMB < 20'`,
          starter: `FROM alpine:3.20
RUN head -c 30000000 /dev/urandom > /tmp/blob && sha256sum /tmp/blob > /blob.sha
RUN rm /tmp/blob
CMD ["cat", "/blob.sha"]`,
          expected: `true`,
          hints: ["A file deleted in a later layer is still stored in the layer that created it.", "Chain the `rm` with `&&` onto the same `RUN`."],
          solution: `FROM alpine:3.20
RUN head -c 30000000 /dev/urandom > /tmp/blob && sha256sum /tmp/blob > /blob.sha && rm /tmp/blob
CMD ["cat", "/blob.sha"]`,
          explain: "Layers are additive snapshots: the second `RUN` only recorded a deletion on top of a layer that still holds the 30 MB. Creating and removing the file within one `RUN` means it never reaches any layer.",
        },
      ],
      interview: [
        { q: "Why does deleting files in a later RUN not reduce image size?", a: "Each layer is an immutable snapshot of changes. A deletion in a later layer only adds a whiteout marker; the earlier layer that added the file is still part of the image and is pulled with it. Clean up in the same RUN that created the files, or use a multi-stage build." },
        { q: "How do you make a Docker image smaller?", a: "Use a slim or minimal base (alpine, -slim, distroless), use multi-stage builds to leave build tools behind, install with --no-cache or --no-install-recommends and remove package lists in the same RUN, keep the build context lean with .dockerignore, and measure with docker history." },
        { q: "What are the trade-offs of Alpine-based images?", a: "They are very small, but Alpine uses musl libc and busybox, so some native modules, prebuilt binaries and glibc-specific behaviour (DNS resolution, locale handling) can differ or break. Debian slim or distroless images are safer when compatibility matters." },
      ],
    },
  ],
};

export default level;
