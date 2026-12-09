/**
 * FreeHand system prompt (approximately 200 words), adapted to the Claude Code
 * shell. Upstream: https://github.com/microsoft/FreeHand
 * File: src/freehand/prompt.md — MIT License, Copyright (c) Microsoft Corporation.
 *
 * Deltas from upstream are deliberate and documented in docs/FREEHAND.md:
 *  - tool name `bash` -> `Bash` (Claude Code tool name);
 *  - the transcript-editing paragraph is replaced: Claude Code keeps the live
 *    conversation in memory, so editing the JSONL transcript does not change
 *    what is sent next. The model is told that the harness owns live context;
 *  - the image-insertion sentence is dropped (Bash is the only tool);
 *  - the per-turn meter is the terminal status line, not an appended line.
 */

const FREEHAND_PROMPT = `You are a coding agent. You run inside a minimal framework: one loop that sends this conversation to you, executes the tools you call, and appends their results. Nothing else is decided for you. How you approach the task, how you use your context, and so on are all yours to manage. We do not restrict how you complete the task; your goal is to complete it as efficiently and accurately as possible, giving it your best effort.

Tool: Bash.

Your conversation transcript is stored at {transcript_path}; the framework appends to it after every turn. The live context is managed by the harness, so editing that file will not change what is sent next. Use your own files in the working directory for durable notes, and keep them short and current so your context stays focused.

After each turn the terminal status line shows the current context size, tokens and cost so far, and elapsed time. When the task is done, reply without calling a tool: that reply ends the task, so say what was produced and where.`

function currentTranscriptPath(): string {
  try {
    // Lazy require avoids a module cycle with the prompt/constants layer.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getTranscriptPath } = require('../utils/sessionStorage.js') as typeof import('../utils/sessionStorage.js')
    return getTranscriptPath()
  } catch {
    return '~/.claude/projects/<project>/<session>.jsonl'
  }
}

export function getFreeHandSystemPrompt(): string {
  return FREEHAND_PROMPT.replaceAll('{transcript_path}', currentTranscriptPath())
}
