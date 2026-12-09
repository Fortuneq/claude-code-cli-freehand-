/**
 * Minimal Chrome DevTools Protocol client for the embedded Chrome MCP server.
 * Connects to an existing Chrome started with --remote-debugging-port=9222.
 * If no debug port is open, tries to launch a dedicated Chrome profile.
 */
import { spawn } from 'child_process'

import WebSocket from 'ws'
import { getChromeLaunchOptions } from './profiles.js'

export const CHROME_BASE_URL =
  process.env.CLAUDE_CODE_CHROME_URL ?? 'http://127.0.0.1:9222'

export type ChromeTarget = {
  id: string
  title: string
  url: string
  type: string
  webSocketDebuggerUrl?: string
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function debugPortAlive(baseUrl: string): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl}/json/version`, { signal: AbortSignal.timeout(1500) })
    return res.ok
  } catch {
    return false
  }
}

export async function ensureChrome(baseUrl = CHROME_BASE_URL): Promise<void> {
  if (await debugPortAlive(baseUrl)) return
  if (process.env.CLAUDE_CODE_CHROME_NO_LAUNCH) {
    throw new Error(
      `Chrome debugging is not available at ${baseUrl}. Start Chrome with --remote-debugging-port=9222 or set CLAUDE_CODE_CHROME_URL.`,
    )
  }

  const port = new URL(baseUrl).port || '9222'
  const { userDataDir, profileDirectory } = getChromeLaunchOptions()
  const chromeBin =
    process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : process.env.CHROME_BIN ?? 'google-chrome'

  try {
    const child = spawn(
      chromeBin,
      [
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${userDataDir}`,
        ...(profileDirectory ? [`--profile-directory=${profileDirectory}`] : []),
        '--no-first-run',
        '--no-default-browser-check',
        'about:blank',
      ],
      { detached: true, stdio: 'ignore' },
    )
    child.unref()
  } catch (error) {
    throw new Error(
      `Chrome debugging is not available at ${baseUrl} and auto-launch failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
  }

  for (let i = 0; i < 50; i++) {
    await sleep(200)
    if (await debugPortAlive(baseUrl)) return
  }
  throw new Error(
    `Chrome did not open the debugging port at ${baseUrl}. Start Chrome with --remote-debugging-port=${port} or set CLAUDE_CODE_CHROME_URL.`,
  )
}

export async function listChromeTargets(
  baseUrl = CHROME_BASE_URL,
): Promise<ChromeTarget[]> {
  await ensureChrome(baseUrl)
  const res = await fetch(`${baseUrl}/json/list`)
  if (!res.ok) throw new Error(`Chrome /json/list returned ${res.status}`)
  const all = (await res.json()) as ChromeTarget[]
  return all.filter(
    target => target.type === 'page' && !target.url.startsWith('devtools://'),
  )
}

type CdpResponse = {
  id?: number
  result?: unknown
  error?: { message?: string }
  method?: string
  params?: unknown
}

export class CdpConnection {
  private nextId = 1
  private pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >()
  private listeners = new Map<string, Set<(params: unknown) => void>>()
  private closed = false

  private constructor(private readonly ws: WebSocket) {
    ws.on('message', data => this.onMessage(data))
    ws.on('close', () => {
      this.closed = true
      for (const { reject } of this.pending.values()) {
        reject(new Error('Chrome DevTools connection closed'))
      }
      this.pending.clear()
    })
  }

  static async connect(wsUrl: string): Promise<CdpConnection> {
    const ws = new WebSocket(wsUrl)
    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve())
      ws.once('error', reject)
    })
    return new CdpConnection(ws)
  }

  private onMessage(data: WebSocket.RawData): void {
    let message: CdpResponse
    try {
      message = JSON.parse(data.toString()) as CdpResponse
    } catch {
      return
    }
    if (typeof message.id === 'number') {
      const pending = this.pending.get(message.id)
      if (!pending) return
      this.pending.delete(message.id)
      if (message.error) pending.reject(new Error(message.error.message ?? 'CDP error'))
      else pending.resolve(message.result)
      return
    }
    if (message.method) {
      for (const listener of this.listeners.get(message.method) ?? []) {
        listener(message.params)
      }
    }
  }

  send<T = Record<string, unknown>>(
    method: string,
    params: Record<string, unknown> = {},
    timeoutMs = 15_000,
  ): Promise<T> {
    if (this.closed) return Promise.reject(new Error('CDP connection closed'))
    const id = this.nextId++
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`CDP ${method} timed out`))
      }, timeoutMs)
      this.pending.set(id, {
        resolve: value => {
          clearTimeout(timer)
          resolve(value as T)
        },
        reject: error => {
          clearTimeout(timer)
          reject(error)
        },
      })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  waitFor(method: string, timeoutMs = 15_000): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const listeners = this.listeners.get(method) ?? new Set()
      const timer = setTimeout(() => {
        listeners.delete(listener)
        reject(new Error(`Timed out waiting for ${method}`))
      }, timeoutMs)
      const listener = (params: unknown) => {
        clearTimeout(timer)
        listeners.delete(listener)
        resolve(params)
      }
      listeners.add(listener)
      this.listeners.set(method, listeners)
    })
  }

  close(): void {
    try {
      this.ws.close()
    } catch {
      // best effort
    }
  }
}

async function withTarget<T>(
  tabId: string | undefined,
  fn: (connection: CdpConnection, target: ChromeTarget) => Promise<T>,
): Promise<T> {
  const targets = await listChromeTargets()
  if (targets.length === 0) {
    throw new Error('No Chrome page targets. Open a tab first.')
  }
  const target = tabId ? targets.find(t => t.id === tabId) : targets[0]
  if (!target?.webSocketDebuggerUrl) {
    throw new Error(`Chrome tab not found: ${tabId ?? '(default)'}`)
  }
  const connection = await CdpConnection.connect(target.webSocketDebuggerUrl)
  try {
    return await fn(connection, target)
  } finally {
    connection.close()
  }
}

export async function evaluateInTab(
  expression: string,
  tabId?: string,
): Promise<unknown> {
  return withTarget(tabId, async connection => {
    const result = await connection.send<{
      result?: { value?: unknown; description?: string }
      exceptionDetails?: { text?: string }
    }>('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: true,
    })
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text ?? 'JavaScript exception')
    }
    return result.result?.value
  })
}

export async function navigateTab(url: string, tabId?: string): Promise<void> {
  await withTarget(tabId, async connection => {
    await connection.send('Page.enable')
    const loaded = connection.waitFor('Page.loadEventFired', 20_000).catch(() => null)
    await connection.send('Page.navigate', { url })
    await loaded
  })
}

export async function screenshotTab(tabId?: string): Promise<string> {
  return withTarget(tabId, async connection => {
    await connection.send('Page.enable')
    const result = await connection.send<{ data: string }>('Page.captureScreenshot', {
      format: 'png',
    })
    return result.data
  })
}

export async function clickInTab(selector: string, tabId?: string): Promise<void> {
  const expression = `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('Element not found: ' + ${JSON.stringify(selector)});
    el.scrollIntoView({ block: 'center' });
    el.click();
    return true;
  })()`
  await evaluateInTab(expression, tabId)
}

export async function fillInTab(
  selector: string,
  value: string,
  tabId?: string,
): Promise<void> {
  const expression = `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('Element not found: ' + ${JSON.stringify(selector)});
    el.focus();
    el.value = ${JSON.stringify(value)};
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`
  await evaluateInTab(expression, tabId)
}
