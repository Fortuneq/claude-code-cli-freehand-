/**
 * Early CLI profile selection. Called from entrypoints/cli.tsx before the
 * main module graph is imported, because several modules capture environment
 * flags at import time (auto-compaction, memory, model defaults).
 */
import { applyHarnessMode, harnessModeFromArgv } from './harnessMode.js'
import {
  applyProviderMode,
  providerFromArgv,
  providerWasExplicitInArgv,
} from './model/providerMode.js'

export function applyCliProfiles(argv: readonly string[]): {
  harness: string
  provider: string
} {
  const harness = applyHarnessMode(harnessModeFromArgv(argv))
  const providerArg = providerFromArgv(argv)
  const provider = applyProviderMode(providerArg ?? process.env.CLAUDE_CODE_PROVIDER, {
    explicit: providerWasExplicitInArgv(argv),
    argv,
  })
  // This is a research fork: never replace it with an upstream release.
  if (harness === 'freehand' || provider === 'opencode') {
    process.env.DISABLE_AUTOUPDATER ??= '1'
  }
  return { harness, provider }
}
