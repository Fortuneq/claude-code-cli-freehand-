// AUTO-GENERATED STUB — this module is missing from the source dump.
// Replace with the real implementation when available.
function __makeStub(): any {
  const fn: any = function (..._args: any[]) { return fn }
  return new Proxy(fn, {
    get(_t, p) {
      if (p === Symbol.toPrimitive) return () => ''
      if (p === 'toString') return () => '[stub]'
      return fn
    },
    apply() { return fn },
    construct() { return {} },
  })
}
const __stub: any = __makeStub()

export const AgentMcpServerInfo: any = __stub
export const ClaudeAIServerInfo: any = __stub
export const HTTPServerInfo: any = __stub
export const MCPViewState: any = __stub
export const SSEServerInfo: any = __stub
export const ServerInfo: any = __stub
export const StdioServerInfo: any = __stub
export default __stub
