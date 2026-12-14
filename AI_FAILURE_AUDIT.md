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
   Since Ex 3.1 a regression test reproduces the gap on every run: "reopens when the trigger is clicked before the close event arrives"
   in `tests/e2e/auth-dialog.e2e.ts`. It fails with the first version of the component and passes with the fix.

### #02 [Ex 2.2] Step limit test passed with the limit removed (2026-12-11)

1. **Prompt issued:** "sử dụng gemini nha tôi có sẵn api rồi." (go-ahead for task EX22-1: QA agent with at most 15 steps for the whole run).
2. **Faulty AI output** (`packages/mcp-audit-server/src/agent/qaAgent.test.ts`, first version, caught before it was committed):
   ```ts
   it('counts the limit across approval rounds, not per round', async () => {
     const model = scriptedModel({ call: 'propose_a11y_patch' });
     const result = await runQaAgent({ model, tools, prompt, approve: async () => true });
     expect(model.doGenerateCalls).toHaveLength(15);
   ```
3. **Architectural root cause:** `stopWhen: isStepCount(15)` counts the steps of one `generate()` call, and every approval starts a new call.
   The scripted model asked for approval at every step, so each call had one step and the runner's own loop ended the run at 15.
   The test never reached the case it was named after: many steps inside the call that follows an approval.
4. **Verified manual fix:** test in commit `e7fd283`, limit in commit `38e60dd`. The new test asks for approval at step 10 and then loops forever.
   With the run-wide limit removed it fails with 25 model calls instead of 15; with the limit it passes.

### #03 [Ex 2.2] The agent's patch was not a unified diff (2026-12-14)

1. **Prompt issued:** agent prompt "Audit the app at http://localhost:5173" (model `gemini-3.5-flash-lite`), with a temporary unnamed button in the header.
2. **Faulty AI output** (`diff` argument of `propose_a11y_patch`):
   ```
   --- a/apps/web/src/App.tsx
   +++ b/apps/web/src/App.tsx
   20,22c20,22
   <           <button type="button">
   ```
3. **Architectural root cause:** the tool contract was underspecified. The parameter description only said "Unified diff", and the model mixed unified headers with the
   old `diff` body format, which `git apply` cannot read. A schema of type `string` cannot catch this.
4. **Verified manual fix:** commit `38e60dd` adds a concrete example of the format to the parameter description. The next run produced a diff that `git apply --check` accepts,
   and a later run approved by the developer saved a valid patch file. Any invalid diff is still refused by the tool
   (test: "refuses text that is not a diff and writes nothing").
