// AUTO-GENERATED STUB for a private/internal package unavailable on npm.
function __makeStub(): any {
  const fn: any = function (..._args: any[]) { return fn }
  return new Proxy(fn, { get(_t,p){ if(p===Symbol.toPrimitive) return ()=>'' ; if(p==='toString') return ()=>'[stub]'; return fn }, apply(){return fn}, construct(){return {}} })
}
const __stub: any = __makeStub()
export const BROWSER_TOOLS: any = __stub
export const ClaudeForChromeContext: any = __stub
export const Logger: any = __stub
export const PermissionMode: any = __stub
export const createClaudeForChromeMcpServer: any = __stub
export default __stub
