# Switchyard readiness connector

The local stdio server exposes one read-only tool, `get_campaign_readiness`, for a single exported campaign. It calls the same `getReadiness` selector as Launch review. The result includes the exported revision, each market's owner and release status, open dependencies, and next actions. Browser edits require a fresh export and a server restart.

## Exercise the local adapter

From the project root, run the protocol harness with Node 22.12 or newer.

```sh
cd connector
npm ci
npm test
```

The harness serializes two revisions of the browser's seeded campaign, starts a real stdio server for each file, negotiates MCP, lists the tool and resource, invokes the tool, and checks its response against the browser selector. It also reads the bundled inline resource, checks an unknown ID, and verifies the snapshot was kept intact. To test a file from the running studio, export the selected campaign snapshot and supply its downloaded path.

```sh
npm test -- --snapshot /absolute/path/to/exported-campaign.json
```

A local MCP client can launch the built server with these arguments from the `connector` directory. The server waits for its client on stdin.

```sh
node dist/server.mjs --snapshot /absolute/path/to/exported-campaign.json --studio-url http://localhost:5173/
```

Set `--studio-url` to the web app's running base URL, including any hosting subdirectory. The server adds the selected campaign's studio route. A host that advertises `openLinks` gets an **Open campaign studio** control. Omit the argument to use the snapshot card alone.

`registerAppTool` links the tool to `ui://switchyard/readiness.html` via `_meta.ui.resourceUri`. `registerAppResource` serves bundled HTML with the MCP Apps resource MIME type. Inside the card the official `App` SDK receives tool results and requests navigation through the host. The tool's text summary is also available to ordinary MCP clients. This prototype has been designed for local protocol testing. A Claude workspace installation and live campaign writeback are outside the implementation. [Official MCP Apps quickstart](https://apps.extensions.modelcontextprotocol.io/api/documents/quickstart.html)
