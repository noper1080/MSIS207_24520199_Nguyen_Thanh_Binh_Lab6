import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { registerProposeA11yPatch } from './tools/proposeA11yPatch';
import { registerReadComponent } from './tools/readComponent';
import { registerScanEnvSecrets } from './tools/scanEnvSecretsTool';

// stdout carries JSON-RPC only: every log in this package goes to stderr.
// serveStdio speaks the 2026-07-28 protocol and still accepts older clients.
serveStdio(
  () => {
    const server = new McpServer({ name: 'mcp-audit-server', version: '0.1.0' });
    registerScanEnvSecrets(server);
    registerReadComponent(server);
    registerProposeA11yPatch(server);
    return server;
  },
  { onerror: (error) => console.error('[mcp-audit-server]', error.message) },
);
