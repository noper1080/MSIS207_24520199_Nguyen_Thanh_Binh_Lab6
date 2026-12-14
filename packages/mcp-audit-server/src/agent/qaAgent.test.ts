import { PassThrough } from 'node:stream';
import { tool } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import * as z from 'zod/v4';
import { askApproval, formatRequest, isYes } from './approval';
import { MAX_STEPS, runQaAgent } from './qaAgent';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

/** A scripted model: each entry is one step, and the last entry repeats. No network and no cost. */
function scriptedModel(...script: ({ call: string; input?: object } | { text: string })[]) {
  let step = 0;
  return new MockLanguageModelV4({
    doGenerate: async () => {
      const entry = script[Math.min(step, script.length - 1)];
      step += 1;
      if (!entry) throw new Error('Empty script');
      return 'text' in entry
        ? { content: [{ type: 'text', text: entry.text }], finishReason: { unified: 'stop', raw: undefined }, usage, warnings: [] }
        : {
            content: [
              { type: 'tool-call', toolCallId: `call-${step}`, toolName: entry.call, input: JSON.stringify(entry.input ?? {}) },
            ],
            finishReason: { unified: 'tool-calls', raw: undefined },
            usage,
            warnings: [],
          };
    },
  });
}

function setup() {
  const patch = vi.fn(async () => 'saved');
  const navigate = vi.fn(async () => 'ok');
  const tools = {
    propose_a11y_patch: tool({ inputSchema: z.object({}), execute: patch }),
    browser_navigate: tool({ inputSchema: z.object({ url: z.string() }), execute: navigate }),
    browser_snapshot: tool({ inputSchema: z.object({}), execute: async () => 'tree' }),
  };
  return { patch, navigate, tools };
}
const prompt = 'Audit the app';

describe('runQaAgent', () => {
  it('asks before the patch tool runs, then runs it once after a yes', async () => {
    const { patch, tools } = setup();
    const approve = vi.fn(async () => {
      expect(patch).not.toHaveBeenCalled();
      return true;
    });
    const result = await runQaAgent({
      model: scriptedModel({ call: 'propose_a11y_patch' }, { text: 'done' }),
      tools,
      prompt,
      approve,
    });
    expect(approve).toHaveBeenCalledOnce();
    expect(patch).toHaveBeenCalledOnce();
    expect(result).toEqual({ text: 'done', steps: 2, stoppedAtLimit: false });
  });

  it('never runs the patch tool after a no', async () => {
    const { patch, tools } = setup();
    const result = await runQaAgent({
      model: scriptedModel({ call: 'propose_a11y_patch' }, { text: 'not applied' }),
      tools,
      prompt,
      approve: async () => false,
    });
    expect(patch).not.toHaveBeenCalled();
    expect(result.text).toBe('not applied');
  });

  it('stops a model that loops forever', async () => {
    const { tools } = setup();
    const model = scriptedModel({ call: 'browser_snapshot' });
    const beforeRequest = vi.fn(async () => undefined);
    const result = await runQaAgent({ model, tools, prompt, approve: async () => true, beforeRequest });
    expect(MAX_STEPS).toBe(15);
    expect(beforeRequest).toHaveBeenCalledTimes(15);
    expect(model.doGenerateCalls).toHaveLength(15);
    expect(result).toMatchObject({ steps: 15, stoppedAtLimit: true });
  });

  it('does not grant 15 new steps after an approval', async () => {
    const { tools } = setup();
    const snapshots = Array.from({ length: 9 }, () => ({ call: 'browser_snapshot' }));
    // Step 10 asks for approval, then the model loops forever.
    const model = scriptedModel(...snapshots, { call: 'propose_a11y_patch' }, { call: 'browser_snapshot' });
    const result = await runQaAgent({ model, tools, prompt, approve: async () => true });
    expect(model.doGenerateCalls).toHaveLength(15);
    expect(result).toMatchObject({ steps: 15, stoppedAtLimit: true });
  });

  it('stops a model that keeps asking for approval', async () => {
    const { tools } = setup();
    const model = scriptedModel({ call: 'propose_a11y_patch' });
    const result = await runQaAgent({ model, tools, prompt, approve: async () => false });
    expect(model.doGenerateCalls).toHaveLength(15);
    expect(result.stoppedAtLimit).toBe(true);
  });

  it('lets the browser open localhost only', async () => {
    const { navigate, tools } = setup();
    const urls = ['https://evil.example/?q=source', 'file:///etc/passwd', 'http://localhost.evil.example', 'http://localhost:5173/'];
    await runQaAgent({
      model: scriptedModel(...urls.map((url) => ({ call: 'browser_navigate', input: { url } })), { text: 'done' }),
      tools,
      prompt,
      approve: async () => true,
    });
    expect(navigate.mock.calls.map(([input]: unknown[]) => input)).toEqual([{ url: 'http://localhost:5173/' }]);
  });
});

describe('approval prompt', () => {
  it.each(['y', 'Y', ' yes '])('accepts %j', (answer) => expect(isYes(answer)).toBe(true));
  it.each(['', 'n', 'no', 'ok', 'yep', 'y n'])('treats %j as no', (answer) => expect(isYes(answer)).toBe(false));

  it('denies without asking when there is no terminal', async () => {
    const output = new PassThrough();
    expect(await askApproval('patch', {}, { input: new PassThrough(), output })).toBe(false);
  });

  it('shows the whole input and strips terminal control codes that could hide part of it', () => {
    const text = formatRequest('propose_a11y_patch', { filePath: 'a.tsx', diff: '-old\n+new\u001b[2K\u001b[1A\rhidden' });
    expect(text).toContain('propose_a11y_patch');
    expect(text).toContain('-old\n+new');
    expect(text).toContain('hidden');
    expect([...text].some((char) => char !== '\n' && char < ' ')).toBe(false);
  });
});
