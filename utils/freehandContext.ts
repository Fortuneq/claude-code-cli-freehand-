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

/**
 * Returns the messages that should actually be sent to the API.
 * `messages` is the harness's normalised in-memory list.
 */
export function syncFreeHandContext(messages: AnyMessage[]): AnyMessage[] {
  const path = getFreeHandContextPath()

  if (path !== lastPath) {
    lastPath = path
    lastSyncedCount = 0
    // Resume/restart: keep an existing editable context and merge in history
    // messages it does not already contain.
    const existing = readContext(path)
    if (existing) {
      // Trust the file (it may have been edited), but append only messages
      // that come after its last message in the in-memory history. This keeps
      // deletions made by the model across restarts.
      const last = existing[existing.length - 1]
      const lastKey = last ? fingerprint(last) : null
      let lastIndex = -1
      if (lastKey !== null) {
        for (let i = messages.length - 1; i >= 0; i--) {
          if (fingerprint(messages[i]) === lastKey) {
            lastIndex = i
            break
          }
        }
      }
      // If the last file message was rewritten by the model, we cannot anchor
      // the merge; still append the current user turn so it is not dropped.
      const delta =
        lastIndex >= 0
          ? messages.slice(lastIndex + 1)
          : messages.length > 0 && messages[messages.length - 1]?.role === 'user'
            ? [messages[messages.length - 1]!]
            : []
      const seen = new Set(existing.map(fingerprint))
      for (const message of delta) {
        const key = fingerprint(message)
        if (!seen.has(key)) {
          existing.push(message)
          seen.add(key)
        }
      }
      writeContext(path, existing)
      lastSyncedCount = messages.length
      return existing
    }
  }

  // The file is the source of truth: if the model edited it, this is the edit.
  let base = readContext(path)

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

/**
 * Add one prompt-cache breakpoint to the last text block before sending.
 * It is applied to the outgoing copy only, never to the editable file.
 */
export function applyFreeHandCacheControl<T extends { content?: unknown }>(messages: T[]): T[] {
  const out = messages.slice()
  for (let i = out.length - 1; i >= 0; i--) {
    const message = out[i]!
    const content = message.content
    if (typeof content === 'string') {
      if (!content) continue
      out[i] = {
        ...message,
        content: [{ type: 'text', text: content, cache_control: { type: 'ephemeral' } }],
      } as T
      return out
    }
    if (!Array.isArray(content)) continue
    for (let j = content.length - 1; j >= 0; j--) {
      const block = content[j] as Record<string, unknown> | null
      if (!block || block.type !== 'text') continue
      const blocks = content.slice()
      blocks[j] = { ...block, cache_control: { type: 'ephemeral' } }
      out[i] = { ...message, content: blocks } as T
      return out
    }
  }
  return out
}

/** Exposed for tests/diagnostics. */
export function resetFreeHandContextState(): void {
  lastPath = null
  lastSyncedCount = 0
}
