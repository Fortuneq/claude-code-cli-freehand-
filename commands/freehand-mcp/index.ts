import type { Command } from '../../commands.js'

const freehandMcp = {
  type: 'local',
  name: 'freehand-mcp',
  description:
    'Enable/disable MCP tools for this FreeHand session (off by default; they stay out of context until enabled)',
  supportsNonInteractive: false,
  load: () => import('./freehandMcp.js'),
} satisfies Command

export default freehandMcp
