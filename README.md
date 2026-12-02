# Switchyard

Switchyard is Sean Gillespie’s independent campaign operations prototype. Review an incoming enterprise request, build a regional creative kit, release one market while another is held, and use pilot evidence to approve a capped budget change. All campaign records and performance figures are synthetic.

## Start in Claude Code

Open this folder in Claude Code and paste the deployment prompt. It covers the connected GitHub account, a dedicated repository, the public Pages build, deployment and live verification. [Deployment prompt](CLAUDE_CODE_PROMPT.md)

For local development, use Node 22.12 or newer.

```sh
npm ci
npm run dev
```

Open http://localhost:5173/switchyard.html. Run `npm run build:pages` for the static GitHub Pages build. The offline preview and unpublished seller reference in the full migration archive are for Sean’s local use.

- [Migration instructions, source map and acceptance checks](HANDOFF.md)
- [90-second interview walkthrough and demo boundaries](SWITCHYARD.md)
- [Local MCP connector](connector/README.md)
- [Original seller project documentation](README.fieldwork.md)
