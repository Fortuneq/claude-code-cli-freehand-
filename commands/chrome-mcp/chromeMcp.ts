import { spawnSync } from 'child_process'
import type { LocalCommandCall } from '../../types/command.js'
import type { ScopedMcpServerConfig } from '../../services/mcp/types.js'
import { isFreeHandMode } from '../../utils/harnessMode.js'
import {
  setFreeHandMcpEnabled,
  setFreeHandMcpServers,
} from '../../utils/freehandMcp.js'

const CHROME_MCP_NAME = 'chrome-mcp'
const BROWSER_USE_NAME = 'browser-use'
const CHROME_MCP_URL =
  process.env.CHROME_MCP_URL ?? 'http://127.0.0.1:12306/mcp'

function commandExists(cmd: string): boolean {
  return spawnSync(cmd, ['--version'], { stdio: 'ignore', timeout: 3000 })
    .error === undefined
}

const HELP = [
  'Chrome MCP:',
  '  /chrome-mcp            — подключить mcp-chrome (HTTP) и включить MCP',
  '  /chrome-mcp browser-use — подключить browser-use (stdio) и включить MCP',
  '  /chrome-mcp off        — отключить MCP для FreeHand',
  '  /chrome-mcp status     — статус',
  '',
  'mcp-chrome:',
  '  1) расширение из github.com/hangwin/mcp-chrome/releases → Load unpacked',
  '  2) npm i -g mcp-chrome-bridge && mcp-chrome-bridge register',
  '  3) /chrome-mcp',
  '',
  'browser-use:',
  '  1) uv tool install browser-use && browser-use skill install',
  '  2) chrome://inspect/#remote-debugging → включить галочку',
  '  3) /chrome-mcp browser-use',
].join('\n')

export const call: LocalCommandCall = async (args, context) => {
  if (!isFreeHandMode()) {
    return {
      type: 'text',
      value:
        'В штатном харнесе MCP уже доступен: добавьте сервер через `mcp add`. /chrome-mcp нужен для FreeHand.',
    }
  }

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
        `MCP в FreeHand: ${context.getAppState().mcp?.tools?.length ?? 0} инструментов`,
        `Динамические серверы: ${Object.keys(dynamic).join(', ') || 'нет'}`,
        `mcp-chrome URL: ${CHROME_MCP_URL}`,
      ].join('\n'),
    }
  }

  const useBrowserUse = value.includes('browser')
  if (useBrowserUse && !commandExists('uvx')) {
    return {
      type: 'text',
      value:
        'uvx не найден. Установите uv (https://docs.astral.sh/uv/), затем:\n' +
        '  uv tool install browser-use\n  browser-use skill install\n' +
        '  /chrome-mcp browser-use',
    }
  }

  const name = useBrowserUse ? BROWSER_USE_NAME : CHROME_MCP_NAME
  const config: ScopedMcpServerConfig = useBrowserUse
    ? {
        type: 'stdio',
        command: 'uvx',
        args: ['browser-use', '--cli-mcp'],
        scope: 'dynamic',
      }
    : {
        type: 'http',
        url: CHROME_MCP_URL,
        scope: 'dynamic',
      }

  if (!context.onChangeDynamicMcpConfig) {
    return {
      type: 'text',
      value:
        'Динамическое подключение MCP в этом режиме недоступно. Добавьте сервер и перезапустите сессию:\n' +
        (useBrowserUse
          ? '  ./dist/claude-freehand mcp add -s user browser-use -- uvx browser-use --cli-mcp'
          : `  ./dist/claude-freehand mcp add -s user --transport http chrome-mcp ${CHROME_MCP_URL}`),
    }
  }

  const existing = context.options.dynamicMcpConfig ?? {}
  context.onChangeDynamicMcpConfig({ ...existing, [name]: config })
  setFreeHandMcpServers([name])
  setFreeHandMcpEnabled(true)

  return {
    type: 'text',
    value:
      `Подключаю ${name} (${useBrowserUse ? 'browser-use stdio' : `HTTP ${CHROME_MCP_URL}`}) и включаю MCP.\n` +
      'Инструменты появятся в следующем запросе. Если сервер не поднялся — проверьте расширение/bridge или `browser-use --doctor`.',
  }
}
