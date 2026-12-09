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

export const AnyZodRawShape: any = __stub
export const EffortLevel: any = __stub
export const ForkSessionOptions: any = __stub
export const ForkSessionResult: any = __stub
export const GetSessionInfoOptions: any = __stub
export const GetSessionMessagesOptions: any = __stub
export const InferShape: any = __stub
export const InternalOptions: any = __stub
export const InternalQuery: any = __stub
export const ListSessionsOptions: any = __stub
export const McpSdkServerConfigWithInstance: any = __stub
export const Options: any = __stub
export const Query: any = __stub
export const SDKSession: any = __stub
export const SDKSessionOptions: any = __stub
export const SdkMcpToolDefinition: any = __stub
export const SessionMessage: any = __stub
export const SessionMutationOptions: any = __stub
export default __stub
