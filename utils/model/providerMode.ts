/**
 * OpenCode Go provider profile.
 *
 * OpenCode exposes an Anthropic-compatible endpoint:
 *   https://opencode.ai/inference/go/anthropic
 * authenticated with a Personal API Key as a bearer token.
 *
 * Selecting the profile sets the same variables the documented `oc` shell
 * function sets, so the rest of Claude Code keeps using its first-party
 * Anthropic client and wire format:
 *   ANTHROPIC_BASE_URL, ANTHROPIC_AUTH_TOKEN, ANTHROPIC_MODEL,
 *   ANTHROPIC_DEFAULT_{OPUS,SONNET,HAIKU}_MODEL, CLAUDE_CODE_SUBAGENT_MODEL,
 *   API_TIMEOUT_MS.
 *
 * The key is read from OPENCODE_API_KEY, or macOS Keychain
 * (`security find-generic-password -s opencode-api -a $USER -w`), or
 * Linux `secret-tool` as a fallback.
 */
import { execFileSync } from 'child_process'
import { existsSync, readFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'

export type CliProvider = 'anthropic' | 'opencode'

export const OPENCODE_DEFAULT_BASE_URL = 'https://opencode.ai/inference/go/anthropic'
export const OPENCODE_DEFAULT_MODEL = 'deepseek-v4.1-flash'

export function normalizeProvider(value: string | null | undefined): CliProvider | null {
  if (!value) return null
  const v = value.trim().toLowerCase()
  if (v === 'anthropic' || v === 'claude' || v === 'first-party' || v === 'firstparty') {
    return 'anthropic'
  }
  if (v === 'opencode' || v === 'oc' || v === 'go') return 'opencode'
  return null
}

export function getConfiguredProvider(): CliProvider {
  return normalizeProvider(process.env.CLAUDE_CODE_PROVIDER) ?? 'anthropic'
}

export function isOpenCodeProvider(): boolean {
  return getConfiguredProvider() === 'opencode'
}

function tryExec(command: string, args: string[]): string | null {
  try {
    const out = execFileSync(command, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5_000,
    })
    const value = out.trim()
    return value.length > 0 ? value : null
  } catch {
    return null
  }
}

/** Resolve the OpenCode key without ever logging it. */
export function resolveOpenCodeApiKey(): string | null {
  if (process.env.OPENCODE_API_KEY) return process.env.OPENCODE_API_KEY

  const user = process.env.USER || process.env.LOGNAME || ''
  if (process.platform === 'darwin' && user) {
    const key = tryExec('security', [
      'find-generic-password',
      '-s',
      'opencode-api',
      '-a',
      user,
      '-w',
    ])
    if (key) return key
  }

  if (process.platform === 'linux') {
    const key = tryExec('secret-tool', ['lookup', 'service', 'opencode-api'])
    if (key) return key
  }

  // Installer fallback (Linux without secret-tool, or headless setups).
  const configHome =
    process.env.XDG_CONFIG_HOME || join(homedir(), '.config')
  for (const path of [
    join(configHome, 'claude-freehand', 'opencode.key'),
    join(homedir(), '.claude', 'opencode.key'),
  ]) {
    try {
      if (!existsSync(path)) continue
      const key = readFileSync(path, 'utf8').trim()
      if (key) return key
    } catch {
      // ignore
    }
  }

  return null
}

/**
 * Activate the OpenCode profile. Returns the active provider.
 * `explicit` means the user asked for it on the command line, in which case a
 * missing key is reported instead of silently falling back.
 */
export function applyProviderMode(
  value?: string | null,
  options: { explicit?: boolean; argv?: readonly string[] } = {},
): CliProvider {
  const provider = normalizeProvider(value) ?? getConfiguredProvider()

  if (provider !== 'opencode') {
    process.env.CLAUDE_CODE_PROVIDER = 'anthropic'
    return 'anthropic'
  }

  process.env.CLAUDE_CODE_PROVIDER = 'opencode'

  const baseUrl =
    process.env.OPENCODE_BASE_URL ||
    process.env.OC_BASE_URL ||
    OPENCODE_DEFAULT_BASE_URL
  process.env.ANTHROPIC_BASE_URL = baseUrl

  const key = resolveOpenCodeApiKey()
  if (key) {
    process.env.ANTHROPIC_AUTH_TOKEN = key
    // Keep the key out of the x-api-key path; the SDK will send
    // `Authorization: Bearer <token>` instead.
    process.env.ANTHROPIC_API_KEY = ''
  } else if (!process.env.ANTHROPIC_AUTH_TOKEN) {
    process.env.CLAUDE_CODE_OPENCODE_KEY_MISSING = '1'
    if (options.explicit && process.env.NODE_ENV !== 'test') {
      // Do not exit: --help/--version must still work without a key.
      console.error(
        'OpenCode: ключ не найден. Задайте OPENCODE_API_KEY или сохраните его в Keychain:\n' +
          '  security add-generic-password -U -s opencode-api -a "$USER" -w',
      )
    }
  }

  const model =
    process.env.OC_MODEL ||
    process.env.OPENCODE_MODEL ||
    OPENCODE_DEFAULT_MODEL
  // Match the documented `oc` wrapper: the OpenCode profile owns the model
  // variables, so an ANTHROPIC_MODEL inherited from another harness does not
  // silently leak into OpenCode requests. --model still wins at the CLI layer.
  process.env.ANTHROPIC_MODEL = model
  process.env.ANTHROPIC_DEFAULT_OPUS_MODEL = model
  process.env.ANTHROPIC_DEFAULT_SONNET_MODEL = model
  process.env.ANTHROPIC_DEFAULT_HAIKU_MODEL = model
  process.env.CLAUDE_CODE_SUBAGENT_MODEL = model
  process.env.CLAUDE_CODE_MAX_CONTEXT_TOKENS ??=
    process.env.OPENCODE_CONTEXT_WINDOW ?? '1000000'
  process.env.API_TIMEOUT_MS ??= '600000'

  return 'opencode'
}

/** Parse `--provider X` / `--provider=X` from argv. */
export function providerFromArgv(argv: readonly string[]): string | null {
  let found: string | null = null
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--provider') found = argv[i + 1] ?? null
    else if (arg.startsWith('--provider=')) found = arg.slice('--provider='.length)
  }
  return found
}

export function providerWasExplicitInArgv(argv: readonly string[]): boolean {
  return argv.some(a => a === '--provider' || a.startsWith('--provider='))
}
