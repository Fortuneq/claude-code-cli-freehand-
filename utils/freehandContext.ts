/**
 * FreeHand self-managed context.
 *
 * The model gets one editable file containing the conversation as a JSON array
 * of Anthropic API messages. Before every main-loop request the harness:
 *
 *   1. reads the file (the model may have edited it with Bash);
 *   2. appends messages produced since the previous sync (assistant tool_use,
 *      tool results, the previous final answer, the new user turn);
 *   3. writes the result back and sends exactly that array to the API.
 *
 * So editing the file changes what the model sees next — the core FreeHand
 * behaviour — while Claude Code keeps executing tools and rendering its UI.
 *
 * The file is created with mode 0600. Override the path for experiments with
 * CLAUDE_CODE_FREEHAND_CONTEXT.
 */
import { createHash } from 'crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { dirname, join } from 'path'
import { getTranscriptPath } from './sessionStorage.js'

type AnyMessage = {
  role?: unknown
  content?: unknown
  [key: string]: unknown
}

let lastPath: string | null = null
let lastSyncedCount = 0

export function getFreeHandContextPath(): string {
  const override = process.env.CLAUDE_CODE_FREEHAND_CONTEXT
  if (override) {
    return override.startsWith('~/') ? join(homedir(), override.slice(2)) : override
  }
  try {
    return getTranscriptPath().replace(/\.jsonl$/, '.freehand.json')
  } catch {
    return '~/.claude/projects/<project>/<session>.freehand.json'
  }
}

/** Main conversation only: subagents, compaction and side queries keep their own context. */
export function isFreeHandMainQuery(querySource: string): boolean {
  return (
    querySource === 'sdk' ||
    querySource.startsWith('repl_main_thread')
  )
}

function fingerprint(message: unknown): string {
  return JSON.stringify(message)
}

function isValidContext(value: unknown): value is AnyMessage[] {
  if (!Array.isArray(value) || value.length === 0) return false
  if (value[0]?.role !== 'user') return false
  for (const message of value) {
    if (!message || typeof message !== 'object') return false
    const role = (message as AnyMessage).role
    if (role !== 'user' && role !== 'assistant') return false
    if (!('content' in (message as AnyMessage))) return false
  }
  return true
}

function readContext(path: string): AnyMessage[] | null {
  try {
    if (!existsSync(path)) return null
    const parsed = JSON.parse(readFileSync(path, 'utf8'))
    return isValidContext(parsed) ? parsed : null
  } catch {
    return null
  }
}

function writeContext(path: string, messages: AnyMessage[]): void {
  mkdirSync(dirname(path), { recursive: true })
  const body = JSON.stringify(messages, null, 2) + '\n'
  writeFileSync(path, body, { mode: 0o600 })
  try {
    chmodSync(path, 0o600)
  } catch {
    // best effort
  }
}

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function readRaw(path: string): string | null {
  try {
    return existsSync(path) ? readFileSync(path, 'utf8') : null
  } catch {
    return null
  }
}

let lastWrittenHash: string | null = null

/**
 * Returns the messages that should actually be sent to the API.
 * `messages` is the harness's normalised in-memory list.
 */
export function syncFreeHandContext(messages: AnyMessage[]): AnyMessage[] {
  const path = getFreeHandContextPath()

  // New session/path: start from live messages and reset the delta counter.
  if (path !== lastPath) {
    lastPath = path
    lastSyncedCount = 0
    lastWrittenHash = null
  }

  const raw = readRaw(path)
  let base: AnyMessage[] | null = null

  if (lastWrittenHash !== null && raw !== null && hash(raw) !== lastWrittenHash) {
    // The model (or the user) edited the file since our last write.
    base = readContext(path)
  } else if (lastWrittenHash !== null) {
    // Unchanged: continue from the file, which is the source of truth.
    base = readContext(path)
  }

  if (!base) {
    base = messages.slice()
  } else {
    const seen = new Set(base.map(fingerprint))
    for (const message of messages.slice(lastSyncedCount)) {
      const key = fingerprint(message)
      if (!seen.has(key)) {
        base.push(message)
        seen.add(key)
      }
    }
  }

  if (!isValidContext(base)) {
    // Invalid edit (bad JSON, missing user-first message, etc.): fall back to
    // the live in-memory conversation and repair the file.
    base = messages.slice()
  }

  writeContext(path, base)
  const written = JSON.stringify(base, null, 2) + '\n'
  lastWrittenHash = hash(written)
  lastSyncedCount = messages.length
  return base
}

/**
 * FreeHand sends the file's messages directly, so per-request cache_control
 * markers would be stale/duplicated and would make edits noisy. Strip them.
 */
export function stripCacheControl<T extends { content?: unknown }>(messages: T[]): T[] {
  return messages.map(message => {
    const content = message.content
    if (typeof content === 'string' || !Array.isArray(content)) return message
    return {
      ...message,
      content: content.map(block => {
        if (!block || typeof block !== 'object') return block
        const { cache_control: _cacheControl, ...rest } = block as Record<string, unknown>
        return rest
      }),
    }
  })
}

/** Exposed for tests/diagnostics. */
export function resetFreeHandContextState(): void {
  lastPath = null
  lastSyncedCount = 0
  lastWrittenHash = null
}
