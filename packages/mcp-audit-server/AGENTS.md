# AGENTS.md (mcp-audit-server)

Adds to the [root AGENTS.md](../../AGENTS.md). Where they differ, this file wins for this package.

- **stdout carries JSON-RPC only.** Log with `console.error`. One stray line on stdout breaks the protocol.
  The exception is `src/agent/`: the QA runner is a terminal program, not a server, and prints with `process.stdout.write`.
- Start servers with `serveStdio`, not `server.connect(new StdioServerTransport())`, which does not answer the 2026-07-28 protocol.
- Import Zod as `import * as z from 'zod/v4'`.
- Every tool has an `inputSchema`, an `outputSchema` and `annotations`, and returns `structuredContent`.
- Throw `ToolError` for an expected failure, with a message that tells the model what to do next. `toErrorResult` turns it into `isError: true`.
- Resolve every path from the model through the helpers in `src/tools/project.ts`. A tool never leaves the project root.
- Mask secrets in tool results, because the model provider receives them. Never read the content of `.env*` files.
- A tool that writes sets `readOnlyHint: false` and is listed in `toolApproval` in `src/agent/qaAgent.ts`.
- A new Playwright tool needs a reason before it joins `ALLOWED_TOOLS` in `src/agent/run-qa.ts`.
- Agent tests use the mock model from `ai/test`: no network, no cost. Build fake secrets at run time, so none is committed.
