import type { ScopedMcpServerConfig } from '../services/mcp/types.js'

export const EMBEDDED_CHROME_SERVER_NAME = 'chrome'

export const EMBEDDED_CHROME_TOOLS = [
  'chrome_tabs',
  'chrome_new_tab',
  'chrome_close_tab',
  'chrome_navigate',
  'chrome_get_text',
  'chrome_evaluate',
  'chrome_click',
  'chrome_fill',
  'chrome_screenshot',
] as const

export const EMBEDDED_CHROME_TOOL_NAMES = EMBEDDED_CHROME_TOOLS.map(
  tool => `mcp__${EMBEDDED_CHROME_SERVER_NAME}__${tool}`,
)

export function getEmbeddedChromeServerCommand(): {
  command: string
  args: string[]
} {
  const entry = process.argv[1]
  if (entry && /\.(js|ts|mjs|cjs)$/.test(entry)) {
    return { command: process.execPath, args: [entry, '--chrome-mcp-server'] }
  }
  return { command: process.execPath, args: ['--chrome-mcp-server'] }
}

export function getEmbeddedChromeMcpConfig(): ScopedMcpServerConfig {
  const { command, args } = getEmbeddedChromeServerCommand()
  return {
    type: 'stdio',
    command,
    args,
    scope: 'dynamic',
    ...(process.env.CLAUDE_CODE_CHROME_URL
      ? { env: { CLAUDE_CODE_CHROME_URL: process.env.CLAUDE_CODE_CHROME_URL } }
      : {}),
  }
}

export const EMBEDDED_CHROME_PROMPT = `# Chrome browser automation

You have Chrome automation tools (mcp__chrome__*). They drive a real Chrome
connected over the DevTools protocol. Start with chrome_tabs to see open tabs.

Tools:
- chrome_tabs, chrome_new_tab, chrome_close_tab
- chrome_navigate { url, tabId? }
- chrome_get_text { tabId?, maxChars? }
- chrome_evaluate { expression, tabId? }
- chrome_click { selector, tabId? }
- chrome_fill { selector, value, tabId? }
- chrome_screenshot { tabId? }

Guidelines:
- Reuse the tab the user is working in unless they ask for a new one.
- Prefer chrome_get_text / chrome_evaluate over screenshots for reading pages.
- Check for errors after navigation and report them instead of retrying blindly.
- Do not trigger alert/confirm/prompt dialogs; they block the tab.`
