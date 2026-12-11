import { execFile } from 'node:child_process';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { FindingSchema, scanContent, type Finding } from './scanEnvSecrets';

// From the package location: the working directory depends on the MCP host.
const PROJECT_ROOT = resolve(import.meta.dirname, '../../../..');
const SKIPPED_DIRECTORIES = new Set(['node_modules', '.git', 'dist']);
const MAX_FILE_BYTES = 1024 * 1024;

const OutputSchema = z.object({
  findings: z.array(FindingSchema),
  filesScanned: z.number().int(),
});

/** An expected failure whose message helps the model correct its call. */
class ScanError extends Error {}

function assertInside(root: string, target: string) {
  const path = relative(root, target);
  if (path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path)) {
    throw new ScanError('The directory is outside the project. Use a path relative to the project root, such as "apps".');
  }
}

async function resolveDirectory(root: string, dir: string): Promise<string> {
  const requested = resolve(root, dir);
  assertInside(root, requested);
  const target = await realpath(requested).catch(() => {
    throw new ScanError(`Directory not found: ${dir}`);
  });
  // Again after resolving links: a link inside the project may point out of it.
  assertInside(root, target);
  if (!(await stat(target)).isDirectory()) throw new ScanError(`This is not a directory: ${dir}`);
  return target;
}

/** True only when git confirms it: a tracked file, or no repository, counts as not ignored. */
function isIgnoredByGit(root: string, path: string): Promise<boolean> {
  return new Promise((done) => {
    execFile('git', ['check-ignore', '-q', '--', path], { cwd: root }, (error) => done(error === null));
  });
}

/** Regular files only: links are not followed, so the scan stays inside the project. */
async function* walk(directory: string): AsyncGenerator<{ name: string; path: string }> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) yield* walk(path);
    } else if (entry.isFile()) {
      yield { name: entry.name, path };
    }
  }
}

export async function scanDirectory(projectRoot: string, dir: string): Promise<z.infer<typeof OutputSchema>> {
  const root = await realpath(projectRoot);
  const findings: Finding[] = [];
  let filesScanned = 0;

  for await (const { name, path } of walk(await resolveDirectory(root, dir))) {
    const file = relative(root, path).replaceAll(sep, '/');

    // Holding secrets is the purpose of .env files, so their content is never read.
    if (name.startsWith('.env') && name !== '.env.example') {
      if (!(await isIgnoredByGit(root, path))) {
        findings.push({ file, line: 1, rule: 'env-file-not-ignored', preview: name });
      }
      continue;
    }

    if ((await stat(path)).size > MAX_FILE_BYTES) continue;
    const content = await readFile(path, 'utf8');
    if (content.includes('\0')) continue; // binary
    filesScanned += 1;
    findings.push(...scanContent(file, content));
  }
  return { findings, filesScanned };
}

export function registerScanEnvSecrets(server: McpServer) {
  server.registerTool(
    'scan_env_secrets',
    {
      description:
        'Scans a project directory for leaked secrets: private keys, API keys, URLs with credentials, hardcoded secrets, Heroku URLs and .env files that git does not ignore. Secret values are masked.',
      inputSchema: z.object({
        dir: z.string().min(1).describe('Directory relative to the project root, for example "apps" or "."'),
      }),
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ dir }) => {
      console.error(`[scan_env_secrets] scanning ${dir}`);
      try {
        const result = await scanDirectory(PROJECT_ROOT, dir);
        const lines = result.findings.map(({ file, line, rule, preview }) => `${file}:${line} ${rule} ${preview}`);
        const summary = `${result.findings.length} finding(s) in ${result.filesScanned} scanned file(s)`;
        return { content: [{ type: 'text', text: [summary, ...lines].join('\n') }], structuredContent: result };
      } catch (error) {
        console.error('[scan_env_secrets] failed:', error);
        const text = error instanceof ScanError ? error.message : 'The scan failed. Check that the directory is readable.';
        return { isError: true, content: [{ type: 'text', text }] };
      }
    },
  );
}
