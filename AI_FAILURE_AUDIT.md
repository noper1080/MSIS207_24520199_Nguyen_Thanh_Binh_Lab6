# AI Failure Audit

Only verified, real AI defects are logged here. Each entry has the date and a 4-part post-mortem:

1. **Prompt issued**
2. **Faulty AI output** (exact snippet)
3. **Architectural root cause**
4. **Verified manual fix** (commit hash + test)

## Entries

### #01 [Ex 0.1] Auth dialog sometimes did not reopen after Escape (2026-12-11)

1. **Prompt issued:** "ok, commit rồi làm tiếp EX01-2 đi" (task EX01-2: AuthDialog with native dialog and form).
2. **Faulty AI output** (`apps/web/src/components/AuthDialog.tsx`, first version, caught before it was committed):
   ```tsx
   <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId} onClose={onClose}>
   ```
3. **Architectural root cause:** two sources of truth. On Escape the browser closes the dialog first and fires `close` in a later task,
   so for a few milliseconds the DOM is closed while React's `open` is still `true`. A click on the trigger in that gap sets `open` to the value
   it already has, the effect does not run, and the dialog stays closed. Recorded event order: `Escape, Enter, click, close`.
4. **Verified manual fix:** commit `9cf157c`. `onCancel` prevents the native close and updates React state first; `onClose` ignores a late event
   when the dialog is already open again. Test: a scripted Chrome run of Escape then Enter failed 1 of 15 times before the fix and 0 of 120 after it.
   That script is not in the repo; the dialog E2E test is planned for Ex 3.1.
