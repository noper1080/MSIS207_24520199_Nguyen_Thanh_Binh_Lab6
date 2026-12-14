import { readdir, readFile, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { PROJECT_ROOT, resolveWebSource, toErrorResult, ToolError, toProjectPath, WEB_SOURCE } from './project';

const READABLE = /\.(?:tsx?|css)$/;

const OutputSchema = z.object({ filePath: z.string(), content: z.string() });

async function listSources(root: string): Promise<string> {
  const entries = await readdir(join(root, WEB_SOURCE), { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && READABLE.test(entry.name))
    .map((entry) => toProjectPath(root, join(entry.parentPath, entry.name)))
    .join('\n');
}

export async function readComponent(projectRoot: string, filePath: string): Promise<z.infer<typeof OutputSchema>> {
  const root = await realpath(projectRoot);
  try {
    const path = await resolveWebSource(root, filePath);
    if (!READABLE.test(path)) throw new ToolError('Only .ts, .tsx and .css files can be read.');
    return { filePath: toProjectPath(root, path), content: await readFile(path, 'utf8') };
  } catch (error) {
    if (!(error instanceof ToolError)) throw error;
    throw new ToolError(`${error.message}\nAvailable files:\n${await listSources(root)}`);
  }
}

export function registerReadComponent(server: McpServer) {
  server.registerTool(
    'read_component',
    {
      description: `Reads one source file of the web app (.ts, .tsx or .css in ${WEB_SOURCE}). A wrong path returns the list of available files.`,
      inputSchema: z.object({
        filePath: z.string().min(1).describe(`Path from the project root, for example "${WEB_SOURCE}/App.tsx"`),
      }),
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ filePath }) => {
      try {
        const result = await readComponent(PROJECT_ROOT, filePath);
        return { content: [{ type: 'text', text: result.content }], structuredContent: result };
      } catch (error) {
        return toErrorResult('read_component', error);
      }
    },
  );
}
