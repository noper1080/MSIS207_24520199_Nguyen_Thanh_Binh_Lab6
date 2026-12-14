# Task Decomposition (WBS)

Rules: `project-rules.md`. One task per requirement, one commit per task (section 13).

---

## S0. Scaffold

### S0-1 Monorepo scaffold
- **Goal:** an npm workspaces repo with a runnable, strict TypeScript Vite + React 19 app; env files ignored from the first commit.
- **Contract:**
  - Root `package.json`: workspaces `apps/*`, `packages/*`, `tests/*`; `engines.node` `>=22`; scripts `typecheck`, `lint`, `test`.
  - `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`.
  - `eslint.config.js`: `typescript-eslint`, `react-hooks`, `no-explicit-any` as error, `no-console` (allows `warn` and `error`).
  - Only `apps/web` is created now. `apps/api`, `packages/mcp-audit-server` and `tests/e2e` (with the `test:e2e` script) are created by the exercise that needs them.
  - `typescript` is pinned to 6.0.x: `typescript-eslint` 8 requires `typescript <6.1.0`, so TypeScript 7 cannot be used yet.
- **Files:** `.gitignore`, `.env.example`, `.cursorrules` (copy of `project-rules.md`), `project-rules.md`, `README.md`, `AI_FAILURE_AUDIT.md`,
  `package.json`, `package-lock.json`, `tsconfig.base.json`, `eslint.config.js`,
  `apps/web/` (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx` placeholder, `src/index.css`).
- **Acceptance:**
  - Dev server and production build work; `typecheck` and `lint` pass.
  - `main.tsx` mounts with `createRoot` inside `<StrictMode>` and throws `Root container missing` when `#root` is absent.
  - `.env.example` documents every key in section 11 with fake values. Dependencies come from the section 1 allow-list only.
- **Verify:** `npm run typecheck && npm run lint && npm run build -w apps/web`; `git status` shows no `.env`, `node_modules` or `dist`.
- **Commit:** `chore: scaffold npm workspaces, strict typescript web app and env example`

---

## Ex 0.1 React 19 createRoot, TS Strict and Auth Hygiene

Source: slide "Exercise 0.1" + slide "Sprint 1 Code Contract" (left panel, `main.tsx` only). Rules: sections 2, 3, 4, 5, 11.
`PostSchema` and the Pusher hook on the Sprint 1 slide belong to Ex 0.2.

### EX01-1 Typed env, modular Firebase, auth schemas and AuthProvider
- **Goal:** one auth subscription for the whole app, with validated env and credential schemas.
- **Contract:**
  - `lib/env.ts`: Zod-parses `import.meta.env` once; on failure throws one error listing the invalid key names (never their values). `vite-env.d.ts` types `ImportMetaEnv`.
  - `lib/schemas.ts`: `LoginSchema { email, password }` (password only required, so existing accounts are never blocked by a length rule);
    `RegisterSchema { username, email, password }` (username 3-30, letters/digits/underscore; password 8-64). Types come from `z.infer`.
  - `lib/firebase.ts`: modular `initializeApp` and `getAuth`, config from `env`.
  - `context/AuthProvider.tsx`:
    - `AuthUser = { uid, username, email }`, a plain snapshot; `username` is `displayName`, else the email local part.
    - `AuthState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn', user: AuthUser }`.
    - One effect with deps `[]` that returns the `onAuthStateChanged` unsubscribe.
    - `useAuth()` exposes `state`, `signIn`, `register`, `signOut`, and throws outside the provider.
    - `register` = create user -> `updateProfile` -> `getIdToken(true)` -> refresh the snapshot. The refresh is explicit because `onAuthStateChanged` fires before `updateProfile` and does not fire again after it.
- **Files:** `apps/web/src/` `lib/env.ts`, `lib/schemas.ts`, `lib/schemas.test.ts`, `lib/firebase.ts`, `context/AuthProvider.tsx`, `vite-env.d.ts`, `main.tsx`.
- **Acceptance:**
  - Vitest: valid payloads pass; bad email, empty login password, username of 2 or 31 characters or with a space or hyphen, and password of 7 or 65 characters fail.
  - A missing `VITE_*` key stops the app with an error naming that key.
  - No `any`, no Firebase v8 namespace, no hardcoded key.
- **Verify:** `npm run typecheck && npm run lint && npm run test`; remove one key from `.env` and read the console error.
- **Commits:**
  1. `test(auth): add login and register schema cases` (failing first)
  2. `feat(auth): typed env, modular firebase and single-subscription auth provider`

### EX01-2 AuthDialog with native dialog and form
- **Goal:** an accessible sign in / register modal driven by a native form submit.
- **Contract:**
  - `components/AuthDialog.tsx`, props `{ open, onClose }`: native `<dialog aria-labelledby>`, heading, close button, switch between sign in and register.
    One effect synchronizes `showModal()` / `close()` with `open`. Closing resets the form; focus returns to the trigger.
  - `<form onSubmit noValidate>` with `preventDefault` and a `type="submit"` button. `noValidate` lets the Zod messages show instead of browser bubbles.
  - Each input has a `<label htmlFor>` from `useId()`, the right `type` and `autoComplete`, and `aria-invalid` + `aria-describedby` when invalid.
  - Field errors are derived during render with `safeParse`, shown after blur or a submit attempt.
  - Firebase errors become readable text in `role="alert"`; the form stays filled so the user can retry. Submit is disabled while a request is pending. Success closes the dialog.
  - `App.tsx`: skip link, header with the `<h1>`, then "Sign in" when signed out, or the username and "Sign out" when signed in; `<main>`.
- **Files:** `apps/web/src/` `components/AuthDialog.tsx`, `components/AuthDialog.module.css`, `App.tsx`, `App.module.css`, `index.css`.
- **Acceptance:**
  - Register, sign out, sign in and page reload all work; the chosen username shows right after registering, without a reload.
  - Typing in the form does not re-subscribe `onAuthStateChanged` and sends no network request.
  - Keyboard only: open, fill, submit, `Escape` closes, focus returns to the trigger. Usable at 375px; targets >= 44x44px; zero console warnings.
- **Verify:** DevTools Network while typing (no requests); keyboard pass; 375px; checkpoint greps (section 15).
- **Commit:** `feat(auth): accessible auth dialog with native form submit and zod errors`

### Commit order
S0-1 `chore` -> `docs(spec): add Ex 0.1 WBS` -> EX01-1 (`test`, `feat`) -> EX01-2 (`feat`).

### Decisions (Ex 0.1, confirmed by the developer)
1. The app is named "Evidence Feed" (`<h1>` and page title).
2. The Lab 5 Firebase project, Pusher app and Atlas cluster are reused, with a new `lab6` database.

---

## Ex 1.1 Replacing Legacy GridFS with Presigned Storage

Source: slide "Exercise 1.1". Rules: section 7 (Ex 1.1). Documentation only.

### EX11-1 Media upload architecture
- **Goal:** a README section the developer can defend from memory.
- **Contract:** section "Media upload architecture" in `README.md`:
  1. Why GridFS was removed: abandoned packages; 255 KB chunks load the connection pool and RAM; no CDN edge cache or on-the-fly transforms, and every byte uses server bandwidth.
  2. The 3-step flow: signature request with `{ mimeType, size }` -> binary sent directly to Cloudinary -> only the CDN URL and caption sent to the API.
  3. Threat model table, one mitigation per threat: arbitrary upload, oversized file, spoofed MIME, URL injection, secret leakage. It states what Cloudinary does **not** enforce (see facts below).
- **Files:** `README.md`.
- **Acceptance:** covers every bullet of the slide; each claim matches what Ex 1.2 implements; no GridFS package in the repo.
- **Verify:** read-through against the slide; the developer explains the flow without notes.
- **Commit:** `docs(media): describe signed direct upload architecture and threat model`

---

## Ex 1.2 Express 5 Signing API and Upload Security

Source: slide "Exercise 1.2" + slides "Sprint 2 Code Contract" parts A and B. Rules: sections 2, 3, 7, 11.

**Checked facts (2026-12-11)**
- Cloudinary signatures are valid for one hour from `timestamp`; there is no parameter for a shorter expiry (Cloudinary docs, "authentication signatures").
- No signed Cloudinary parameter limits the file size (none documented). The `size` check happens before signing, so a client that lies about `size` is not stopped by the signature.
- GHSA-qvfw-j98x-7q72 is a file size limit bypass through an async `fileFilter` (fixed in Multer 2.3.0), not a multipart boundary DoS as the slide says.

**Slide code not copied:** `@aws-sdk/*` (provider is Cloudinary), `alert()`, `fetch` without `res.ok`, `React.FC`, unparsed `process.env` and responses.

### EX12-1 Posts API with token guard and change stream
- **Goal:** authenticated post creation, a public list, and one realtime broadcast per insert.
- **Contract:**
  - New workspace `apps/api` (TypeScript strict, `tsx`). `env.ts` parses `process.env` at startup and lists invalid key names only.
  - `Post` model, indexes and `toPostDTO` as in section 7. Reads use `.lean()`.
  - `GET /api/v2/posts` -> 200, newest first, limit 20. `POST /api/v2/posts` (Bearer) `{ caption, mediaUrl }` -> 201.
  - `authorUid` and `username` come from the token only; unknown body keys are dropped. `mediaUrl` must start with `https://res.cloudinary.com/<cloud name>/`.
  - `verifyFirebaseToken`: no Bearer header -> 401 `Missing token`; invalid token -> 401 `Unauthorized`.
  - One error middleware: `ZodError` -> 400; `HttpError` -> its status; body parser errors (malformed JSON, body over 10 KB) keep their own 4xx status; anything else -> 500 `Internal Server Error`.
  - `changeStream.ts`: one stream on `Post` inserts -> Pusher `posts` / `inserted` with the DTO; a failed trigger never crashes the process; reopen after a delay with a single timer.
  - Boot order: env -> mongoose -> change stream -> listen.
  - `scripts/dev-token.ts` prints an ID token for the test account.
- **Files:** `apps/api/` `package.json`, `tsconfig.json`, `scripts/dev-token.ts`, and in `src/`: `server.ts`, `env.ts`, `changeStream.ts`, `middleware/verifyFirebaseToken.ts`, `middleware/errorHandler.ts`,
  `models/Post.ts`, `routes/posts.ts`, `lib/` (`firebaseAdmin.ts`, `pusher.ts`, `httpError.ts`, `postSchemas.ts`, `postSchemas.test.ts`), `types/` (`express.d.ts`); root `package.json` (`dev:api` script), `README.md` (API setup).
- **Acceptance:**
  - Vitest: caption empty, blank or over 500 characters fails; foreign host, `http://` and look-alike host (`res.cloudinary.com.evil.com`) fail; `authorUid` in the body is dropped.
  - `curl`: GET 200; POST without token 401, bad token 401, invalid body 400, malformed JSON 400, valid 201.
  - One `inserted` event reaches the Pusher Debug Console per created post.
- **Verify:** `npm run typecheck && npm run lint && npm run test`; the `curl` list above; Pusher Debug Console.
- **Commits:**
  1. `test(api): add create post validation cases` (failing first)
  2. `feat(api): posts api with token guard, mongoose model and change stream`

### EX12-2 Signed upload endpoint
- **Goal:** a signature the server issues only to signed-in users, for an allowed image type and size.
- **Contract:**
  - `POST /api/v2/media/sign` (Bearer) `{ mimeType, size }` -> 200 `{ cloudName, apiKey, timestamp, folder, signature, allowedFormats }`.
  - `mimeType` is one of `image/jpeg`, `image/png`, `image/webp`; `size` is a positive integer up to 5 MB.
  - The API secret is used only to sign and is never in a response or log.
  - Multer is not installed: no route receives file bytes. The README records the rules that would apply (`>= 2.3.0`, 5 MB limit, synchronous filter, magic bytes after buffering).
  - `scripts/verify-upload.ts`: sign -> native `FormData` upload to Cloudinary -> prints `secure_url`.
- **Files:** `apps/api/` `src/routes/media.ts`, `src/lib/signSchemas.ts`, `src/lib/signSchemas.test.ts`, `src/server.ts`, `scripts/verify-upload.ts`; `README.md`.
- **Acceptance:**
  - Vitest: each allowed type passes; `image/svg+xml`, `image/gif`, size 0, negative, fractional and 5 MB + 1 byte fail.
  - `curl`: no token 401; wrong MIME or oversized 400; valid 200 with no secret in the body.
  - `verify-upload.ts` prints a working CDN URL; a tampered parameter and a non-image file are both rejected by Cloudinary.
- **Verify:** tests, the `curl` list, `verify-upload.ts`, and the CDN URL in a browser.
- **Commits:**
  1. `test(media): add sign request validation cases` (failing first)
  2. `feat(media): cloudinary signing endpoint with mime and size guards`

### EX12-3 MediaUpload form
- **Goal:** a signed-in user posts an image and caption from the browser; the binary never passes through the API.
- **Contract:**
  - `components/MediaUpload.tsx`, rendered in `App` only when signed in: `<form onSubmit>` with a labelled file input (`accept` = the three types) and a labelled caption (1-500).
  - Before signing, the client checks MIME type and the 5 MB limit (first tier); the API checks them again (second tier).
  - `lib/api.ts`: sign request -> native `FormData` POST to Cloudinary (no manual `Content-Type`) -> `POST /api/v2/posts` with `{ caption, mediaUrl }`. Each step checks `res.ok` and Zod-parses the response it reads.
  - Errors appear in `role="alert"` and keep the input for a retry; success is announced with `role="status"` and resets the form. Submit does nothing while a request is pending.
- **Files:** `apps/web/src/` `components/MediaUpload.tsx`, `components/MediaUpload.module.css`, `lib/api.ts`, `lib/schemas.ts`, `lib/schemas.test.ts`, `App.tsx`,
  `components/Field.tsx` and `components/Field.module.css` (moved out of `AuthDialog` so both forms share it).
- **Acceptance:**
  - Vitest: file check accepts the three types up to 5 MB and rejects other types and 5 MB + 1 byte; caption limits.
  - Network: sign (JSON) -> Cloudinary (multipart, boundary set by the browser) -> posts (JSON). No binary reaches the API.
  - No storage secret in `apps/web/dist`. Keyboard only and 375px work; zero console warnings.
- **Verify:** tests; DevTools Network for one upload; grep on `dist` (section 15).
- **Commits:**
  1. `test(media): add client upload validation cases` (failing first)
  2. `feat(media): direct upload form with client guards and native formdata`

### Commit order
`docs(spec): add Ex 1.1 and Ex 1.2 WBS` -> EX11-1 -> EX12-1 (`test`, `feat`) -> EX12-2 (`test`, `feat`) -> EX12-3 (`test`, `feat`).

### Decisions (Ex 1.1, Ex 1.2, confirmed by the developer)
1. Signature lifetime: sign with a timestamp 55 minutes in the past, so about 5 of Cloudinary's 60 minutes remain. `verify-upload.ts` proves that an expired signature is rejected.
2. `allowed_formats` is signed with only the format of the requested `mimeType`.
3. The upload form is added as EX12-3 (Sprint 2 part A and the native `FormData` requirement of Ex 0.2).

---

## Ex 0.2 Native FormData, Stable Keys and Delta Feed Sync

Source: slide "Exercise 0.2" + slide "Sprint 1 Code Contract" (`types/post.ts`, `useSocialFeed.ts`). Rules: sections 2, 3, 4, 6.
Done after Ex 1.2 because it needs `GET /api/v2/posts` and the `inserted` event. The native `FormData` requirement is already met by EX12-3.

**Slide code not copied**
- `useState<Post[]>(initialPosts)` reads its argument only on the first render, when the list is still empty, so the fetched posts would never show. Live posts get their own state and the list is derived (section 6).
- `z.string().url()` / `.datetime()` are deprecated in Zod 4: use `z.url()` / `z.iso.datetime()`.

### EX02-1 Typed feed data with realtime merge
- **Goal:** one initial fetch, then new posts arrive through Pusher without refetching the collection.
- **Contract:**
  - `types/post.ts`: `PostSchema { _id, authorUid, username, caption, mediaUrl, createdAt }`; `Post` from `z.infer`. Same shape as `toPostDTO` in the API.
  - `lib/mergePosts.ts` (pure): `addPost(prev, post)` returns the same array when `_id` is already there, else the post first; `mergePosts(initial, live)` deduplicates by `_id` and sorts newest first.
  - `hooks/usePosts.ts`: `GET /api/v2/posts` with `AbortController`, `res.ok` check and Zod parse. Returns `{ status: 'loading' | 'success' | 'error', data, error }` and `retry`. An abort is never shown as an error.
  - `hooks/usePusherDelta.ts`: `usePusherDelta(initialPosts)` returns the merged list. One effect, deps `[]`; payload checked with `PostSchema.safeParse`, invalid ones dropped (warning in dev only).
    Cleanup in order: `channel.unbind_all()`, `pusher.unsubscribe('posts')`, `pusher.disconnect()`.
- **Files:** `apps/web/` `package.json` (`pusher-js`), and in `src/`: `types/post.ts`, `lib/mergePosts.ts`, `lib/mergePosts.test.ts`, `lib/api.ts`, `hooks/usePosts.ts`, `hooks/usePusherDelta.ts`.
- **Acceptance:**
  - Vitest: duplicate `_id` (live twice, and live + initial), out-of-order delivery, empty initial list, inputs not mutated; a DTO-shaped post passes `PostSchema`, a bad URL or date fails.
  - No `any`; every boundary is parsed.
- **Verify:** `npm run typecheck && npm run lint && npm run test`.
- **Commits:**
  1. `test(feed): add merge and post schema cases` (failing first)
  2. `feat(feed): typed post fetch with pusher delta merge`

### EX02-2 PostStream and EvidencePostCard
- **Goal:** an accessible feed that updates live.
- **Contract:**
  - `components/PostStream.tsx`: section with an `<h2>`; loading text, error with a retry button, empty text, or the list. `key={post._id}` on the element returned by `.map()`.
  - `components/EvidencePostCard.tsx`: `<article>` with `<h3>` username, `<time dateTime>`, `<img alt={caption}>` with `width`/`height` (lazy except the first card), caption.
  - Like and Verify: `<button type="button" aria-pressed>` with a static label that names the post's author; local state, not persisted.
  - `App.tsx`: `PostStream` replaces the placeholder text and is visible when signed out.
- **Files:** `apps/web/src/` `components/PostStream.tsx`, `components/PostStream.module.css`, `components/EvidencePostCard.tsx`, `components/EvidencePostCard.module.css`, `App.tsx`.
- **Acceptance:**
  - A post shared in one tab appears at the top of a second tab without a reload, once, and Network shows no new `GET /posts`.
  - Exactly one open Pusher connection; none left after unmount. A Like stays on its post when a new one arrives above it (stable keys).
  - API down: readable error, and retry works. A caption of `<img src=x onerror=alert(1)>` is shown as text.
  - Keyboard only; 375px; targets >= 44x44px; no React warnings; zero console warnings in the production build.
    (In dev, `StrictMode` mounts effects twice on purpose, so the browser may report one socket closed early.)
- **Verify:** two tabs; DevTools Network (Fetch/XHR and Socket); checkpoint greps (section 15).
- **Commit:** `feat(feed): live post stream with accessible evidence cards`

### Commit order
`docs(spec): add Ex 0.2 WBS` -> EX02-1 (`test`, `feat`) -> EX02-2 (`feat`).

### Known limit (Ex 0.2)
Pusher does not replay events: posts created while a client is offline appear after a reload. A full refetch on every event is exactly what this exercise removes.

### Open questions (Ex 0.2)
None. Like and Verify stay local (section 6).

---

## Ex 2.1 Custom MCP Server (v2 SDK)

Source: slide "Exercise 2.1" + slide "Sprint 3 Code Contract" part A. Rules: section 8; sections 2, 3, 11.

**Checked facts (2026-12-11, `@modelcontextprotocol/server` 2.5.0, spec 2026-07-28)**
- `new StdioServerTransport()` + `server.connect()` (slide code) answers the 2026-07-28 opening request `server/discover` with `-32601 Method not found`: it only speaks the 2025 protocol.
- `serveStdio(factory)` answers `server/discover` with `supportedVersions: ["2026-07-28"]` and still accepts the older `initialize`. It is used here.

**Slide code not copied:** the hand-wired transport (above), `catch (err: any)`, a missing `outputSchema` and `structuredContent`, and a handler that always answers "Clean" without scanning.
The slide's tool name `check_env_leaks` is our `scan_env_secrets` (section 12, decision 3).

### EX21-1 MCP audit server with scan_env_secrets
- **Goal:** a read-only MCP tool that finds leaked secrets in the repo and never exposes their values to the model.
- **Contract:**
  - New workspace `packages/mcp-audit-server` (TypeScript strict, `zod/v4`), started with `tsx src/index.ts` over stdio through `serveStdio`.
  - `scan_env_secrets({ dir })` via `server.registerTool` with `description`, `inputSchema`, `outputSchema` and `annotations: { readOnlyHint: true }`.
    - Success: `{ content: [{ type: 'text', text }], structuredContent: { findings, filesScanned } }`; each finding is `{ file, line, rule, preview }`.
    - Expected failure (missing directory, path outside the project): `{ isError: true, content: [...] }`; the process keeps running.
  - `dir` is relative to the project root. The root comes from the package location, not from the working directory, which differs per host. Links are resolved before the "inside the root" check.
  - Rules: private key block, `AIza` key, URL with embedded credentials, hardcoded Cloudinary / Pusher / Firebase secret, Heroku URL, and a `.env*` file (except `.env.example`) that git does not ignore.
    Placeholders such as `<password>` or `your-pusher-secret` are not findings.
  - The contents of `.env*` files are never read: holding secrets is their purpose, so only a missing ignore rule is reported.
  - `preview` masks the value (at most the first 4 characters). Skips `node_modules`, `.git`, `dist`, binary files and files over 1 MB.
  - stdout carries JSON-RPC only; logs use `console.error`. ESLint allows only `console.error` in this package.
  - Streamable HTTP is documented in the README (Origin check -> 403, bind to `127.0.0.1`) but not built.
- **Files:** `packages/mcp-audit-server/` `package.json`, `tsconfig.json`, `src/index.ts`, `src/tools/scanEnvSecrets.ts` (pure scan), `src/tools/scanEnvSecretsTool.ts` (file access and registration),
  `src/tools/scanEnvSecrets.test.ts`; `eslint.config.js`, `README.md`.
- **Acceptance:**
  - Vitest: every rule finds its planted sample; no preview contains the full secret; placeholders and `process.env` reads are clean.
    Samples on disk are created in a temp directory at test time, never committed.
  - Traversal (`../..`), an absolute path outside the root and a missing directory return `isError`, and the next call still works.
  - `server/discover` answers 2026-07-28; `tools/list` shows both schemas; every stdout line parses as JSON.
  - Scanning `apps` in this repo reports zero findings.
- **Verify:** `npm run typecheck && npm run lint && npm run test`; raw JSON-RPC requests over stdio; MCP Inspector.
- **Commits:**
  1. `test(mcp): add secret scanner cases` (failing first)
  2. `feat(mcp): stdio audit server with scan_env_secrets tool`

### Commit order
`docs(spec): add Ex 2.1 WBS` -> EX21-1 (`test`, `feat`).

### Open questions (Ex 2.1)
None.

---

## Ex 2.2 Bounded QA Agent with Playwright MCP

Source: slide "Exercise 2.2" + slide "Sprint 3 Code Contract" part B (left panel; the `AGENTS.md` panel belongs to Ex 3.1). Rules: section 9; sections 2, 3, 8, 11.

**Checked facts (2026-12-11: `ai` 7.1.4, `@ai-sdk/mcp` 2.0.114, `@playwright/mcp` 0.0.87)**
- `ToolLoopAgent`, `isStepCount` and `toolApproval: { tool: 'user-approval' }` exist in the installed `ai` types and docs.
- A manual approval ends `agent.generate()`; the runner adds a `tool-approval-response` and calls `generate()` again. `stopWhen` counts steps **per call**,
  so `isStepCount(15)` alone would allow 15 more steps after every approval.
- The `@ai-sdk/mcp` stdio transport probes `server/discover`, so it speaks the 2026-07-28 protocol with our server.
- `@playwright/mcp` exposes dozens of tools, including page-changing ones (`browser_click`, `browser_evaluate`, `browser_file_upload`).

**Slide code not copied:** `anthropic/claude-3-5-sonnet-20241022` (retired 2025-10-28); `isStepCount(20)` on the first slide (decision 4: 15).
Chrome DevTools MCP and the `@google/genai` HTTP connection are not wired (decision 10).

### EX22-1 QA agent, propose_a11y_patch tool and runner
- **Goal:** an agent that audits the local app for accessibility defects and leaked secrets, stops within 15 steps, and writes nothing without a human "yes".
- **Contract:**
  - `propose_a11y_patch({ filePath, diff })` in our MCP server: `readOnlyHint: false`, `outputSchema`, `isError` for expected failures.
    `filePath` must resolve inside `apps/web/src`, and the diff may only touch that file. `git apply --check` must accept it, then it is written to `patches/*.patch`. Source files are never edited.
  - `agent/qaAgent.ts`: `createQaAgent(...)` returns a `ToolLoopAgent` with `isStepCount(15)` plus the run-wide limit, and `toolApproval: { propose_a11y_patch: 'user-approval' }`; `runQaAgent(...)` handles the approval rounds.
  - `agent/run-qa.ts`:
    - Starts both MCP servers over stdio and closes them at the end, also after an error. The AI provider key is not passed to them.
    - Allow-list of tools: `scan_env_secrets`, `read_component`, `propose_a11y_patch`, `browser_navigate` (localhost only), `browser_snapshot`. Every other Playwright tool is dropped.
    - The 15-step limit covers the whole run, across approval rounds.
    - Approval: prints the tool name, the file and the diff, then asks `y/N` with `node:readline/promises`. Only `y` or `yes` approves; anything else, and no TTY, denies.
    - Target URL: `http://localhost:5173` by default; only `localhost` is accepted.
  - Page text and file content are untrusted data: the instructions say so, and the allow-list and the approval gate hold even if the model is tricked.
  - Model and provider key come from `packages/mcp-audit-server/.env`, parsed with Zod.
- **Files:** `packages/mcp-audit-server/` `package.json`, and in `src/`: `tools/project.ts` (shared path and git helpers), `tools/readComponent.ts`, `tools/proposeA11yPatch.ts`, `tools/proposeA11yPatch.test.ts`, `tools/scanEnvSecretsTool.ts` (uses the helpers), `index.ts`, `agent/qaAgent.ts`, `agent/approval.ts`, `agent/qaAgent.test.ts`, `agent/run-qa.ts`;
  root `package.json` (`qa` script), `.env.example`, `README.md`.
- **Acceptance:**
  - Vitest with the mock model from `ai/test` (no network, no cost): the patch tool does not run before approval or after a denial; a model that loops forever stops at 15 steps in total, also across approvals; empty input and no TTY deny.
  - Vitest: a path outside `apps/web/src`, a diff that touches another file and a diff that does not apply are refused; a valid one creates exactly one `.patch` file.
  - Live run: with a temporary unlabelled button in the app, the agent reports it and proposes a patch; answering `N` leaves no file, answering `y` creates one. The planted defect is never committed.
- **Verify:** `npm run typecheck && npm run lint && npm run test`; `npm run qa` against the dev server.
- **Commits:**
  1. `test(agent): add patch guard, approval and step limit cases` (failing first)
  2. `feat(agent): bounded qa agent with approved a11y patches`

### Commit order
`docs(spec): add Ex 2.2 WBS` -> EX22-1 (`test`, `feat`).

### Decisions (Ex 2.2)
1. Provider: Google Gemini through `@ai-sdk/google`, chosen by the developer. `QA_MODEL` in `.env` selects the model, because the free quota differs per model.
2. A read-only `read_component({ filePath })` is added, limited to `.ts`, `.tsx` and `.css` files in `apps/web/src`. A wrong path returns the file list.

---

## Ex 3.1 AGENTS.md Standard and Verification CI Gates

Source: slide "Exercise 3.1" + slide "Sprint 3 Code Contract" part B (right panel, `AGENTS.md`). Rules: section 10; sections 2, 4, 11, 13.

**Checked facts (2026-12-14)**
- Latest action versions: `actions/checkout` v7, `actions/setup-node` v7. The GitHub repo is public, so a leaked secret or a failing run is visible to everyone.
- `@playwright/mcp` already installs an alpha build of `playwright`, and `npx playwright` currently runs that alpha. After `@playwright/test` is added, `npx playwright` must run the stable version the tests use.
- `package-lock.json` (written on Windows) contains the Linux binaries of Vite's bundler and `tsx` that the CI runner needs.

**Slide content not copied:** "Cloudflare R2 / AWS S3 Presigner" in the stack (provider is Cloudinary, decision 2); `npm run lint` is missing from the slide's pipeline but is one of its four CI gates, so it is added.

### EX31-1 AGENTS.md rulebook
- **Goal:** any coding agent that opens this repo gets the same short, checkable rules.
- **Contract:** root `AGENTS.md`, plain Markdown, consistent with `project-rules.md` (which stays the detailed source and is linked):
  - Approved stack; setup and run commands; repo map.
  - Mandatory verification: `npm run typecheck`, `npm run lint`, `npm run test`, `npx playwright test`. All must pass before a commit.
  - Code style; boundaries (never read, print or commit `.env*`; no lockfile edits by hand; no new dependency without approval; nothing is deployed or pushed without approval).
  - Forbidden patterns: GridFS packages, `ReactDOM.render`, Firebase v8, Heroku URLs, committed secrets, MCP v1 API, `maxSteps`, `any`.
  - PR rules: one requirement per commit, Conventional Commits, and a regression test with every bug fix.
- **Files:** `AGENTS.md`, `packages/mcp-audit-server/AGENTS.md`, `README.md` (link).
- **Acceptance:** every command in the file runs as written; no statement contradicts `project-rules.md`; no secret inside.
- **Verify:** run each listed command; compare with `project-rules.md` sections 1, 2 and 10.
- **Commit:** `docs(agents): add AGENTS.md rulebook`

### EX31-2 CI workflow and Playwright E2E
- **Goal:** type errors, lint errors, failing unit tests and broken core flows are caught on every push and pull request.
- **Contract:**
  - `.github/workflows/ci.yml` on `push` and `pull_request`: checkout, Node 22 with npm cache, `npm ci`, typecheck, lint, Vitest, `npx playwright install --with-deps chromium`, Playwright.
    `permissions: contents: read`, a job timeout, and no repository secrets.
  - `playwright.config.ts`: builds the web app and serves it on its own port (4173), so it never touches a running dev server. Chromium only. Retries are off: a flaky test must be fixed, not hidden.
  - The build uses dummy `VITE_*` values, so the tests never use the developer's real `.env` or a real service. API calls are mocked with `page.route`, the Pusher socket with `page.routeWebSocket`, and any other external request fails the test.
  - `tests/e2e/feed.e2e.ts`: mocked posts render with named buttons; Like and Verify toggle `aria-pressed`; an `ariaSnapshot` of one card; API failure shows an error and "Try again" recovers.
  - `tests/e2e/auth-dialog.e2e.ts`: an empty submit shows the Zod errors and focuses the first invalid field; `Escape` closes the dialog and returns focus to the trigger;
    regression for audit entry #01: reopening in the same moment the dialog closes works.
  - File names end in `.e2e.ts`, so Vitest does not pick them up.
- **Files:** `.github/workflows/ci.yml`, `playwright.config.ts`, `tests/e2e/` (`package.json`, `tsconfig.json`, `feed.e2e.ts`, `auth-dialog.e2e.ts`, `fixtures.ts`), root `package.json` (`@playwright/test`, `test:e2e`), `package-lock.json`, `README.md` (badge and checks).
- **Acceptance:**
  - All tests pass locally and on GitHub Actions, also with the API, the web dev server and every `.env` file absent.
  - Each gate is proven to fail: a type error, a lint error, a broken unit test and a broken E2E flow each give a non-zero exit code (tried locally, not committed).
  - Removing the fix for audit entry #01 makes its regression test fail.
- **Verify:** `npm run typecheck && npm run lint && npm run test && npx playwright test`; the Actions run of the pushed commit is green.
- **Commits:**
  1. `test(e2e): cover feed and auth dialog with mocked services`
  2. `ci: add typecheck, lint, unit and e2e gates`

### Commit order
`docs(spec): add Ex 3.1 WBS` -> EX31-1 (`docs`) -> EX31-2 (`test`, `ci`).

### Decisions (Ex 3.1, confirmed by the developer)
1. A nested `packages/mcp-audit-server/AGENTS.md` is added with the rules that differ in that package. The closest file wins.
2. The dummy `VITE_*` values are set in `playwright.config.ts`, so local runs and CI behave the same.
