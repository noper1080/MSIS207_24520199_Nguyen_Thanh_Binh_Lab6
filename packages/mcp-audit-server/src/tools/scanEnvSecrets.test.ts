import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { scanContent } from './scanEnvSecrets';
import { scanDirectory } from './scanEnvSecretsTool';

// Fake values, assembled at run time so no secret-shaped text is committed.
const SECRET = 'a1B2'.repeat(7);
const GOOGLE_KEY = `AI${'za'}${'x1'.repeat(18)}`;
const SHORT_PASSWORD = 'hunter22';
const HEROKU_HOST = ['legacy-demo', 'herokuapp', 'com'].join('.');
const KEY_HEADER = `-----BEGIN ${'PRIVATE'} KEY-----`;

const rulesIn = (content: string) => scanContent('src/a.ts', content).map(({ rule }) => rule);

describe('scanContent', () => {
  it.each([
    ['private-key', KEY_HEADER],
    ['private-key', KEY_HEADER.replace('PRIVATE', 'RSA PRIVATE')],
    ['google-api-key', `const key = '${GOOGLE_KEY}';`],
    ['url-credentials', `connect('postgres://admin:${SECRET}@cluster.example.net/db')`],
    ['hardcoded-secret', `CLOUDINARY_API_SECRET=${SECRET}`],
    ['hardcoded-secret', `const PUSHER_SECRET = '${SECRET}';`],
    ['hardcoded-secret', `cloudinary.config({ api_secret: "${SECRET}" })`],
    ['hardcoded-secret', `{ "private_key": "${SECRET}" }`],
    ['heroku-url', `fetch('https://${HEROKU_HOST}/posts')`],
  ])('reports %s', (rule, content) => {
    expect(rulesIn(content)).toEqual([rule]);
  });

  it.each([
    ['an env read', 'const PUSHER_SECRET = process.env.PUSHER_SECRET;'],
    ['a validated env object', '  secret: env.PUSHER_SECRET,'],
    ['a schema entry', '  CLOUDINARY_API_SECRET: required,'],
    ['an env template', 'PUSHER_SECRET=your-pusher-secret'],
    ['a URL template', 'mongodb://<user>:<password>@<host1>:27017/lab6'],
    ['an interpolated URL', 'const uri = `mongodb://app:${password}@localhost/db`;'],
    ['a plain URL with a port', 'http://localhost:3000/api/v2/posts'],
  ])('does not report %s', (_case, content) => {
    expect(rulesIn(content)).toEqual([]);
  });

  it('gives the file and the line number', () => {
    const [finding] = scanContent('src/config.ts', `// setup\r\n\r\nconst PUSHER_SECRET = '${SECRET}';`);
    expect(finding).toMatchObject({ file: 'src/config.ts', line: 3 });
  });

  it('never exposes a secret in the preview', () => {
    const content = `CLOUDINARY_API_SECRET=${SECRET}\nkey=${GOOGLE_KEY}\nmongodb://admin:${SHORT_PASSWORD}@db.example.net`;
    const previews = scanContent('src/a.ts', content).map(({ preview }) => preview);
    expect(previews).toEqual(['a1B2****', 'AIza****', 'hu****']);
  });

  it('stays fast on a long single-line file', () => {
    const start = performance.now();
    scanContent('bundle.js', 'a.b-c+'.repeat(150_000));
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('scanDirectory', () => {
  let root: string;

  beforeEach(async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), 'mcp-audit-')));
    execFileSync('git', ['init', '-q'], { cwd: root });
    await mkdir(join(root, 'src'));
    await writeFile(join(root, 'src', 'leaky.ts'), `const PUSHER_SECRET = '${SECRET}';\n`);
  });

  afterEach(() => rm(root, { recursive: true, force: true }));

  it('finds a planted secret and reports paths relative to the root', async () => {
    const { findings, filesScanned } = await scanDirectory(root, 'src');
    expect(filesScanned).toBe(1);
    expect(findings).toEqual([{ file: 'src/leaky.ts', line: 1, rule: 'hardcoded-secret', preview: 'a1B2****' }]);
  });

  it('reports an .env file only while git does not ignore it, and never its content', async () => {
    await writeFile(join(root, '.env'), `PUSHER_SECRET=${SECRET}\n`);
    const envFindings = async () => (await scanDirectory(root, '.')).findings.filter(({ file }) => file === '.env');

    expect(await envFindings()).toEqual([{ file: '.env', line: 1, rule: 'env-file-not-ignored', preview: '.env' }]);
    await writeFile(join(root, '.gitignore'), '.env\n');
    expect(await envFindings()).toEqual([]);
  });

  it('skips dependencies, build output and binary files', async () => {
    for (const dir of ['node_modules', 'dist']) {
      await mkdir(join(root, 'src', dir));
      await writeFile(join(root, 'src', dir, 'a.js'), `const PUSHER_SECRET = '${SECRET}';`);
    }
    await writeFile(join(root, 'src', 'photo.png'), `\0PUSHER_SECRET=${SECRET}`);
    expect((await scanDirectory(root, 'src')).findings).toHaveLength(1);
  });

  it.each([
    ['a parent directory', '../..'],
    ['a sibling that shares the prefix', '../mcp-audit-other'],
    ['an absolute path', tmpdir()],
    ['a missing directory', 'nope'],
    ['a file', 'src/leaky.ts'],
  ])('refuses %s', async (_case, dir) => {
    await expect(scanDirectory(root, dir)).rejects.toThrow(/outside the project|not found|not a directory/);
  });
});
