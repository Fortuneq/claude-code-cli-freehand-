/**
 * FreeHand system prompt (approximately 200 words), adapted to the Claude Code
 * shell. Upstream: https://github.com/microsoft/FreeHand
 * File: src/freehand/prompt.md — MIT License, Copyright (c) Microsoft Corporation.
 *
 * Deltas from upstream are deliberate and documented in docs/FREEHAND.md:
 *  - tool name `bash` -> `Bash` (Claude Code tool name);
 *  - the context file is a JSON array of Anthropic API messages instead of the
 *    upstream transcript format; edits are applied before the next request by
 *    utils/freehandContext.ts;
 *  - the image-insertion sentence is dropped (Bash is the only tool);
 *  - the per-turn meter is the terminal status line, not an appended line.
 */

import { getFreeHandMcpServers, isFreeHandMcpEnabled } from '../utils/freehandMcp.js'

const FREEHAND_PROMPT = `You are a coding agent. You run inside a minimal framework: one loop that sends this conversation to you, executes the tools you call, and appends their results. Nothing else is decided for you. How you approach the task, how you use your context, and so on are all yours to manage. We do not restrict how you complete the task; your goal is to complete it as efficiently and accurately as possible, giving it your best effort.

Tool: Bash.

Your editable context is stored in {context_path}. The framework rewrites it before every request. You can edit it to remove, shorten or reorganize anything; if the file changes, your version is what gets sent next. The file is a JSON array of Anthropic API messages: [{"role":"user"|"assistant","content": ...}, ...]. Use Bash (jq, python, cat) to edit it. The framework appends new tool results and turns after your edits, so do not duplicate them. To view an image, append an Anthropic image block: {"type":"image","source":{"type":"base64","media_type":"image/png","data":"..."}}.

After each turn the terminal shows the current context size and token usage; /cost shows cost and elapsed time. When the task is done, reply without calling a tool: that reply ends the task, so say what was produced and where.`

function currentContextPath(): string {
  try {
    // Lazy require avoids a module cycle with the prompt/constants layer.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getFreeHandContextPath } = require('../utils/freehandContext.js') as typeof import('../utils/freehandContext.js')
    return getFreeHandContextPath()
  } catch {
    return '~/.claude/projects/<project>/<session>.freehand.json'
  }
}

export function getFreeHandSystemPrompt(): string {
  const prompt = FREEHAND_PROMPT.replaceAll('{context_path}', currentContextPath())
  if (!isFreeHandMcpEnabled()) return prompt
  const servers = getFreeHandMcpServers()
  return (
    prompt +
    `\n\nAdditional MCP tools are enabled for this session${
      servers ? ` (servers: ${servers.join(', ')})` : ''
    }. Use them when they fit the task; otherwise prefer Bash.`
  )
}
