import { spawnSync } from 'child_process'
import type { LocalCommandCall } from '../../types/command.js'
import type { ScopedMcpServerConfig } from '../../services/mcp/types.js'
import {
  EMBEDDED_CHROME_SERVER_NAME,
  getEmbeddedChromeMcpConfig,
} from '../../chrome/embeddedChrome.js'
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
    return {
      type: 'text',
      value: [
        `MCP-инструментов: ${context.getAppState().mcp?.tools?.length ?? 0}`,
        `Динамические серверы: ${Object.keys(dynamic).join(', ') || 'нет'}`,
        `Chrome CDP: ${process.env.CLAUDE_CODE_CHROME_URL ?? 'http://127.0.0.1:9222'}`,
      ].join('\n'),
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
