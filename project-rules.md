# project-rules.md: Lab 6 (Typed Media Social, Signed Uploads, MCP Dev Agent, CI)

> Read this file before every task. Copy to `.cursorrules` (and keep `AGENTS.md` consistent with it).
> *Generate with AI. Verify with engineering.*
> Talk to the developer in Vietnamese. Write code, comments, commits, and docs in English.
> Covers Exercises 0.1, 0.2, 1.1, 1.2, 2.1, 2.2, 3.1, 3.2. Homework rules (HW1-3) are added later in section 12.
> **There are no separate Sprint tasks.** Sprint requirements are folded into the exercises (section 16).
> Inherits Labs 1-5: semantic HTML, WCAG 2.2 AA, derived state, effect cleanup, `AbortController`, Express 5 hygiene,
> idempotent/atomic writes, no secrets in git, atomic commits, `AI_FAILURE_AUDIT.md`.

## 0. SCOPE GUARD (highest priority)

- Build the **MINIMUM** that satisfies the requirements of the current exercise. Nothing more.
- Requirements come ONLY from the screenshot or task text the developer gives you, plus the decisions recorded in this file.
  Never invent features, props, pages, tools, endpoints, packages, or options.
- Data is small and clearly fictional. No router, no global state library, no UI kit, no CSS framework.
- **Never add a dependency** outside the allow-list in section 1. If one seems needed, stop and ask.
- If something is unclear or not specified here or in the task: **ask. Do not decide on your own.**
  When code in a slide screenshot conflicts with this file or is outdated or buggy, say so; do not copy it blindly.
- One task per prompt. Touch only the files named in that task's WBS entry.
- **Do not split work finer than the requirements.** See section 13.
- Do not build Bonus Homeworks (slides 36-39) or the "S3T Pulse" capstone (slides 40-44).

## 1. Stack and Repo Layout (npm workspaces monorepo, instructor tree on slide 34)

```
uits3t-lab6-agentic-webdev/
├── AGENTS.md  project-rules.md  TASK_DECOMPOSITION.md  AI_FAILURE_AUDIT.md  README.md  .env.example  .gitignore
├── package.json   (workspaces: apps/*, packages/*, tests/*)  tsconfig.base.json  eslint.config.js
├── .github/workflows/ci.yml
├── apps/
│   ├── web/   Vite + React 19 + TypeScript strict
│   │   └── src/  main.tsx  App.tsx  types/  lib/ (env, firebase, schemas, api)  context/ (AuthProvider)  hooks/  components/
│   └── api/   Express 5 + Mongoose 8, TypeScript, run with `tsx`
│       └── src/  server.ts  env.ts  changeStream.ts  middleware/  models/  routes/  lib/  types/    scripts/ (dev helpers)
├── packages/
│   └── mcp-audit-server/   MCP server v2 + QA agent
│       └── src/  index.ts  tools/  agent/ (qaAgent.ts, run-qa.ts)
└── tests/e2e/   Playwright
```

- **Allowed dependencies.**
  - root (dev): `typescript`, `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`, `vitest`, `@playwright/test`, `tsx`.
  - `apps/web`: `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `zod` (v4), `firebase` (v10+ modular), `pusher-js`, `@types/react`, `@types/react-dom`.
  - `apps/api`: `express` (v5), `cors`, `mongoose` (v8), `zod`, `firebase-admin`, `pusher`, `cloudinary`, `@types/express`, `@types/cors`, `@types/node`.
    `multer` only if the instructor confirms an avatar route (section 7).
  - `packages/mcp-audit-server`: `@modelcontextprotocol/server` (v2), `zod`, `ai` (v7), `@playwright/mcp` (Ex 2.2), one AI provider package and one MCP-client package chosen by the developer in the WBS.
  - Not allowed: Tailwind, UI kits, `form-data`, `axios`, `dotenv`, `nodemon`, `gridfs-stream`, `multer-gridfs-storage`, `@modelcontextprotocol/sdk` (v1), `react-ticker`, Material-UI, `styled-components`.
- Node 22 LTS (the slide says 20, which has reached end of life). Set `engines` to `>=22` (the developer's machine runs Node 24); CI runs Node 22.
- Web: CSS Modules + CSS custom properties. Server runs with `tsx watch --env-file=.env src/server.ts`; typecheck with `tsc --noEmit`.
- Env files are git-ignored **from the first commit**; only `.env.example` (fake values, every key documented) is committed.
- Root scripts that CI and `AGENTS.md` rely on: `typecheck`, `lint`, `test` (Vitest), `test:e2e` (Playwright).

## 2. Banned Patterns

| Banned | Use instead |
|---|---|
| `ReactDOM.render`, class components, `defaultProps`, `PropTypes` | `createRoot(container).render(...)` inside `<StrictMode>` |
| `any`, `as any`, `@ts-ignore`, unchecked `as` casts | Proper types, `unknown` + Zod `safeParse` / narrowing |
| Trusting network/agent/env data without a Zod parse | Parse at every boundary (section 3) |
| Firebase v8 namespaces; `useEffect([user, username])` that re-subscribes `onAuthStateChanged` | Modular SDK; one subscription with deps `[]` |
| `form-data` package or manual `Content-Type: multipart/form-data` header in the browser | Native `FormData` (the browser sets the boundary) |
| `gridfs-stream`, `multer-gridfs-storage`, uploading binaries through the Node server for the main flow | Signed direct upload to Cloudinary |
| Any `*.herokuapp.com` URL | `VITE_API_URL`; real host only from env |
| Mongoose callbacks, `useNewUrlParser`, `useUnifiedTopology` | `await mongoose.connect(uri)`, `await Model...` |
| Manual `try/catch` + `next(err)` boilerplate in Express 5 handlers | Throw/await; one error-handling middleware |
| `server.tool(...)`, `SSEServerTransport`, imports from `@modelcontextprotocol/sdk` | `server.registerTool(...)` from `@modelcontextprotocol/server` |
| `console.log` anywhere in the MCP package (stdout is JSON-RPC only); `console.log` in committed code elsewhere | `console.error` (stderr) in the MCP package; remove debug logs; `apps/api/scripts/` print results with `process.stdout.write` |
| `maxSteps`; a `ToolLoopAgent` without `stopWhen`; a mutating tool without approval | `stopWhen: isStepCount(15)`, `toolApproval` |
| `page.accessibility.snapshot()` (removed in Playwright 1.57) | `locator.ariaSnapshot()` / `page.ariaSnapshot()`, role-based locators |
| `window.alert/confirm/prompt`, `<center>`, `<div onClick>`, `keyCode` | `role="alert"`, CSS, `<button type="button">`, `e.key` |
| `key={index}`, missing `key`, `key` placed inside the child instead of on the mapped element | `key={post._id}` on the element returned by `.map()` |
| `fetch` without `res.ok` check; mocking `fetch` as `{ json: async () => [] }` | Check `res.ok`; mocks include `ok` and `status` |
| Hardcoded secrets or tokens; any secret in a `VITE_*` variable | `process.env` (api, mcp), `import.meta.env.VITE_*` (public values only) |
| `innerHTML`, `dangerouslySetInnerHTML`, `eval` | JSX text |
| `var`, `import * as React`, inline `style={{}}`, hex colors outside `:root` | `const`/`let`, named imports, CSS custom properties |
| `http://` URLs (except `http://localhost`) | `https://` |

## 3. TypeScript Strict and Zod (applies to every package)

- `tsconfig.base.json`: `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`. ESLint: `@typescript-eslint/no-explicit-any` is an **error**.
- Types are derived from schemas: `type Post = z.infer<typeof PostSchema>`. Contract first: schema and types are committed before the code that uses them.
- Use Zod v4 forms (`z.email()`, `z.url()`, `z.iso.datetime()`). In the MCP package import `* as z from 'zod/v4'`.
- Parse **every boundary**: `import.meta.env` and `process.env` (once at startup, fail fast listing missing keys), API responses in the client, request bodies in the server,
  Pusher payloads, MCP tool inputs.
- Request bodies: whitelist known fields only (unknown keys are dropped); `ZodError` becomes **HTTP 400** with `{ error: string }`.
- Discriminated unions for mutually exclusive states (`{ status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn', user }`).

## 4. Semantic HTML and Accessibility (WCAG 2.2 AA)

- Semantic tags first; one `<h1>` and one `<main>`; skip link; sequential headings. A `<div>` only as a pure layout wrapper.
- Every control is a real `<button type="button">` or `<a>` with an accessible name. Toggle buttons: `aria-pressed` with a **static** label.
- Every `<input>` has a visible `<label htmlFor={useId()}>`. Invalid fields: `aria-invalid`, `aria-describedby`, error text with `role="alert"`.
- Targets >= 44x44px, text contrast >= 4.5:1, visible focus, keyboard only works, never color alone, honor `prefers-reduced-motion`.
- Images: meaningful `alt`, explicit `width`/`height`, `loading="lazy"` below the fold.
- Zero console warnings. Lighthouse Accessibility >= 95 on the final build.

## 5. Auth and Modal (Ex 0.1)

- `main.tsx`: `const container = document.getElementById('root'); if (!container) throw new Error('Root container missing'); createRoot(container).render(<StrictMode><App /></StrictMode>)`.
- `src/lib/env.ts`: Zod-parse `import.meta.env` (`VITE_API_URL`, `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER`, `VITE_FIREBASE_*`); typed `ImportMetaEnv` in `vite-env.d.ts`.
- `src/lib/firebase.ts`: modular `initializeApp`, `getAuth`. Sign-up = `createUserWithEmailAndPassword` then `updateProfile({ displayName: username })` then `getIdToken(true)`.
  Sign-in = `signInWithEmailAndPassword`. Sign-out = `signOut`. Email/Password provider must be enabled in the Firebase console.
- `AuthProvider` (context) holds the **single** `onAuthStateChanged` subscription: effect with deps `[]`, returns the unsubscribe. State is the discriminated union in section 3.
  Typing in the form must never touch this effect (the legacy bug was `[user, username]`).
- Zod schemas in `src/lib/schemas.ts`: `LoginSchema { email, password }`, `RegisterSchema { username (3-30, letters/digits/underscore), email, password (8-64) }`.
- `AuthDialog`: native `<dialog>` with a heading (`aria-labelledby`), two modes (sign in / register), a close button, `Escape` closes.
  One effect synchronizes `showModal()`/`close()` with the `open` state (external DOM system); `onClose` resets the state. Focus returns to the trigger.
- Form: native `<form onSubmit>` with `preventDefault`; submit button is `type="submit"`. Errors are **derived during render** with `schema.safeParse(values)`
  (no `useEffect`, no mirrored error state), shown after blur or a submit attempt. Firebase errors are shown in a `role="alert"` message with readable text and a way to retry.
- No `<center>`, no unlabeled inputs, no hardcoded keys.

## 6. Feed Hygiene and Delta Sync (Ex 0.2)

**Contract (`src/types/post.ts`):** `PostSchema = { _id, authorUid, username, caption, mediaUrl (url), createdAt (ISO datetime) }`; `type Post = z.infer<...>`.
The server's JSON and the Pusher payload must match it exactly (section 7).

**Data flow**
- Initial list: `usePosts()` fetches `GET /api/v2/posts` with `AbortController`, checks `res.ok`, parses the array with Zod, returns
  `{ status: 'loading' | 'success' | 'error', data, error }`. `AbortError` is never shown as an error. Retry = a counter in the dependency array.
- `usePusherDelta(initialPosts)`: one effect, deps `[]`; `new Pusher(VITE_PUSHER_KEY, { cluster })`, `subscribe('posts')`, `bind('inserted', raw => ...)`.
  Parse `raw` with `PostSchema.safeParse`; on failure drop it (in `import.meta.env.DEV` only, `console.warn` the issues).
  Cleanup, in order: `channel.unbind_all()`, `pusher.unsubscribe('posts')`, `pusher.disconnect()`.
- Live posts are kept in their own state; the displayed list is **derived during render** from `initialPosts` + live posts, deduplicated by `_id` (pure function `mergePosts`), newest first.
  The state updater is atomic: `prev => prev.some(p => p._id === doc._id) ? prev : [doc, ...prev]`. No refetch of the whole collection on a Pusher event.
- `mergePosts` and the dedupe updater are pure functions with Vitest tests (duplicate `_id`, out-of-order delivery, empty initial list).

**Components**
- `PostStream` maps posts with `key={post._id}` on the mapped element. `EvidencePostCard` is an `<article>` with `<h3>` username, `<time dateTime>`, `<img alt={caption}>`, caption.
- Like and Verify are `<button type="button" aria-pressed aria-label>` with local state (not persisted). No `<div className="post__option">`, no `console.log` inside JSX.
- Stories strip and Share are not part of the exercises (homework scope). The upload form is `MediaUpload` (Ex 1.2, section 7).

## 7. Signed Media Upload and Post API (Ex 1.1, 1.2)

**Provider decision: Cloudinary signed direct upload** (chosen by the developer).

**Ex 1.1 (architecture, documentation only).** `README.md` section "Media upload architecture" (one commit): why GridFS was removed (connection pool and RAM pressure, no CDN/edge cache, no transforms, abandoned packages),
the 3-step flow (client asks for a signature with `{ mimeType, size }` -> client uploads the binary directly to Cloudinary -> client sends only the CDN URL and caption to the API),
and the threat model (arbitrary upload, oversized file, spoofed MIME, URL injection, secret leakage) with the mitigation for each. The developer must be able to say it from memory.

**Ex 1.2 (API, `apps/api`)**
- `env.ts` parses `process.env` with Zod at startup. Mongoose: `await mongoose.connect(env.MONGODB_URI)` only. Middleware order: `cors({ origin: env.CLIENT_ORIGIN })`, `express.json({ limit: '10kb' })`, routes, **one** error middleware.
- Error middleware: `ZodError` -> 400 `{ error }` (first issue, readable); known `HttpError` -> its status; anything else -> 500 `{ error: 'Internal Server Error' }`. Never leak stack traces or secrets.
- `Post` model: `authorUid` (String, required), `username` (String, required), `caption` (String, required, trim, 1-500), `mediaUrl` (String, required), `{ timestamps: true }`,
  indexes `{ createdAt: -1 }` and compound `{ authorUid: 1, createdAt: -1 }`. Reads use `.lean()`. A `toPostDTO` function makes `_id` a string and `createdAt` an ISO string for every response and every Pusher payload.
- `verifyFirebaseToken`: no `Bearer` header -> 401 `{ error: 'Missing token' }`; `verifyIdToken` fails -> 401 `{ error: 'Unauthorized' }`; success sets `req.user`. Firebase Admin uses modular `firebase-admin/app` and `firebase-admin/auth`;
  `privateKey = env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')`.

| Method and path | Auth | Body | Success | Failure |
|---|---|---|---|---|
| `GET /api/v2/posts` | none | - | 200 `[Post]` newest first, limit 20 | 500 `{ error }` |
| `POST /api/v2/posts` | Bearer | `{ caption, mediaUrl }` | 201 `Post` | 400 invalid; 401 |
| `POST /api/v2/media/sign` | Bearer | `{ mimeType, size }` | 200 `{ cloudName, apiKey, timestamp, folder, signature, allowedFormats }` | 400 invalid MIME or size; 401 |

- `POST /api/v2/media/sign`: Zod `{ mimeType: enum('image/jpeg','image/png','image/webp'), size: number, int, positive, max 5 MB }`.
  Sign with `cloudinary.utils.api_sign_request({ timestamp, folder: 'evidence-feed', allowed_formats }, env.CLOUDINARY_API_SECRET)`, where `allowed_formats` is only the format of the requested `mimeType` (`jpg`, `png` or `webp`);
  the client must send exactly the signed params. The API secret never leaves the server. Do not invent expiry fields: Cloudinary accepts a signature for one hour after `timestamp`,
  so the server signs with a timestamp 55 minutes in the past, which leaves about 5 minutes (slide: `expiresIn <= 300s`). State it in the README.
- `POST /api/v2/posts`: `authorUid` and `username` come from the **token** (`username = req.user.name ?? email local part`), never from the body.
  `mediaUrl` must start with `https://res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/` (reject any other host with 400). The database stores only the CDN URL and metadata.
- `changeStream.ts`: **one** stream, `Post.watch([{ $match: { operationType: 'insert' } }])`; on insert, `pusher.trigger('posts', 'inserted', toPostDTO(doc))` inside `try/catch`
  (a failed trigger never crashes the process); on stream `error`/`close`, close it and reopen after a delay (one timer, no overlapping reopen). `POST /posts` only writes to MongoDB.
- Boot order: parse env -> `mongoose.connect` -> start change stream -> `listen`. Long-running process (not serverless).
- Multer is **not** used unless the instructor confirms an avatar route. If it is added: `multer >= 2.3.0`, `memoryStorage`, `limits.fileSize <= 5 MB`, a **synchronous** `fileFilter`
  (never `async`; the advisory GHSA-qvfw-j98x-7q72 is a size-limit bypass with an async filter), and the **magic-byte check runs on the buffer after upload**, because `fileFilter` cannot see file content
  (JPEG `FF D8 FF`, PNG `89 50 4E 47`). Magic bytes do not apply to the signed-upload flow because the server never sees those bytes.
- `MediaUpload.tsx` (web, signed-in users only): labelled file input and caption, client check of MIME and 5 MB before signing, native `FormData` sent straight to Cloudinary, then `POST /api/v2/posts` with the CDN URL.
  Check `res.ok` and Zod-parse every response; errors in `role="alert"`, never `alert()`.
- Verification helpers: `apps/api/scripts/dev-token.ts` gets an ID token with `fetch` to the Firebase Auth REST API using `TEST_EMAIL`/`TEST_PASSWORD` from the local env;
  `apps/api/scripts/verify-upload.ts` calls sign, then uploads a small local image with native `FormData` to Cloudinary and prints the resulting `secure_url`. Both read secrets only from env.

## 8. MCP Server v2 (Ex 2.1)

- Package `packages/mcp-audit-server`, TypeScript strict, `@modelcontextprotocol/server` v2 (spec 2026-07-28) with `zod/v4`.
  **Check the installed package's own docs and types before writing imports** (the slide uses `StdioServerTransport`, the official v2 docs show `serveStdio`); never write v1 code.
- Tools use `server.registerTool(name, { description, inputSchema, outputSchema, annotations }, handler)`. Every tool declares an `outputSchema` and returns
  `{ content: [{ type: 'text', text }], structuredContent }`. Expected failures (bad path, scan error) return `{ isError: true, content: [{ type: 'text', text }] }`; the process never exits on them.
- **stdout is JSON-RPC only.** All logs use `console.error`. ESLint `no-console` allows only `error` in this package.
- Transport: **stdio**. (Streamable HTTP with `Origin` check -> 403 and `127.0.0.1` binding is documented but not built unless the instructor asks.)
- Tool for this exercise: `scan_env_secrets({ dir })`, read-only (`readOnlyHint: true`).
  - `dir` is resolved and must stay inside the project root (reject path traversal); skip `node_modules`, `.git`, `dist`.
  - Detects: private-key blocks, `AIza`-style keys, URLs with embedded credentials (`mongodb+srv://user:pass@`), Cloudinary/Pusher/Firebase secret assignments, `herokuapp.com`, and `.env*` files (except `.env.example`) not covered by `.gitignore`.
  - Output findings as `{ file, line, rule, preview }` with the secret value **masked**; never echo a full secret.
  - The core scan is a pure function (path + file contents in, findings out) with Vitest tests. The planted "leaky" sample is **created in a temp directory at test time**, never committed.

## 9. Bounded QA Agent (Ex 2.2)

- `packages/mcp-audit-server/src/agent/qaAgent.ts`: `new ToolLoopAgent({ model, instructions, tools, stopWhen: isStepCount(15), toolApproval: { propose_a11y_patch: 'user-approval' } })` from `ai` v7.
  `maxSteps` is banned. Verify names against the installed `ai` types (v6 used `stepCountIs` and `needsApproval`). The model and provider package are decided in the WBS; the API key comes from env.
- Tools come from MCP clients over stdio: this package's own server (`scan_env_secrets`, `read_component`, `propose_a11y_patch`) and `@playwright/mcp` (accessibility tree via `browser_snapshot`). Chrome DevTools MCP is **not** wired unless the instructor asks.
- Provider: Google Gemini (`@ai-sdk/google`); MCP client: `@ai-sdk/mcp`. Only `browser_navigate` (localhost) and `browser_snapshot` are taken from Playwright.
- The 15-step limit covers the whole run: `stopWhen` restarts on every `generate()` call, so the runner also counts the steps of earlier approval rounds.
- `read_component({ filePath })` is read-only and limited to `.ts`, `.tsx` and `.css` files under `apps/web/src`.
- `propose_a11y_patch({ filePath, diff })` is the only mutating tool (`readOnlyHint: false`). It validates `filePath` stays under `apps/web/src`, and after approval writes the diff as a `.patch` file in `patches/`.
  It never edits source files itself.
- `run-qa.ts` runs the agent against the local dev server URL and handles approval requests: print the tool name and the diff, ask `y/N` with `node:readline/promises`, **default deny**, auto-deny when there is no TTY.
- Verification: the agent reports an unlabelled button or a planted secret, asks approval before writing, stops at or before 15 steps, and the approval prompt can be declined without side effects.

## 10. AGENTS.md and CI Gates (Ex 3.1) and Career Skills (Ex 3.2)

- Root `AGENTS.md` (plain Markdown): approved stack; setup and run commands; mandatory verification (`npm run typecheck`, `npm run lint`, `npm run test`, `npx playwright test`);
  code style; boundary rules (what agents must not touch: `.env*`, lockfiles unless asked, secrets); forbidden patterns (the banned list: GridFS, `ReactDOM.render`, Firebase v8, committed secrets, Heroku URLs, MCP v1, `maxSteps`);
  PR rules (atomic commits, tests with every fix). Keep it consistent with this file. No secrets inside it.
  `packages/mcp-audit-server/AGENTS.md` holds only the rules that differ in that package (the file closest to the code wins).
- `.github/workflows/ci.yml`, on `push` and `pull_request`: `actions/checkout`, `actions/setup-node` (Node 22, npm cache), `npm ci`, typecheck, lint, Vitest, `npx playwright install --with-deps`, Playwright E2E.
  **CI uses no real secrets.** Dummy `VITE_*` placeholders are set in `playwright.config.ts` so the web app builds the same way locally and in CI; E2E mocks API calls with `page.route`.
- `tests/e2e`: (1) the feed renders mocked posts with named buttons and correct `aria-pressed` toggling; (2) the auth dialog shows Zod errors, traps nothing, and closes with `Escape`. Use role-based locators and `ariaSnapshot`; no network to real services.
- Vitest covers pure logic only (`mergePosts`, schemas, sign-request validation, secret scanner, approval helper). A bug fix commit includes its regression test. Fetch mocks include `ok` and `status` and cover 401, 500, abort, and timeout cases.
- Ex 3.2 has **no code deliverable**: it is career/verification knowledge for the live defense (strict typing and runtime schemas, React 19, PostgreSQL awareness, CI/CD and observability, AI verification discipline, MCP and WCAG).

## 11. Security, Environment, Penalties

- **-20 points** for any of: committed secret or API key, a `*.herokuapp.com` URL, `gridfs-stream` or `multer-gridfs-storage`, an unguarded mutating agent tool. Treat each as a release blocker.
- `apps/api/.env`: `PORT`, `CLIENT_ORIGIN`, `MONGODB_URI`, `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`,
  `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`; optional dev only: `TEST_EMAIL`, `TEST_PASSWORD`.
  `apps/web/.env`: `VITE_API_URL`, `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`.
  `packages/mcp-audit-server/.env`: the chosen AI provider's API key variable. `VITE_*` values are public in the bundle: no secrets there.
- The Cloudinary API secret exists only in the API's environment. The web bundle must contain no storage secret (check with a grep on `dist`).
- Pusher channel `posts` is public; the token guard protects writes. Render all data as text; test once with `<img src=x onerror=alert(1)>` as a caption. Never log tokens, keys, or connection strings.
- Before each commit: `git status` shows no `.env`; run the greps in section 15.

## 12. Recorded Decisions (assumptions; the developer will confirm with the instructor)

1. **Sprints folded into exercises:** Sprint 1 -> Ex 0.2 (feed shell), Sprint 2 -> Ex 1.2 (signing + persistence, verified by scripts, and the `MediaUpload` form), Sprint 3 -> Ex 2.1 + 2.2 + 3.1.
2. **Provider:** Cloudinary (not R2). The slide code for R2 (`@aws-sdk/*`) is not used.
3. **Tool set:** Ex 2.1 = `scan_env_secrets`; Ex 2.2 = `propose_a11y_patch` (mutating, gated). HW2 adds `audit_wcag_route` (Playwright `ariaSnapshot`). Sprint 3 names (`check_env_leaks`, `audit_wcag_buttons`) are not built separately.
4. **Step limit:** 15 (the 20 on the Ex 2.2 slide conflicts with the rubric and other slides).
5. **Index:** `createdAt` descending (slides 19/25 text says ascending; the code and rubric say descending).
6. **Hook name:** `usePusherDelta` (requirement text) rather than `useSocialFeed` (slide 23 code).
7. **Broadcast:** one MongoDB change stream on `Post` inserts (same pattern as Lab 5), because the slides do not say how new posts reach Pusher.
8. **Ex 0.1/0.2 legacy code** (legacy pages 5, 18, 23, 27, 29) is not provided; the modern target is built directly and the legacy bugs are kept as a checklist in `AI_FAILURE_AUDIT.md` watchlist.
9. **Shared types:** no shared package (not in the instructor tree); `PostSchema` lives in the web app and the API builds the matching DTO.
10. **Multer/avatar route, Streamable HTTP, Chrome DevTools MCP:** not built until the instructor confirms.
11. **Homework rules** (HW1 media platform, HW2 3-tool MCP + agent, HW3 tracker + CI + Sentry + deploy) will be appended after the exercises are done.

## 13. WBS and Commit Granularity (do NOT over-split)

- **One WBS task per requirement**, not per file, per step, or per style tweak. Never create a task just to scaffold one file or add a few CSS lines.
- Each entry: ID and goal, contract, files touched, acceptance criteria, verification, commit message. Keep it short.
- **One commit per task.** A feature commit may include its own markup and small CSS; never mix unrelated requirements.
- Targets (do not pad; `chore` scaffold, `test`, `docs(spec)`, `docs(audit)` commits are counted separately):

| Item | Feature commits | Item | Feature commits |
|---|---|---|---|
| Ex 0.1 | 2 (env, firebase, schemas, `AuthProvider`, `createRoot`; `AuthDialog` form) | Ex 2.1 | 1 |
| Ex 0.2 | 2 (types, `usePosts`, `usePusherDelta`, `mergePosts`; `PostStream` and card) | Ex 2.2 | 1 (tool, agent, runner together) |
| Ex 1.1 (README architecture section) | 1 `docs` | Ex 3.1 | 2 (`AGENTS.md`; CI workflow + E2E) |
| Ex 1.2 | 3 (Post model, routes, change stream; signing route + guards; `MediaUpload` form) | Ex 3.2 | 0 |

- One `docs(spec)` per WBS section (before its code). Pure logic gets a `test(...)` commit before its implementation. `docs(audit)` for audit updates.
- If a plan has more tasks or commits than the numbers above, stop and merge before asking for code.

## 14. Workflow

**4-stage loop:** Contract -> Fail test -> Implement -> Refactor. Vitest for pure logic only. UI, Firebase, Pusher, Cloudinary, MCP, and the agent are verified manually (DevTools, scripts, Playwright).

**Build order (follows service dependencies; the developer decides):**
1. Scaffold the monorepo, TS configs, lint, Vitest, `.gitignore`, `.env.example`.
2. Ex 0.1 (Firebase: enable Email/Password).
3. Ex 1.1 doc, then Ex 1.2 (Atlas database `lab6`, Cloudinary, Pusher server keys, Firebase Admin key).
4. Ex 0.2 (needs the API and Pusher).
5. Ex 2.1, Ex 2.2 (needs an AI provider API key), Ex 3.1 (needs a GitHub repo for Actions).

**WBS protocol** (developer sends this file + a screenshot of ONE exercise): output a section for `TASK_DECOMPOSITION.md`, no implementation code.
Take requirements only from the screenshot and sections 5-12. Follow section 13 for task count. End with **Open questions** for anything ambiguous; never guess.
Do not repeat tasks already in the file; do not touch earlier sections.

**Code protocol:** one task per prompt. Restate the contract and assumptions first. Edit only the task's files. List what changed and what you were unsure about.
The developer reviews `git diff` before every commit. When an SDK API is uncertain, read the installed package's docs/types instead of guessing.

Prompt template:
```
Read project-rules.md.
Task: <ID>  (WBS entry pasted below)
Do only this task. Restate the contract and assumptions first.
```

## 15. Git, Audit, Checkpoints, Definition of Done

**Git:** Conventional Commits (`docs(spec)`, `test(...)`, `feat(...)`, `fix(...)`, `style(...)`, `chore`, `ci`, `docs(audit)`); scopes `auth`, `feed`, `api`, `media`, `stream`, `mcp`, `agent`, `ci`.
Never commit `.env`, `node_modules`, `dist`, or `patches/` output.

**AI_FAILURE_AUDIT.md:** one entry per real AI defect, with the 4-part post-mortem: **(1) Prompt issued, (2) Faulty AI output (exact snippet), (3) Architectural root cause, (4) Verified manual fix (commit hash + test)**, plus the date.
At least 3 verified entries (never invent one). Watchlist: `gridfs-stream`; `ReactDOM.render`; `form-data` in the browser; Firebase v8; `useEffect([user, username])`; MCP v1 `server.tool()` / `SSEServerTransport`;
`maxSteps` or no `toolApproval`; `page.accessibility.snapshot()`; `console.log` in a stdio server; `ZodError` surfacing as 500; `fetch` without `res.ok`; `alert()`;
async Multer `fileFilter` or magic bytes inside `fileFilter`; fetch mocks without `ok`; missing `key`; secrets in `VITE_*`; stale closure in an effect.

**Checkpoints:**
```bash
git grep -nE "ReactDOM\.render|gridfs|herokuapp|form-data|firebase\.auth\(|firebase\.initializeApp|server\.tool\(|SSEServerTransport|maxSteps|accessibility\.snapshot|<center|alert\(|: any|as any|@ts-ignore" -- apps packages tests ':!packages/mcp-audit-server/src/tools/scanEnvSecrets*'   # the scanner and its test must contain the patterns they detect
git grep -n "console.log" -- apps packages                      # expect: no output
git grep -n "http://" -- apps packages tests | grep -v localhost # expect: no output
git grep -nE "(AIza[0-9A-Za-z_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY|mongodb\+srv://[^<$]*:[^<$@]+@)" -- . ':!*.md' ':!.cursorrules' ':!.env.example'   # expect: no output
git ls-files | grep -E "(^|/)\.env($|\.)" | grep -v "\.env\.example"  # expect: no output
grep -rE "CLOUDINARY_API_SECRET|api_secret" apps/web/dist          # expect: no output after a web build
npm run typecheck && npm run lint && npm run test && npm run test:e2e
```
DevTools/manual: Network shows the browser PUT/POST goes directly to Cloudinary (no binary through the API); `curl` without token gives 401, oversized or wrong MIME gives 400;
Network WS shows exactly one connection and the feed does not duplicate posts when the same `_id` arrives twice; the agent's approval prompt denies by default; Lighthouse Accessibility >= 95; 375px; zero console warnings.

**Live defense (3 x 60 s):** (1) closed book: explain the upload boundary, why GridFS was removed, why short-lived signatures stop arbitrary writes;
(2) AI-assisted debugging of an injected fault (race in delta updates, or an invalid Zod schema in an MCP tool): prompt the AI, critique its answer, verify the patch yourself;
(3) defend commits and PR diffs from first principles (types, teardown, security guards).
Drills: A) Multer >= 2.3.0, synchronous filter, size limit, magic bytes after buffering; B) dedupe updater in `setPosts`; C) `outputSchema` + `structuredContent` with clean stdout;
D) spot in 90 s: missing `res.ok`, stale closure in an effect, missing runtime validation on `req.body`.

**Done (per task):**
- [ ] Meets the acceptance criteria and adds nothing extra
- [ ] No rule in this file violated (checked in `git diff`); no secrets; no new dependency without approval
- [ ] `typecheck`, `lint`, and tests pass
- [ ] Verified at 375px and with keyboard where relevant
- [ ] Committed with the planned message
- [ ] Developer can explain every line without AI

## 16. Exercise Coverage Map (where each exercise's rules live)

| Exercise | Slide requirement (Sprint requirements folded in) | Rules |
|---|---|---|
| **0.1** `createRoot`, TS strict, auth hygiene | `createRoot` not `ReactDOM.render`; single `onAuthStateChanged` (no `[user, username]`); no `<center>`, labeled inputs; Firebase v10 modular; Zod credential/registration schemas; native `<dialog>` + `useId` labels; `onSubmit`; `VITE_*` only | Section 5; sections 2, 3, 4, 11 |
| **0.2** Native FormData, stable keys, delta feed | no Node `form-data`; no `postDat` typo (strict TS catches it); `key={post._id}`; no `console.log` in JSX; `<button>` not `<div>`; Pusher delta merged by `_id`; `unbind_all` + `disconnect`; Sprint 1: typed `PostProps`, `aria-pressed` buttons, `usePusherDelta`, zero warnings | Section 6; sections 2, 3, 4 |
| **1.1** Presigned storage architecture | why GridFS fails; 3-step direct upload; metadata-only persistence | Section 7 (Ex 1.1 doc) |
| **1.2** Express 5 signing API and security | no callbacks/legacy flags; async errors; `Post` schema with `authorUid`, `mediaUrl`, `caption`, timestamps, compound index; short-lived signing bound to type; Multer >= 2.3.0 + limits + magic bytes (conditional); Sprint 2: sign + token guard + persist + 400/401 checks | Sections 7, 3, 11 |
| **2.1** MCP server v2 | `@modelcontextprotocol/server` + `zod/v4`; `registerTool` with schemas; stdout clean, logs to stderr; `isError` frames; Origin/127.0.0.1 for HTTP (documented); Sprint 3: `structuredContent`, planted-secret detection | Section 8 |
| **2.2** Bounded `ToolLoopAgent` + QA MCP | `stopWhen` bound; `toolApproval` on mutating tool; Playwright MCP `browser_snapshot`; self-healing patch proposal for human review | Section 9 |
| **3.1** `AGENTS.md` and CI gates | root `AGENTS.md`; GitHub Actions: `tsc --noEmit`, ESLint, Vitest, Playwright | Section 10 |
| **3.2** 2026 hiring skills | knowledge for the defense, no code | Section 10 (note); section 15 (defense) |
