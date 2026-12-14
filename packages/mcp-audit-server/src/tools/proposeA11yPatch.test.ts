import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { proposePatch } from './proposeA11yPatch';
import { readComponent } from './readComponent';

const FILE = 'apps/web/src/Demo.tsx';
const SOURCE = 'export function Demo() {\n  return <button type="button">x</button>;\n}\n';

function diffFor(file: string, fixed = '  return <button type="button" aria-label="Close">x</button>;') {
  return [
    `--- a/${file}`,
    `+++ b/${file}`,
    '@@ -1,3 +1,3 @@',
    ' export function Demo() {',
    '-  return <button type="button">x</button>;',
    `+${fixed}`,
    ' }',
  ].join('\n');
}

let root: string;
const patches = () => readdir(join(root, 'patches')).catch(() => []);

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'qa-patch-')));
  execFileSync('git', ['init', '-q'], { cwd: root });
  await mkdir(join(root, 'apps/web/src'), { recursive: true });
  await writeFile(join(root, FILE), SOURCE);
  await writeFile(join(root, 'apps/web/src/Other.tsx'), SOURCE);
  await writeFile(join(root, 'apps/web/.env'), 'KEY=value\n');
});

afterEach(() => rm(root, { recursive: true, force: true }));

describe('proposePatch', () => {
  it('writes one patch file and leaves the source untouched', async () => {
    const { patchFile } = await proposePatch(root, { filePath: FILE, diff: diffFor(FILE) });
    expect(await patches()).toHaveLength(1);
    expect(patchFile).toMatch(/^patches\/.+-Demo\.patch$/);
    expect(await readFile(join(root, FILE), 'utf8')).toBe(SOURCE);
  });

  it('accepts a wrong line count in the hunk header, a common model mistake', async () => {
    const diff = diffFor(FILE).replace('@@ -1,3 +1,3 @@', '@@ -1,9 +1,9 @@');
    await expect(proposePatch(root, { filePath: FILE, diff })).resolves.toHaveProperty('patchFile');
  });

  it('accepts a file with Windows line endings', async () => {
    await writeFile(join(root, FILE), SOURCE.replaceAll('\n', '\r\n'));
    await expect(proposePatch(root, { filePath: FILE, diff: diffFor(FILE) })).resolves.toHaveProperty('patchFile');
  });

  const deletion = [`--- a/${FILE}`, '+++ /dev/null', '@@ -1,3 +0,0 @@', ...SOURCE.trimEnd().split('\n').map((line) => `-${line}`)];
  it.each([
    ['a file outside apps/web/src', 'apps/web/.env', diffFor('apps/web/.env')],
    ['path traversal', 'apps/web/src/../.env', diffFor('apps/web/.env')],
    ['a missing file', 'apps/web/src/Nope.tsx', diffFor('apps/web/src/Nope.tsx')],
    ['a diff for another file', FILE, diffFor('apps/web/src/Other.tsx')],
    ['a diff that also touches another file', FILE, `${diffFor(FILE)}\n${diffFor('apps/web/src/Other.tsx')}`],
    ['a diff that deletes the file', FILE, [`diff --git a/${FILE} b/${FILE}`, 'deleted file mode 100644', ...deletion].join('\n')],
    ['a diff that does not match the source', FILE, diffFor(FILE).replace('-  return <button', '-  return <a')],
    ['text that is not a diff', FILE, 'please add an aria-label'],
  ])('refuses %s and writes nothing', async (_case, filePath, diff) => {
    await expect(proposePatch(root, { filePath, diff })).rejects.toThrow();
    expect(await patches()).toEqual([]);
  });
});

describe('readComponent', () => {
  it('returns the source of a file in apps/web/src', async () => {
    expect((await readComponent(root, FILE)).content).toBe(SOURCE);
  });

  it('lists the available files when the path is wrong, so the model can correct itself', async () => {
    await expect(readComponent(root, 'apps/web/src/Nope.tsx')).rejects.toThrow(/apps\/web\/src\/Demo\.tsx/);
  });

  it.each(['apps/web/.env', 'apps/web/src/../.env', '../../etc/passwd', '.env'])('refuses %s', async (filePath) => {
    await expect(readComponent(root, filePath)).rejects.toThrow(/apps\/web\/src/);
  });
});
