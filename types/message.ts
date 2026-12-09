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

export const AssistantMessage: any = __stub
export const AttachmentMessage: any = __stub
export const AttachmentMessageType: any = __stub
export const CollapsedReadSearchGroup: any = __stub
export const CollapsedReadSearchGroupType: any = __stub
export const CollapsibleMessage: any = __stub
export const CompactMetadata: any = __stub
export const GroupedToolUseMessage: any = __stub
export const GroupedToolUseMessageType: any = __stub
export const HookResultMessage: any = __stub
export const Message: any = __stub
export const MessageOrigin: any = __stub
export const MessageType: any = __stub
export const NormalizedAssistantMessage: any = __stub
export const NormalizedMessage: any = __stub
export const NormalizedUserMessage: any = __stub
export const PartialCompactDirection: any = __stub
export const ProgressMessage: any = __stub
export const ProgressMessageType: any = __stub
export const RenderableMessage: any = __stub
export const RequestStartEvent: any = __stub
export const StopHookInfo: any = __stub
export const StreamEvent: any = __stub
export const SystemAPIErrorMessage: any = __stub
export const SystemAgentsKilledMessage: any = __stub
export const SystemApiMetricsMessage: any = __stub
export const SystemAwaySummaryMessage: any = __stub
export const SystemBridgeStatusMessage: any = __stub
export const SystemCompactBoundaryMessage: any = __stub
export const SystemFileSnapshotMessage: any = __stub
export const SystemInformationalMessage: any = __stub
export const SystemLocalCommandMessage: any = __stub
export const SystemMemorySavedMessage: any = __stub
export const SystemMessage: any = __stub
export const SystemMessageLevel: any = __stub
export const SystemMicrocompactBoundaryMessage: any = __stub
export const SystemPermissionRetryMessage: any = __stub
export const SystemScheduledTaskFireMessage: any = __stub
export const SystemStopHookSummaryMessage: any = __stub
export const SystemThinkingMessage: any = __stub
export const SystemTurnDurationMessage: any = __stub
export const TombstoneMessage: any = __stub
export const ToolUseSummaryMessage: any = __stub
export const UserMessage: any = __stub
export default __stub
