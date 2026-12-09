#!/usr/bin/env bun
/**
 * Build the FreeHand/OpenCode fork of the Claude Code CLI shell.
 *
 *   bun run scripts/build.ts                 # dist/cli.js (run with Bun)
 *   bun run scripts/build.ts --compile       # dist/claude-freehand (standalone)
 *   CLAUDE_CODE_FEATURES=HISTORY_PICKER,AUTO_THEME bun run scripts/build.ts
 *
 * The dump this repo was reconstructed from has no build config and is missing
 * a number of modules/assets. Stubs live next to the original paths and are
 * marked "AUTO-GENERATED STUB"; replace them when the real sources are available.
 */
import { rm, mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const VERSION = process.env.CLAUDE_CODE_BUILD_VERSION ?? '2.1.340-freehand'
const OUTDIR = process.env.BUILD_OUTDIR ?? 'dist'
const compile = process.argv.includes('--compile')
const featureEnv = process.env.CLAUDE_CODE_FEATURES
const features = (featureEnv === undefined ? '' : featureEnv)
  .split(',')
  .map(s => s.trim())
  .filter(Boolean)
const writeSourcemap = process.env.CLAUDE_CODE_SOURCEMAP === '1'

await rm(OUTDIR, { recursive: true, force: true })
await mkdir(OUTDIR, { recursive: true })

const result = await Bun.build({
  entrypoints: ['entrypoints/cli.tsx'],
  outdir: OUTDIR,
  naming: 'cli.js',
  target: 'bun',
  sourcemap: writeSourcemap ? 'linked' : 'none',
  define: {
    'MACRO.VERSION': JSON.stringify(VERSION),
    'MACRO.BUILD_TIME': JSON.stringify(new Date().toISOString()),
    'MACRO.PACKAGE_URL': JSON.stringify('claude-code-freehand'),
    'MACRO.NATIVE_PACKAGE_URL': JSON.stringify('claude-code-freehand'),
    'MACRO.FEEDBACK_CHANNEL': JSON.stringify(
      'https://github.com/Fortuneq/claude-code-cli-freehand-/issues',
    ),
    'MACRO.ISSUES_EXPLAINER': JSON.stringify(
      'open an issue at https://github.com/Fortuneq/claude-code-cli-freehand-/issues',
    ),
    'MACRO.VERSION_CHANGELOG': JSON.stringify(''),
  },
  loader: {
    '.md': 'text',
    '.txt': 'text',
  },
  features,
})

if (!result.success) {
  for (const log of result.logs) console.error(log)
  process.exit(1)
}

console.log(`built ${join(OUTDIR, 'cli.js')} (${VERSION})`)
if (features.length) console.log(`features: ${features.join(', ')}`)

if (compile) {
  const outfile = join(OUTDIR, process.env.CLAUDE_CODE_BINARY_NAME ?? 'claude-freehand')
  const proc = Bun.spawnSync(
    [process.execPath, 'build', '--compile', join(OUTDIR, 'cli.js'), '--outfile', outfile],
    { stdout: 'inherit', stderr: 'inherit' },
  )
  if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1)
  console.log(`compiled ${outfile}`)
}
