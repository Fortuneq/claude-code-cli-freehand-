/**
 * Embedded Chrome MCP server (stdio). Exposes a small, stable CDP tool set so
 * the fork does not depend on @ant/claude-for-chrome-mcp or a browser
 * extension. Connect it to Chrome started with --remote-debugging-port=9222;
 * it auto-launches a dedicated Chrome profile when the port is closed.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import {
  CHROME_BASE_URL,
  clickInTab,
  ensureChrome,
  evaluateInTab,
  fillInTab,
  listChromeTargets,
  navigateTab,
  screenshotTab,
} from './cdp.js'

function text(value: string) {
  return { content: [{ type: 'text' as const, text: value }] }
}

function json(value: unknown) {
  return text(JSON.stringify(value, null, 2))
}

export async function runEmbeddedChromeMcpServer(): Promise<void> {
  const server = new McpServer({ name: 'chrome', version: '1.0.0' })

  server.tool('chrome_tabs', 'List open Chrome tabs (id, title, url).', {}, async () => {
    const targets = await listChromeTargets()
    return json(targets.map(({ id, title, url, type }) => ({ id, title, url, type })))
  })

  server.tool(
    'chrome_new_tab',
    'Open a new tab and return its id.',
    { url: z.string().describe('URL to open') },
    async ({ url }) => {
      await ensureChrome()
      let res = await fetch(
        `${CHROME_BASE_URL}/json/new?${encodeURIComponent(url)}`,
        { method: 'PUT' },
      )
      if (!res.ok) {
        res = await fetch(`${CHROME_BASE_URL}/json/new?${encodeURIComponent(url)}`)
      }
      if (!res.ok) throw new Error(`Chrome /json/new returned ${res.status}`)
      const target = (await res.json()) as { id?: string; url?: string }
      return json(target)
    },
  )

  server.tool(
    'chrome_close_tab',
    'Close a Chrome tab by id.',
    { tabId: z.string().describe('Tab id from chrome_tabs') },
    async ({ tabId }) => {
      await ensureChrome()
      const res = await fetch(`${CHROME_BASE_URL}/json/close/${tabId}`)
      if (!res.ok) throw new Error(`Chrome /json/close returned ${res.status}`)
      return text(`closed ${tabId}`)
    },
  )

  server.tool(
    'chrome_navigate',
    'Navigate a tab to a URL and wait for the load event.',
    {
      url: z.string().describe('URL to navigate to'),
      tabId: z.string().optional().describe('Tab id; defaults to the first page tab'),
    },
    async ({ url, tabId }) => {
      await navigateTab(url, tabId)
      return text(`navigated to ${url}`)
    },
  )

  server.tool(
    'chrome_get_text',
    'Return the visible text of the page (document.body.innerText).',
    {
      tabId: z.string().optional(),
      maxChars: z.number().optional().describe('Truncate after this many characters'),
    },
    async ({ tabId, maxChars }) => {
      const value = await evaluateInTab(
        'document.body ? document.body.innerText : ""',
        tabId,
      )
      const body = typeof value === 'string' ? value : String(value ?? '')
      const limit = maxChars ?? 50_000
      return text(body.length > limit ? `${body.slice(0, limit)}\n…[truncated]` : body)
    },
  )

  server.tool(
    'chrome_evaluate',
    'Evaluate JavaScript in the page and return the JSON result.',
    {
      expression: z.string().describe('JavaScript expression'),
      tabId: z.string().optional(),
    },
    async ({ expression, tabId }) => {
      const value = await evaluateInTab(expression, tabId)
      return json(value)
    },
  )

  server.tool(
    'chrome_click',
    'Click the first element matching a CSS selector.',
    {
      selector: z.string().describe('CSS selector'),
      tabId: z.string().optional(),
    },
    async ({ selector, tabId }) => {
      await clickInTab(selector, tabId)
      return text(`clicked ${selector}`)
    },
  )

  server.tool(
    'chrome_fill',
    'Set an input value and dispatch input/change events.',
    {
      selector: z.string().describe('CSS selector'),
      value: z.string().describe('Value to set'),
      tabId: z.string().optional(),
    },
    async ({ selector, value, tabId }) => {
      await fillInTab(selector, value, tabId)
      return text(`filled ${selector}`)
    },
  )

  server.tool(
    'chrome_screenshot',
    'Capture a PNG screenshot of the tab.',
    { tabId: z.string().optional() },
    async ({ tabId }) => {
      const data = await screenshotTab(tabId)
      return { content: [{ type: 'image' as const, data, mimeType: 'image/png' }] }
    },
  )

  const transport = new StdioServerTransport()
  await server.connect(transport)
}
