/**
 * Harness mode selector.
 *
 * "claude"   — stock Claude Code harness (default).
 * "freehand" — FreeHand-style harness: descriptive system prompt, Bash as the
 *              only tool, no CLAUDE.md/memory injection, no auto-compaction.
 *
 * FreeHand itself: https://github.com/microsoft/FreeHand (MIT).
 * This is an approximation inside the Claude Code shell, not a reimplementation
 * of FreeHand's transcript-editing context loop.
 */
import { isEnvTruthy } from './envUtils.js'

export type HarnessMode = 'claude' | 'freehand'

export function normalizeHarnessMode(value: string | null | undefined): HarnessMode | null {
  if (!value) return null
  const v = value.trim().toLowerCase()
  if (v === 'claude' || v === 'default') return 'claude'
  if (v === 'freehand' || v === 'free-hand' || v === 'fh') return 'freehand'
  return null
}

export function getHarnessMode(): HarnessMode {
  if (isEnvTruthy(process.env.CLAUDE_CODE_FREEHAND)) return 'freehand'
  return normalizeHarnessMode(process.env.CLAUDE_CODE_HARNESS) ?? 'claude'
}

export function isFreeHandMode(): boolean {
  return getHarnessMode() === 'freehand'
}

/**
 * Apply harness defaults. Must run before the module graph is loaded for the
 * env flags that are captured in module-level constants at import time
 * (auto-compaction, memory, CLAUDE.md discovery).
 */
export function applyHarnessMode(value?: string | null): HarnessMode {
  const mode = normalizeHarnessMode(value) ?? getHarnessMode()
  if (mode === 'freehand') {
    process.env.CLAUDE_CODE_HARNESS = 'freehand'
    process.env.CLAUDE_CODE_FREEHAND = '1'
    // FreeHand has no automatic compaction and no harness-provided memory.
    process.env.DISABLE_AUTO_COMPACT ??= '1'
    process.env.DISABLE_COMPACT ??= '1'
    process.env.CLAUDE_CODE_DISABLE_AUTO_MEMORY ??= '1'
    process.env.CLAUDE_CODE_DISABLE_CLAUDE_MDS ??= '1'
  } else {
    process.env.CLAUDE_CODE_HARNESS = 'claude'
  }
  return mode
}

/** Parse `--harness X`, `--harness=X`, `--freehand` from argv. */
export function harnessModeFromArgv(argv: readonly string[]): HarnessMode | null {
  let found: HarnessMode | null = null
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--freehand') found = 'freehand'
    else if (arg === '--harness') found = normalizeHarnessMode(argv[i + 1])
    else if (arg.startsWith('--harness=')) found = normalizeHarnessMode(arg.slice('--harness='.length))
  }
  return found ?? normalizeHarnessMode(process.env.CLAUDE_CODE_HARNESS)
}
