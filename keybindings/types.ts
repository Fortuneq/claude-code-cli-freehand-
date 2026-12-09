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

export const Chord: any = __stub
export const KeybindingAction: any = __stub
export const KeybindingBlock: any = __stub
export const KeybindingContextName: any = __stub
export const ParsedBinding: any = __stub
export const ParsedKeystroke: any = __stub
export default __stub
