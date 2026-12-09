import { spawnSync } from 'child_process'
import { homedir } from 'os'
import { join } from 'path'
import type { LocalCommandCall } from '../../types/command.js'
import type { ScopedMcpServerConfig } from '../../services/mcp/types.js'
import {
  EMBEDDED_CHROME_SERVER_NAME,
  getEmbeddedChromeMcpConfig,
} from '../../chrome/embeddedChrome.js'
import {
  clearChromeSelection,
  findChromeProfile,
  getChromeLaunchOptions,
  getChromeUserDataDir,
  listChromeProfiles,
  readChromeSelection,
  writeChromeSelection,
} from '../../chrome/profiles.js'
import { isFreeHandMode } from '../../utils/harnessMode.js'
import {
  setFreeHandMcpEnabled,
  setFreeHandMcpServers,
} from '../../utils/freehandMcp.js'

const EXTERNAL_MCP_CHROME_NAME = 'chrome-mcp'
const BROWSER_USE_NAME = 'browser-use'
const CHROME_MCP_URL =
  process.env.CHROME_MCP_URL ?? 'http://127.0.0.1:12306/mcp'

function commandExists(cmd: string): boolean {
  return spawnSync(cmd, ['--version'], { stdio: 'ignore', timeout: 3000 })
    .error === undefined
}

const HELP = [
  'Chrome MCP:',
  '  /chrome-mcp              — встроенный Chrome MCP (CDP, без расширения)',
  '  /chrome-mcp mcp-chrome   — внешний mcp-chrome (браузерное расширение)',
  '  /chrome-mcp browser-use  — внешний browser-use (stdio)',
  '  /chrome-mcp off          — отключить MCP для FreeHand',
  '  /chrome-mcp status       — статус',
  '  /chrome-mcp profiles     — список профилей Chrome',
  '  /chrome-mcp profile <name|Default|Profile 1|email> — выбрать профиль',
  '  /chrome-mcp profile dedicated <name> — отдельный профиль в ~/.claude/chrome-profiles',
  '  /chrome-mcp profile reset — вернуться к отдельному профилю по умолчанию',
  '',
  'Встроенный сервер подключается к Chrome на 127.0.0.1:9222 и при отсутствии',
  'порта сам запускает отдельный профиль Chrome с remote debugging.',
  '',
  'mcp-chrome: расширение из github.com/hangwin/mcp-chrome/releases,',
  '  npm i -g mcp-chrome-bridge && mcp-chrome-bridge register',
  'browser-use: uv tool install browser-use && browser-use skill install',
  '  + chrome://inspect/#remote-debugging',
].join('\n')

export const call: LocalCommandCall = async (args, context) => {
  const value = args.trim().toLowerCase()
  if (value === 'help') return { type: 'text', value: HELP }
  if (value === 'off') {
    setFreeHandMcpEnabled(false)
    setFreeHandMcpServers(null)
    return { type: 'text', value: 'Chrome MCP отключён; инструменты убраны из контекста.' }
  }
  if (value === 'status') {
    const dynamic = context.options.dynamicMcpConfig ?? {}
    const selected = readChromeSelection()
    const launch = getChromeLaunchOptions()
    return {
      type: 'text',
      value: [
        `MCP-инструментов: ${context.getAppState().mcp?.tools?.length ?? 0}`,
        `Динамические серверы: ${Object.keys(dynamic).join(', ') || 'нет'}`,
        `Chrome CDP: ${process.env.CLAUDE_CODE_CHROME_URL ?? 'http://127.0.0.1:9222'}`,
        `Профиль: ${launch.userDataDir}${launch.profileDirectory ? ` / ${launch.profileDirectory}` : ''}`,
        selected.profileDirectory ? 'Источник: ~/.claude/chrome-profile.json' : 'Источник: по умолчанию (отдельный профиль)',
      ].join('\n'),
    }
  }

  if (value === 'profiles' || value === 'profile') {
    const profiles = listChromeProfiles()
    if (profiles.length === 0) {
      return {
        type: 'text',
        value: `Профили Chrome не найдены в ${getChromeUserDataDir()}.
Можно создать отдельный: /chrome-mcp profile dedicated work`,
      }
    }
    const current = readChromeSelection().profileDirectory
    return {
      type: 'text',
      value: [
        `Профили Chrome (${getChromeUserDataDir()}):`,
        ...profiles.map(
          p =>
            `${p.directory === current ? '*' : ' '} ${p.directory} — ${p.name}${p.email ? ` <${p.email}>` : ''}`,
        ),
        '',
        'Выбрать: /chrome-mcp profile <directory|name|email>',
      ].join('\n'),
    }
  }

  if (value.startsWith('profile ')) {
    const target = args.trim().slice('profile '.length).trim()
    if (target === 'reset') {
      clearChromeSelection()
      return {
        type: 'text',
        value:
          'Профиль сброшен: используется отдельный ~/.claude/chrome-cdp-profile. Полностью закрой Chrome перед следующим подключением.',
      }
    }
    if (target.startsWith('dedicated ')) {
      const name = target.slice('dedicated '.length).trim().replace(/[^a-zA-Z0-9._-]+/g, '-')
      if (!name) return { type: 'text', value: 'Укажите имя: /chrome-mcp profile dedicated <name>' }
      writeChromeSelection({
        userDataDir: join(homedir(), '.claude', 'chrome-profiles', name),
        profileDirectory: 'Default',
      })
      return {
        type: 'text',
        value: `Выбран отдельный профиль ~/.claude/chrome-profiles/${name}. Полностью закрой Chrome перед следующим подключением.`,
      }
    }
    const profile = findChromeProfile(target)
    if (!profile) {
      return {
        type: 'text',
        value: `Профиль «${target}» не найден. Список: /chrome-mcp profiles`,
      }
    }
    writeChromeSelection({
      userDataDir: getChromeUserDataDir(),
      profileDirectory: profile.directory,
    })
    return {
      type: 'text',
      value:
        `Выбран профиль ${profile.directory} — ${profile.name}${profile.email ? ` <${profile.email}>` : ''}.\n` +
        'Полностью закрой Chrome (Cmd+Q) и вызови /chrome-mcp снова; следующий вызов Chrome-инструмента запустит Chrome с этим профилем. ' +
        'Если Chrome уже запущен без remote debugging, подключиться к его окну нельзя — нужен перезапуск.',
    }
  }

  let name: string
  let config: ScopedMcpServerConfig
  let label: string

  if (value.includes('browser')) {
    if (!commandExists('uvx')) {
      return {
        type: 'text',
        value:
          'uvx не найден. Установите uv (https://docs.astral.sh/uv/), затем:\n' +
          '  uv tool install browser-use\n  browser-use skill install\n' +
          '  /chrome-mcp browser-use',
      }
    }
    name = BROWSER_USE_NAME
    config = {
      type: 'stdio',
      command: 'uvx',
      args: ['browser-use', '--cli-mcp'],
      scope: 'dynamic',
    }
    label = 'browser-use (stdio)'
  } else if (value.includes('mcp-chrome') || value.includes('external')) {
    name = EXTERNAL_MCP_CHROME_NAME
    config = { type: 'http', url: CHROME_MCP_URL, scope: 'dynamic' }
    label = `mcp-chrome HTTP ${CHROME_MCP_URL}`
  } else {
    name = EMBEDDED_CHROME_SERVER_NAME
    config = getEmbeddedChromeMcpConfig()
    label = 'встроенный Chrome MCP (CDP)'
  }

  if (!context.onChangeDynamicMcpConfig) {
    return {
      type: 'text',
      value:
        'Динамическое подключение MCP в этом режиме недоступно. Добавьте сервер и перезапустите сессию:\n' +
        (name === BROWSER_USE_NAME
          ? '  ./dist/claude-freehand mcp add -s user browser-use -- uvx browser-use --cli-mcp'
          : name === EXTERNAL_MCP_CHROME_NAME
            ? `  ./dist/claude-freehand mcp add -s user --transport http chrome-mcp ${CHROME_MCP_URL}`
            : '  ./dist/claude-freehand --chrome'),
    }
  }

  const existing = context.options.dynamicMcpConfig ?? {}
  context.onChangeDynamicMcpConfig({ ...existing, [name]: config })
  if (isFreeHandMode()) {
    setFreeHandMcpServers([name])
    setFreeHandMcpEnabled(true)
  }

  return {
    type: 'text',
    value:
      `Подключаю ${label}.\n` +
      'Инструменты появятся в следующем запросе. Встроенный сервер сам поднимет Chrome с remote debugging, если порт 9222 закрыт; для входа в свои аккаунты запустите свой Chrome с --remote-debugging-port=9222.',
  }
}
