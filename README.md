# Interview Prep Hub — Next.js App

A personal, round-by-round interview playbook for a Full-Stack Engineer (Go + Next.js), built with Next.js 15 (App Router), React 19, JavaScript and Tailwind CSS.

It is organised the way a hiring loop runs (recruiter screen → technical → system design → hiring manager → offer), with a readiness scorecard, a timed mock-interview mode, a pipeline tracker and recruiter briefs per target company. The original reading library is still there under **Study Library**.

Built from Arvind Sharma's resume. It covers Golang/GoFiber, Node.js/NestJS, PostgreSQL, Redis, Docker, Microservices, Next.js/React, System Design, Fintech and DSA, plus a 330+ question bank, 9 quizzes, STAR stories drawn from real projects and self-introduction scripts.

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Run development server
npm run dev

# 3. Open in browser
# http://localhost:3000
```

That's it. The app uses `localStorage` for progress tracking (no backend needed).

## Production build

```bash
npm run build
npm run start
```

## Navigation (by interview round)

| Group | Path | Page |
|---|---|---|
| Game Plan | `/` | Dashboard: readiness by round, next interview, top 3 weak areas |
| | `/pipeline` | Pipeline tracker: company, stage, dates, follow-ups |
| | `/interview-day` | T-24h / T-1h checklist, thank-you template |
| | `/intro` | Self-introduction scripts (60s / 90s / 2 min) |
| By Round | `/recruiter-screen` | Notice, CTC, reason for leaving, "say this / not this" |
| | `/technical-round` | Scoring rubric, coding-problem shape, resume deep dive |
| | `/sysdesign` | System design framework |
| | `/behavioral` | STAR story bank from real projects, with follow-up probes |
| | `/offer` | Offer components, negotiation scripts, counter-offers |
| Practice | `/mock` | Timed mock rounds, self-scored on a 4-point rubric |
| | `/qbank` | 496 questions: Browse (filters, paged) and Flashcards (Leitner spaced repetition) |
| | `/quiz`, `/leetcode` | Skill tests, coding problems |
| | `/practice` | Practice Lab: 10 tracks (Go, DSA in Go, PostgreSQL, Redis, JavaScript, TypeScript, MongoDB, Linux & Bash, Docker, Kafka with Go) of theory, a worked example and challenges you solve locally. Every snippet is run by `npm run practice:verify`. Progress feeds the dashboard |
| Learn | `/learn` | Course catalogue: 17 lessons with progress, "continue where you left off" |
| Companies | `/organizations/*` | Each page starts with a uniform recruiter brief (`CompanyBrief`) |
| Study Library | `/golang`, `/postgresql`, … | Technology reading pages (collapsed in the sidebar) |

## AI mock interviewer (Gemini, free tier)

`/mock` → **AI Interviewer** runs a live interview. Gemini asks one question at a time and follows up on vague answers or unbacked claims, using your profile and the company brief. At the end it grades the transcript per answer on structure, depth, ownership and conciseness, and lists strengths, gaps, overclaims and better versions of your weakest answers. Graded sessions feed the dashboard readiness score. Optional dictation and read-aloud use the browser's speech APIs.

Setup:
1. Create a free key at https://aistudio.google.com/apikey and restrict it to the Generative Language API.
2. `cp .env.example .env.local` and set `GEMINI_API_KEY`.
3. Restart `npm run dev`.

Notes:
- The key is read only by the server routes (`src/app/api/interview/`) and never reaches the browser.
- Default models are `gemini-3.8-flash`, falling back to `gemini-3.5-flash-lite` when the free-tier quota is hit (HTTP 429). Override them with `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`.
- **Free-tier content is used by Google to improve its products.** Don't type anything confidential.
- If you deploy the app, set `AI_ACCESS_CODE` so strangers can't use up your quota.
- The AI routes need the Node server (`next start` or Vercel). They don't work with a static export.

## Learning-platform UI

- **App shell:** collapsible icon sidebar, sticky top bar (breadcrumbs, search, theme toggle), bottom tab bar on mobile.
- **⌘K / Ctrl+K command palette:** jumps to any page or question. The question data is only loaded when the palette is first opened.
- **Lesson layout (automatic):** every document page gets reading time, a reading-progress bar and an "On this page" table of contents built from its `<h2>`s, with the current section highlighted. Lessons (listed in `src/data/nav.js`) also get "Mark complete" and previous/next. Content pages need no changes; keep using plain `<h2>` headings.
- **Themes:** light and dark, defaulting to the OS setting. Colours are CSS variables in `globals.css` and exposed to Tailwind as `bg`, `panel`, `fg`, `muted`, `accent`, etc. Use those tokens in new code, not `slate-*` shades. Code blocks and diagrams stay dark in both themes.
- **UI primitives:** `src/components/ui.js` provides `Button`, `Badge`, `Chip`, `Tabs`, `Panel`, `PageHeader`, `StatTile`, `ProgressBar`, `ProgressRing` and `EmptyState`.

## Project structure (key files)

```
src/
├── app/                      # one folder per route (see table above)
├── components/
│   ├── Sidebar.js            # Icon nav, collapsible rail, mobile drawer, lesson ticks
│   ├── shell/                # TopBar, MobileTabBar, CommandPalette, PageFrame (TOC/lesson), ThemeToggle
│   ├── ui.js                 # Design-system primitives
│   ├── Flashcards.js         # Spaced-repetition deck
│   ├── CompanyBrief.js       # Recruiter brief at the top of each company page
│   ├── PrepChecklist.js      # Persisted checklist (feeds readiness)
│   ├── StoryBank.js          # STAR stories with theme filter + "ready" tracking
│   └── SayThis.js            # "Say this / not this" answer card
├── data/
│   ├── nav.js                # Single source for nav, lessons, mobile tabs
│   ├── practice/             # Practice Lab: one folder per track (levels, lessons, challenges)
│   ├── stories.js            # STAR stories — fill in every [bracket] yourself
│   ├── companies.js          # Fit, angle, risks, questions per target company
│   ├── checklists.js         # Checklist items per round
│   ├── questions.js          # 330+ Q&As
│   └── quizzes.js            # 9 MCQ quizzes
└── lib/
    ├── storage.js            # Guarded localStorage + usePersistentState hook
    └── readiness.js          # Readiness score per round + weak areas
```

## Adding a target company

1. Add an entry to `src/data/companies.js` (`slug`, `company`, `role`, `fit`, `pitch`, `risks`, `screenQs`, `askThem`).
2. Create `src/app/organizations/<slug>/page.js` and render `<CompanyBrief slug="<slug>" />` under the `<h1>`.
3. Add it to the Companies group in `src/data/nav.js`.

## Bot and scraper protection (Vercel)

Three layers keep crawlers, scrapers and bots out. Real visitors never see a CAPTCHA.

1. **Vercel Firewall (dashboard, no code).** In the Vercel project: **Firewall → Bot Management**, turn on **Bot Protection** (challenge unverified bots) and set **AI Bots** to **Deny** (GPTBot, ClaudeBot, CCBot and other AI scrapers). Both are free on every plan and stop page scraping at the edge.
2. **Vercel BotID on the API.** `src/instrumentation-client.js` lists the routes the browser calls (`/api/interview`, `/api/interview/grade`, `/api/progress`, `/api/progress/live`, `/api/files`, and the sign-in and sign-up server actions). Each handler calls `rejectBots()` / `isBot()` from `src/lib/botGuard.js` first, and bots get a 403. Add any new browser-called route to **both** places. BotID only works when deployed on Vercel; in `next dev` it reports every request as human. Start `BOTID_DEV_VERDICT=BAD-BOT npm run dev` to test the blocked path locally. Scripts and `curl` calling these routes on the deployed site are treated as bots, by design.
3. **No indexing.** `/robots.txt` (`src/app/robots.js`) disallows every crawler, and every response carries `X-Robots-Tag: noindex, nofollow, noarchive` (`next.config.mjs`).

None of this stops a human who signs in and copies content; requiring sign-in for content is the next step if that matters.

## Adding a Practice Lab track

A track is a folder of plain data plus a few lines of wiring. Copy an existing one as a starting point: `src/data/practice/redis/` for tools you drive with commands, `src/data/practice/javascript/` for code that runs with a language runtime.

1. **Write the content.** Create `src/data/practice/<track>/` with `level1.js` to `levelN.js` and an `index.js` that exports the track (`id`, `label`, `tagline`, `description`, `icon`, `runtime`, `levels`). The `runtime` block tells the page which file name and run commands to show, and the one-time setup box.
2. **Follow the lesson schema.** It is documented at the top of `src/data/practice/index.js`: each lesson has `setup` (when the language needs it), `theory` blocks, one worked `example` with its `output`, `challenges` (`starter`, `solution`, `hints`, `explain`, and `expected`, `tests` or `verify` for the check) and `interview` questions.
3. **Register it.** Import the track and add it to `TRACKS` in `src/data/practice/index.js`, and add its icon to `src/components/practice/trackIcons.js`. The Practice Lab tabs, the dashboard card and the progress counters pick it up from there.
4. **Teach the verifier to run it.** `scripts/verify-practice.mjs` runs every example, starter and solution so no lesson ships broken. A new language needs a runner (see `redisJobs`, `mongoJobs` or `jsJobs`), a track-id set, an entry in `langOf`, `CHECKS` and `jobMakers`, and a paragraph in the file's header comment. A track in an existing language needs none of this.
5. **Verify it.** `npm run practice:verify -- src/data/practice/<track>/level*.js` checks one track. Plain `npm run practice:verify` checks all of them and is slow, so run it before you push. It needs the Go toolchain, a local PostgreSQL reachable by `psql`, and Docker (Redis, MongoDB, the Linux & Bash checks and the Docker track's image builds all run in throwaway containers and images it removes afterwards).
6. **Check the site.** Run `npm run lint` and `npm run build`, then open `/practice?track=<id>`.

What the verifier enforces, so authoring goes smoothly:

- An example and every solution must produce exactly the expected output (trailing spaces and blank lines at the ends are ignored; everything else is compared), or pass its tests.
- A starter must be valid code (it compiles, parses or runs). For JavaScript, TypeScript and MongoDB it must also **not** already produce the expected output.
- Output must be deterministic: sort results, use fixed dates and ids, and print compact single lines.
- Linux & Bash answers run as the user `learner`, offline, in the image built from `scripts/practice-images/linux.Dockerfile`. Docker starters must build (their container may fail); Docker `verify` scripts read `docker image inspect` JSON with jq. Kafka answers are Go programs that sit next to the track's `kit.go` (in `src/data/practice/kafka/kit.js`) and run against a throwaway broker with their own `TOPIC_PREFIX`; Kafka starters only need to compile.
- SQL, Redis and MongoDB lessons need a `setup`. Redis setup must start with `FLUSHDB` and MongoDB setup with `db.dropDatabase()`, because each lesson's data is reset before every run; SQL setup is loaded into a fresh database. MongoDB setup must not declare variables.

## Customization

Want to add your own question? Edit `src/data/questions.js`:

```js
{ t: "Go", d: "med", q: "Your question?", a: "Your answer." }
```

`t` = topic, `d` = difficulty (`easy`/`med`/`hard`), `q` = question, `a` = answer.

For quizzes, edit `src/data/quizzes.js` and add an MCQ entry: `{ q, o: [opts], c: correctIdx, e: explanation }`.

## Tech stack

- **Next.js 15**: App Router, Server Components for content pages
- **React 19**: Client Components for interactive pages (dashboard, mock, pipeline, quizzes, checklists)
- **Tailwind CSS 3.4** with CSS-variable theme tokens
- **lucide-react** for icons
- **@google/genai** for the Gemini mock interviewer (server-side only)
- **localStorage**: all progress, all `iprep_`-prefixed, accessed through `src/lib/storage.js` so private windows and blocked storage fail gracefully. Data stays in the browser it was entered in.
