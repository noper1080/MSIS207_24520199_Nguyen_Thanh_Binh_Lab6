import { createInterface } from 'node:readline/promises';
import type { Readable, Writable } from 'node:stream';

/** Only an explicit yes approves; an empty answer is a no. */
export function isYes(answer: string): boolean {
  return /^(?:y|yes)$/i.test(answer.trim());
}

/** Shows the exact tool input. Control codes are removed: they could erase lines the user must review. */
export function formatRequest(toolName: string, input: unknown): string {
  const fields = Object.entries(input && typeof input === 'object' ? input : { input });
  const text = [`The agent wants to run: ${toolName}`, ...fields.map(([name, value]) => `${name}:\n${String(value)}`)].join('\n');
  return text.replace(/[^\P{Cc}\n]/gu, '');
}

/** Asks on the terminal. Without one (CI, a pipe) nobody can review, so the answer is no. */
export async function askApproval(
  toolName: string,
  input: unknown,
  streams: { input: Readable & { isTTY?: boolean }; output: Writable } = { input: process.stdin, output: process.stdout },
): Promise<boolean> {
  streams.output.write(`\n${formatRequest(toolName, input)}\n`);
  if (!streams.input.isTTY) {
    streams.output.write('Denied: no terminal to ask on.\n');
    return false;
  }
  const prompt = createInterface(streams);
  try {
    return isYes(await prompt.question('Approve? [y/N] '));
  } finally {
    prompt.close();
  }
}
