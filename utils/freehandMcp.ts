/**
 * Session-scoped MCP opt-in for FreeHand.
 *
 * FreeHand is Bash-only by default: MCP tool schemas never reach the model.
 * `/freehand-mcp on` (or `/chrome-mcp`) flips this flag for the session; the
 * next turn's tool pool then includes the configured MCP tools. `/freehand-mcp
 * off` removes them from the next request again.
 *
 * Optionally restrict to a set of MCP server names, e.g.
 * `/freehand-mcp on chrome-mcp,browser-use`.
 */
import { isEnvTruthy } from './envUtils.js'

let enabled = false
let explicitlyDisabled = false
let servers: string[] | null = null

export function isFreeHandMcpEnabled(): boolean {
  if (explicitlyDisabled) return false
  return enabled || isEnvTruthy(process.env.CLAUDE_CODE_FREEHAND_MCP)
}

export function setFreeHandMcpEnabled(value: boolean): void {
  explicitlyDisabled = !value
  enabled = value
}

export function getFreeHandMcpServers(): string[] | null {
  if (servers) return servers
  const raw = process.env.CLAUDE_CODE_FREEHAND_MCP_SERVERS
  if (!raw) return null
  const parsed = raw.split(/[\s,]+/).map(s => s.trim()).filter(Boolean)
  return parsed.length > 0 ? parsed : null
}

export function setFreeHandMcpServers(value: string[] | null): void {
  const cleaned = (value ?? []).map(s => s.trim()).filter(Boolean)
  servers = cleaned.length > 0 ? cleaned : null
}

/** MCP tools are named `mcp__<server>__<tool>`; a bare server name allows all of them. */
export function isFreeHandMcpToolAllowed(toolName: string): boolean {
  if (!servers) return true
  return servers.some(server => toolName.startsWith(`mcp__${server}__`))
}
