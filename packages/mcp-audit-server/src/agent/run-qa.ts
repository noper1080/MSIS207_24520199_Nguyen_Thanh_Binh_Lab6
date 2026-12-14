import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { google } from '@ai-sdk/google';
import { createMCPClient } from '@ai-sdk/mcp';
import { StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio';
import type { ToolSet } from 'ai';
import * as z from 'zod/v4';
import { askApproval } from './approval';
import { runQaAgent } from './qaAgent';

// Usage: npm run qa [-- http://localhost:5173]
const PACKAGE_DIRECTORY = resolve(import.meta.dirname, '../..');

// Everything else the servers offer (clicking, running scripts, uploading files) is dropped.
const ALLOWED_TOOLS = ['scan_env_secrets', 'read_component', 'propose_a11y_patch', 'browser_navigate', 'browser_snapshot'];

function readConfig() {
  const result = z
    .object({
      // Read by the Google provider; checked here to fail early with a clear message.
      GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1),
      QA_MODEL: z.string().min(1),
      QA_REQUESTS_PER_MINUTE: z.coerce.number().positive().default(5),
      url: z.url({ protocol: /^https?$/, hostname: /^localhost$/ }),
    })
    .safeParse({ ...process.env, url: process.argv[2] ?? 'http://localhost:5173' });
  if (!result.success) {
    const keys = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Missing or invalid settings: ${keys.join(', ')}`);
  }
  return {
    modelId: result.data.QA_MODEL,
    requestsPerMinute: result.data.QA_REQUESTS_PER_MINUTE,
    url: result.data.url,
  };
}

/** Spaces requests out evenly, because the free tier allows only a few per minute. */
function createPacer(requestsPerMinute: number) {
  let nextStart = 0;
  return async () => {
    const wait = nextStart - Date.now();
    if (wait > 0) await sleep(wait);
    nextStart = Date.now() + 60_000 / requestsPerMinute;
  };
}

// The transport passes only a few system variables on, so the servers never see the AI key.
function connect(args: string[]) {
  return createMCPClient({
    transport: new StdioMCPTransport({ command: process.execPath, args, cwd: PACKAGE_DIRECTORY }),
  });
}

async function main() {
  const { modelId, requestsPerMinute, url } = readConfig();
  const playwright = join(dirname(createRequire(import.meta.url).resolve('@playwright/mcp/package.json')), 'cli.js');
  const clients: Awaited<ReturnType<typeof connect>>[] = [];

  try {
    clients.push(await connect(['--import', 'tsx', 'src/index.ts']));
    clients.push(await connect([playwright, '--headless', '--isolated']));

    const offered: ToolSet = Object.assign({}, ...(await Promise.all(clients.map((client) => client.tools()))));
    const tools = Object.fromEntries(Object.entries(offered).filter(([name]) => ALLOWED_TOOLS.includes(name)));

    let step = 0;
    const { text, steps, stoppedAtLimit } = await runQaAgent({
      model: google(modelId),
      tools,
      prompt: `Audit the app at ${url}`,
      approve: askApproval,
      beforeRequest: createPacer(requestsPerMinute),
      onStep: (toolNames) => {
        step += 1;
        process.stdout.write(`step ${step}: ${toolNames.join(', ') || 'report'}\n`);
      },
    });
    process.stdout.write(`\n${text || '(no report)'}\n\n${steps} step(s)${stoppedAtLimit ? ', stopped at the limit' : ''}\n`);
  } finally {
    await Promise.allSettled(clients.map((client) => client.close()));
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'The QA run failed');
  process.exitCode = 1;
}
