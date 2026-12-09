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

export const AgentToolProgress: any = __stub
export const BashProgress: any = __stub
export const MCPProgress: any = __stub
export const PowerShellProgress: any = __stub
export const Progress: any = __stub
export const REPLToolProgress: any = __stub
export const SdkWorkflowProgress: any = __stub
export const ShellProgress: any = __stub
export const SkillToolProgress: any = __stub
export const TaskOutputProgress: any = __stub
export const ToolProgressData: any = __stub
export const WebSearchProgress: any = __stub
export default __stub
