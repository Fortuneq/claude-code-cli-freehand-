import type { Command } from '../../commands.js'

const chromeMcp = {
  type: 'local',
  name: 'chrome-mcp',
  description:
    'Attach a Chrome MCP server (mcp-chrome HTTP by default, or browser-use) and enable MCP tools for this FreeHand session',
  supportsNonInteractive: false,
  load: () => import('./chromeMcp.js'),
} satisfies Command

export default chromeMcp
