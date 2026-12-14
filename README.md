# UIT S3T Lab 6: Typed Media Social, Signed Uploads, MCP Dev Agent, CI

Student: Nguyen Thanh Binh (24520199). All data in this app is fictional sample data.

[![CI](https://github.com/noper1080/MSIS207_24520199_Nguyen_Thanh_Binh_Lab6/actions/workflows/ci.yml/badge.svg)](https://github.com/noper1080/MSIS207_24520199_Nguyen_Thanh_Binh_Lab6/actions/workflows/ci.yml)

Coding agents: read [AGENTS.md](AGENTS.md) first.

## Setup

Requires Node 22 or newer.

1. `npm install` at the repo root (npm workspaces: one install for every package).
2. Copy the web block of `.env.example` to `apps/web/.env` and fill it in:
   - Firebase: Project settings -> Your apps -> Web app config. Enable Email/Password under Authentication -> Sign-in method.
   - Pusher: Channels -> your app -> App Keys (`key` and `cluster` only, never `secret`).
3. `npm run dev:web` starts the web app on http://localhost:5173.

### API (`apps/api`)

1. Copy the API block of `.env.example` to `apps/api/.env` and fill it in:
   - MongoDB Atlas: Database -> Connect -> Drivers. Pick the oldest Node.js driver version to get the `mongodb://` form, and put `lab6` as the database name.
     Mongoose 8 uses a MongoDB driver with a critical advisory for `mongodb+srv://` (GHSA-qmhq-mh7j-xr7c); the `mongodb://` form is not affected.
   - Pusher: App Keys (`app_id`, `key`, `secret`, `cluster`). Firebase: the service account (`project_id`, `client_email`, `private_key`). Cloudinary: cloud name, API key, API secret.
2. `npm run dev:api` starts the API on http://localhost:3000.
3. `npm run dev-token -w apps/api` prints an ID token for `TEST_EMAIL` to use with `curl`.
4. With the API running, `npm run verify-upload -w apps/api` uploads a 1x1 PNG through a real signature, then checks that Cloudinary rejects
   a changed parameter, a fake image and an expired signature. Each run leaves one test image in the `evidence-feed` folder.

| Endpoint | Auth | Result |
|---|---|---|
| `GET /api/v2/posts` | none | 200, newest 20 posts |
| `POST /api/v2/posts` `{ caption, mediaUrl }` | Bearer ID token | 201 with the post; 400 invalid body; 401 missing or invalid token |
| `POST /api/v2/media/sign` `{ mimeType, size }` | Bearer ID token | 200 with the signed upload parameters; 400 wrong type or over 5 MB; 401 missing or invalid token |

A new post is written to MongoDB, picked up by one change stream, and sent to clients as Pusher event `inserted` on channel `posts`.

### MCP audit server (`packages/mcp-audit-server`)

A Model Context Protocol server (SDK v2, spec 2026-07-28) that gives developer agents these tools:

| Tool | Input | Result |
|---|---|---|
| `scan_env_secrets` | `{ dir }`, relative to the project root | Leaked keys, URLs with credentials, hardcoded secrets, Heroku URLs and `.env` files that git does not ignore. Values are masked. |
| `read_component` | `{ filePath }` | One `.ts`, `.tsx` or `.css` file from `apps/web/src`. A wrong path returns the file list. |
| `propose_a11y_patch` | `{ filePath, diff }` | **Writes to disk:** saves a checked diff in `patches/`. It never edits the source file. |

Try it in the MCP Inspector from the repo root:

```bash
npx @modelcontextprotocol/inspector npx tsx packages/mcp-audit-server/src/index.ts
```

To add it to an MCP host, use the command `npx tsx packages/mcp-audit-server/src/index.ts` with the repo root as working directory.
Do not start it with `npm run`: npm prints a banner to stdout.

- **stdout is JSON-RPC only.** All logs go to stderr, because one stray line corrupts the protocol stream.
- **`serveStdio`, not `server.connect(new StdioServerTransport())`:** the second form answers the 2026-07-28 opening request with "Method not found".
- **Expected failures** (missing directory, path outside the project) return `isError: true` with a hint, so the agent can correct its call. The process keeps running.
- **Secrets stay local.** A tool result is sent to the model provider, so previews are masked and the content of `.env` files is never read.
- **stdio only.** A Streamable HTTP version would have to check the `Origin` header (403 on mismatch) and bind to `127.0.0.1`, so that a web page cannot reach the local server.

### QA agent

An AI agent (`ToolLoopAgent`, Google Gemini) that opens the local app through Playwright MCP, reads its accessibility tree, scans for secrets and proposes fixes.

1. Copy the MCP block of `.env.example` to `packages/mcp-audit-server/.env`: a [Google AI Studio](https://aistudio.google.com) key and the model name. Google Chrome must be installed.
2. Start the API and the web app, then run `npm run qa` in a third terminal.
3. Review each proposed diff and answer `y` or `N`. Apply a saved patch yourself: `git apply --recount --ignore-whitespace patches/<file>.patch`

| Risk | Guard |
|---|---|
| Endless loop, runaway cost | At most 15 steps for the whole run. `isStepCount(15)` alone restarts after every approval, so earlier rounds are counted too. |
| Unreviewed file change | `propose_a11y_patch` needs an explicit `y`. Any other answer, or no terminal, means no. |
| Harmful diff | Git must confirm that it applies and edits only the named file in `apps/web/src`. |
| Prompt injection from page text | Only five tools are available, the browser opens `localhost` only, and the approval gate does not depend on the model. |
| Leaked key | The MCP servers start without the AI key in their environment. |

Page text and component source are sent to Google, and free-tier data may be used to improve its products: run it on sample data only.

## Checks

| Command | What it does |
|---|---|
| `npm run typecheck` | `tsc --noEmit` in every package |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run test` | Vitest (pure logic) |
| `npx playwright test` | E2E flows in Chromium. Run `npx playwright install chromium` once before. |

GitHub Actions runs all four on every push and pull request. The E2E tests build the web app with dummy settings and mock the API, Cloudinary and Pusher;
any other external request fails the test. No `.env` file or repository secret is needed.

## Media upload architecture

Images go from the browser straight to Cloudinary. The API only signs uploads and stores the resulting URL; it never receives file bytes.

### Why not GridFS

- **Abandoned packages:** `gridfs-stream` is deprecated and broken on MongoDB driver 6 and later. `multer-gridfs-storage` received patches, but MongoDB is still the wrong place to serve media from.
- **Resource pressure:** every file is split into 255 KB chunks. Reading one image means many documents, which occupy the connection pool and the RAM that queries need.
- **No edge delivery:** files in a database have no CDN cache and no on-the-fly resizing, and every view costs API bandwidth.

### The 3-step flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API (Express 5)
    participant C as Cloudinary
    participant M as MongoDB
    B->>A: 1. POST /api/v2/media/sign (ID token, mimeType, size)
    A-->>B: signature, timestamp, folder, allowed format
    B->>C: 2. Image bytes + signed parameters
    C-->>B: CDN URL (secure_url)
    B->>A: 3. POST /api/v2/posts (ID token, caption, mediaUrl)
    A->>M: URL and metadata only
```

1. **Sign:** a signed-in user declares the MIME type and size. The API checks both and signs the upload parameters with the API secret.
2. **Upload:** the browser sends the binary and exactly those signed parameters to Cloudinary. Changing any signed parameter breaks the signature.
3. **Persist:** the API checks the URL and stores it with the caption and the author taken from the verified token.

### Threat model

| Threat | Mitigation | What remains |
|---|---|---|
| Arbitrary upload by strangers | Signing requires a valid Firebase ID token. Folder and format are part of the signature, which stays valid for about 5 minutes. | Within those minutes one signature can be used for more than one upload. |
| Oversized file | The browser and the API both reject a declared size over 5 MB. | Cloudinary documents no signed size limit, so a modified client can declare a false size. |
| Spoofed MIME type | The signature allows only the format of the declared type (`jpg`, `png` or `webp`); Cloudinary detects the real format from the content and rejects others (a JPEG renamed to `.png` gets HTTP 400). | The API never sees the bytes, so this check is delegated to Cloudinary. |
| URL injection in a post | `mediaUrl` must start with `https://res.cloudinary.com/<cloud name>/`. React renders every value as text. | A user can post the URL of another image in the same Cloudinary account. |
| Secret leakage | The API secret exists only in the API environment. The browser receives a signature, never the secret. `VITE_*` values are public. | None known. |

**Signature lifetime.** Cloudinary accepts a signature for one hour after its `timestamp` and offers no shorter setting. The API signs with a timestamp
55 minutes in the past, which leaves about 5 minutes. This relies on an accurate server clock.

**Multer** is not used, because no route receives a file. If a small avatar proxy were added, it would need `multer >= 2.3.0`
(GHSA-qvfw-j98x-7q72: size limit bypass through an async `fileFilter`), memory storage, a 5 MB `limits.fileSize`, a synchronous `fileFilter`,
and a magic-byte check on the buffer after upload.
