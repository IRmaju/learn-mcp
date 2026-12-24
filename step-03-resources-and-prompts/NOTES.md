# Step 03: Resources and Prompts

## MCP Server
- Local endpoint: `http://127.0.0.1:8787/mcp`
- Resource template: `note://{id}`
- Resource: `notes`
- Prompt: `summarize_notes` (optional `tag` argument)

## Implementation
- Added a notes resource template and resource reading.
- Added the `summarize_notes` prompt.
- Preserved the existing note tools.
- Added resource-list change notifications after note creation and deletion.

## Testing
Tested locally using MCP Inspector:
- Resource listing: passed.
- Note creation and deletion: passed.
- Resource reading: passed.
- Prompt listing and generation: passed.
- Automated tests: 5/5 passed.
- Typecheck: passed.

## ChatGPT Compatibility
ChatGPT integration has not been tested for this step. Local MCP Inspector was used to verify resources and prompts.

## Screenshots
- `resources.png` — Resources view.
- `prompts.png` — Prompts view.

## Reflections
1. How are MCP resources different from tools?
2. Why are prompts useful in an MCP server?
3. How do resource change notifications help clients?