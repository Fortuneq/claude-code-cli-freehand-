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

export const DEFAULT_UPLOAD_CONCURRENCY: any = __stub
export const FILE_COUNT_LIMIT: any = __stub
export const FailedPersistence: any = __stub
export const FilesPersistedEventData: any = __stub
export const OUTPUTS_SUBDIR: any = __stub
export const PersistedFile: any = __stub
export const TurnStartTime: any = __stub
export default __stub
