import { execFile } from 'node:child_process';
import { realpath } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

// From the package location: the working directory depends on the MCP host.
export const PROJECT_ROOT = resolve(import.meta.dirname, '../../../..');
export const WEB_SOURCE = 'apps/web/src';

/** An expected failure whose message helps the model correct its call. */
export class ToolError extends Error {}

/** The `isError` frame: the model sees the reason and the server keeps running. */
export function toErrorResult(toolName: string, error: unknown) {
  const expected = error instanceof ToolError;
  console.error(`[${toolName}] failed:`, expected ? error.message.split('\n')[0] : error);
  const text = expected ? error.message : 'The tool failed unexpectedly.';
  return { isError: true, content: [{ type: 'text' as const, text }] };
}

export function isInside(directory: string, target: string): boolean {
  const path = relative(directory, target);
  return path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

/** A project path with forward slashes, as git and the model write it. */
export function toProjectPath(root: string, path: string): string {
  return relative(root, path).replaceAll(sep, '/');
}

/** Resolves a file that must be inside apps/web/src, also after following links. */
export async function resolveWebSource(root: string, filePath: string): Promise<string> {
  const source = join(root, WEB_SOURCE);
  const requested = resolve(root, filePath);
  const outside = new ToolError(`Only files inside ${WEB_SOURCE} are allowed, for example ${WEB_SOURCE}/App.tsx.`);
  if (!isInside(source, requested)) throw outside;
  const target = await realpath(requested).catch(() => {
    throw new ToolError(`File not found: ${filePath}. Paths start with ${WEB_SOURCE}/.`);
  });
  if (!isInside(source, target)) throw outside;
  return target;
}

export function runGit(root: string, args: string[], input?: string): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  return new Promise((done) => {
    const child = execFile('git', args, { cwd: root }, (error, stdout, stderr) => done({ ok: error === null, stdout, stderr }));
    child.stdin?.end(input);
  });
}
