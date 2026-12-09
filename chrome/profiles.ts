/**
 * Chrome profile discovery and selection for the embedded CDP server.
 *
 * The embedded server launches Chrome with a user-data-dir and optional
 * --profile-directory. By default it uses a dedicated profile under
 * ~/.claude/chrome-cdp-profile. `chrome-profile.json` lets the user point it at
 * their real Chrome installation and pick a profile (Default, Profile 1, …).
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { dirname, join } from 'path'

export type ChromeProfile = {
  directory: string
  name: string
  email?: string
}

export function getChromeUserDataDir(): string {
  if (process.env.CLAUDE_CODE_CHROME_USER_DATA_DIR) {
    return process.env.CLAUDE_CODE_CHROME_USER_DATA_DIR
  }
  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', 'Google', 'Chrome')
  }
  return join(homedir(), '.config', 'google-chrome')
}

export function getChromeSelectionPath(): string {
  return join(homedir(), '.claude', 'chrome-profile.json')
}

export type ChromeSelection = {
  userDataDir?: string
  profileDirectory?: string
}

export function readChromeSelection(): ChromeSelection {
  try {
    const parsed = JSON.parse(readFileSync(getChromeSelectionPath(), 'utf8')) as ChromeSelection
    return {
      ...(typeof parsed.userDataDir === 'string' && { userDataDir: parsed.userDataDir }),
      ...(typeof parsed.profileDirectory === 'string' && {
        profileDirectory: parsed.profileDirectory,
      }),
    }
  } catch {
    return {}
  }
}

export function writeChromeSelection(selection: ChromeSelection): void {
  const path = getChromeSelectionPath()
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(selection, null, 2)}\n`, { mode: 0o600 })
  try {
    chmodSync(path, 0o600)
  } catch {
    // best effort
  }
}

export function clearChromeSelection(): void {
  try {
    writeFileSync(getChromeSelectionPath(), '{}\n', { mode: 0o600 })
  } catch {
    // best effort
  }
}

export function getChromeLaunchOptions(): {
  userDataDir: string
  profileDirectory?: string
} {
  const selected = readChromeSelection()
  return {
    userDataDir:
      process.env.CLAUDE_CODE_CHROME_USER_DATA_DIR ??
      selected.userDataDir ??
      join(homedir(), '.claude', 'chrome-cdp-profile'),
    profileDirectory:
      process.env.CLAUDE_CODE_CHROME_PROFILE_DIRECTORY ??
      selected.profileDirectory,
  }
}

export function listChromeProfiles(): ChromeProfile[] {
  const userDataDir = getChromeUserDataDir()
  const localStatePath = join(userDataDir, 'Local State')
  const profiles: ChromeProfile[] = []

  try {
    const state = JSON.parse(readFileSync(localStatePath, 'utf8')) as {
      profile?: { info_cache?: Record<string, { name?: string; user_name?: string; account_info?: Array<{ email?: string }> }> }
    }
    for (const [directory, info] of Object.entries(state.profile?.info_cache ?? {})) {
      profiles.push({
        directory,
        name: info.name ?? directory,
        email: info.user_name ?? info.account_info?.[0]?.email,
      })
    }
  } catch {
    // Fall back to directories that look like profiles.
    try {
      for (const entry of readdirSync(userDataDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        if (!/^(Default|Profile \d+|Guest Profile)$/.test(entry.name)) continue
        profiles.push({ directory: entry.name, name: entry.name })
      }
    } catch {
      // no Chrome installation
    }
  }

  const score = (profile: ChromeProfile) =>
    profile.directory === 'Default' ? 0 : 1
  return profiles.sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name))
}

export function findChromeProfile(query: string): ChromeProfile | null {
  const needle = query.trim().toLowerCase()
  if (!needle) return null
  return (
    listChromeProfiles().find(
      profile =>
        profile.directory.toLowerCase() === needle ||
        profile.name.toLowerCase() === needle ||
        profile.email?.toLowerCase() === needle,
    ) ?? null
  )
}
