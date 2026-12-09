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

export const SDKControlCancelRequest: any = __stub
export const SDKControlInitializeRequest: any = __stub
export const SDKControlInitializeResponse: any = __stub
export const SDKControlMcpSetServersResponse: any = __stub
export const SDKControlPermissionRequest: any = __stub
export const SDKControlReloadPluginsResponse: any = __stub
export const SDKControlRequest: any = __stub
export const SDKControlRequestInner: any = __stub
export const SDKControlResponse: any = __stub
export const SDKPartialAssistantMessage: any = __stub
export const StdinMessage: any = __stub
export const StdoutMessage: any = __stub
export default __stub
