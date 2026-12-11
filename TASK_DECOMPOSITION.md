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
