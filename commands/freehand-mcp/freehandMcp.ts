import type { LocalCommandCall } from '../../types/command.js'
import { isFreeHandMode } from '../../utils/harnessMode.js'
import {
  getFreeHandMcpServers,
  isFreeHandMcpEnabled,
  setFreeHandMcpEnabled,
  setFreeHandMcpServers,
} from '../../utils/freehandMcp.js'

const HELP = [
  'FreeHand MCP:',
  '  /freehand-mcp            — статус',
  '  /freehand-mcp on         — включить все MCP-инструменты на эту сессию',
  '  /freehand-mcp off        — выключить и убрать их из контекста',
  '  /freehand-mcp on chrome-mcp,browser-use — только указанные серверы',
  '  /freehand-mcp toggle     — переключить',
].join('\n')

export const call: LocalCommandCall = async (args, context) => {
  if (!isFreeHandMode()) {
    return {
      type: 'text',
      value: 'Команда доступна только в FreeHand-режиме (--harness freehand).',
    }
  }

  const value = args.trim().toLowerCase()
  const state = context.getAppState()
  const mcpTools = state.mcp?.tools ?? []

  const status = () => {
    const list = getFreeHandMcpServers()
    return [
      `FreeHand MCP: ${isFreeHandMcpEnabled() ? 'on' : 'off'}`,
      `Серверы: ${list ? list.join(', ') : 'все'}`,
      `MCP-инструментов доступно: ${mcpTools.length}`,
      isFreeHandMcpEnabled()
        ? 'Инструменты появятся в следующем запросе.'
        : 'MCP-инструменты в контекст не попадают.',
    ].join('\n')
  }

  if (!value || value === 'status') {
    return { type: 'text', value: status() }
  }
  if (value === 'off') {
    setFreeHandMcpEnabled(false)
    setFreeHandMcpServers(null)
    return { type: 'text', value: 'FreeHand MCP выключен; инструменты убраны из контекста.' }
  }
  if (value === 'on') {
    setFreeHandMcpEnabled(true)
    setFreeHandMcpServers(null)
    return { type: 'text', value: status() }
  }
  if (value === 'toggle') {
    setFreeHandMcpEnabled(!isFreeHandMcpEnabled())
    return { type: 'text', value: status() }
  }
  if (value.startsWith('on ')) {
    setFreeHandMcpServers(value.slice(3).split(/[\s,]+/))
    setFreeHandMcpEnabled(true)
    return { type: 'text', value: status() }
  }
  return { type: 'text', value: HELP }
}
