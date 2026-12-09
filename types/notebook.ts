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

export const NotebookCell: any = __stub
export const NotebookCellOutput: any = __stub
export const NotebookCellSource: any = __stub
export const NotebookCellSourceOutput: any = __stub
export const NotebookCellType: any = __stub
export const NotebookContent: any = __stub
export const NotebookOutputImage: any = __stub
export default __stub
