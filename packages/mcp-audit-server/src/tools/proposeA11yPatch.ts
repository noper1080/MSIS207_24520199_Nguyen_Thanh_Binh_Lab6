import { mkdir, realpath, writeFile } from 'node:fs/promises';
import { join, parse } from 'node:path';
import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { PROJECT_ROOT, resolveWebSource, runGit, toErrorResult, ToolError, toProjectPath, WEB_SOURCE } from './project';

// A concrete example: without one, smaller models answer with the old "20,22c20,22" diff format.
const DIFF_FORMAT = `Unified diff (the "git diff" format) for this file only. Every line after the @@ header starts with a space (unchanged), "-" (removed) or "+" (added). Copy unchanged lines exactly and include one or two around the change. Example:
--- a/${WEB_SOURCE}/Demo.tsx
+++ b/${WEB_SOURCE}/Demo.tsx
@@ -4,3 +4,3 @@
     <div>
-      <button type="button">
+      <button type="button" aria-label="Close">
         <Icon />`;

const InputSchema = z.object({
  filePath: z.string().min(1).describe(`File to fix, from the project root, for example "${WEB_SOURCE}/App.tsx"`),
  diff: z
    .string()
    .min(1)
    .max(20_000)
    .describe(DIFF_FORMAT),
});
const OutputSchema = z.object({ patchFile: z.string() });

// --recount: models often miscount the lines of a hunk. --ignore-whitespace: the file may have CRLF endings.
const APPLY = ['apply', '--recount', '--ignore-whitespace'];

/** Saves a reviewed diff as a .patch file. It never edits the source file itself. */
export async function proposePatch(
  projectRoot: string,
  { filePath, diff }: z.infer<typeof InputSchema>,
): Promise<z.infer<typeof OutputSchema>> {
  const root = await realpath(projectRoot);
  const target = toProjectPath(root, await resolveWebSource(root, filePath));
  const patch = diff.endsWith('\n') ? diff : `${diff}\n`;

  const check = await runGit(root, [...APPLY, '--check', '-'], patch);
  if (!check.ok) throw new ToolError(`The diff does not apply. Read the file again and fix the context lines.\n${check.stderr}`);

  // Ask git which files the diff touches, rather than trusting its headers. --summary lists created, deleted and renamed files.
  const stats = await runGit(root, [...APPLY, '--numstat', '--summary', '-'], patch);
  const touched = stats.stdout.trim().split('\n');
  if (touched.length !== 1 || touched[0]?.split('\t')[2] !== target) {
    throw new ToolError(`The diff may only edit ${target}.`);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const patchFile = `patches/${stamp}-${parse(target).name}.patch`;
  await mkdir(join(root, 'patches'), { recursive: true });
  await writeFile(join(root, patchFile), patch, { flag: 'wx' });
  return { patchFile };
}

export function registerProposeA11yPatch(server: McpServer) {
  server.registerTool(
    'propose_a11y_patch',
    {
      description:
        'Saves a proposed accessibility fix as a .patch file for a human to review and apply. It writes to disk, so the host must ask the user first. Source files are not changed.',
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async (input) => {
      try {
        const result = await proposePatch(PROJECT_ROOT, input);
        return { content: [{ type: 'text', text: `Saved ${result.patchFile}` }], structuredContent: result };
      } catch (error) {
        return toErrorResult('propose_a11y_patch', error);
      }
    },
  );
}
