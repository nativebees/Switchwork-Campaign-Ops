import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import type { Campaign } from '../src/campaign/types';
import { getReadiness } from '../src/campaign/readiness';

const { values } = parseArgs({
  options: {
    snapshot: { type: 'string' },
    'studio-url': { type: 'string' },
  },
});
if (!values.snapshot) throw new Error('Pass --snapshot followed by your exported campaign JSON file.');
// The server operator selects one file at startup. MCP clients can select its
// campaign ID but cannot redirect the server to another path.
const input: unknown = JSON.parse(await readFile(values.snapshot, 'utf8'));
const snapshotShape = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  revision: z.int().nonnegative(),
  stage: z.string(),
  claimApproved: z.boolean(),
  claim: z.string(),
  brief: z.object({ requestedLaunch: z.string() }),
  markets: z.array(
    z.object({
      region: z.enum(['US', 'DE']),
      flightUTC: z.string(),
      language: z.string(),
      timezone: z.string(),
      reviewer: z.string(),
      cmsAsset: z.string(),
      approved: z.boolean(),
      held: z.boolean(),
      routed: z.boolean(),
      releasedRevision: z.int().nonnegative().optional(),
    }),
  ),
  assets: z.array(z.object({ id: z.string(), status: z.enum(['Draft', 'Approved', 'Needs review']), revision: z.int().nonnegative() })),
  receipts: z.array(z.object({ id: z.string(), channel: z.string(), revision: z.int().nonnegative() })),
});
if (!snapshotShape.safeParse(input).success)
  throw new Error('Expected a Switchyard campaign snapshot. Export the campaign again from the workspace.');
const campaign = input as Campaign;
const readiness = getReadiness(campaign);
let studioUrl: string | undefined;
if (values['studio-url']) {
  const url = new URL(values['studio-url']);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new Error('Use an HTTP(S) studio URL without embedded credentials.');
  url.hash = `/campaign/studio/${encodeURIComponent(campaign.id)}`;
  studioUrl = url.href;
}
const server = new McpServer({ name: 'Switchyard · Campaign readiness', version: '0.1.0' });
const uri = 'ui://switchyard/readiness.html';
registerAppTool(
  server,
  'get_campaign_readiness',
  {
    title: 'Get campaign readiness',
    description: `Read launch decisions for the locally exported ${campaign.id} snapshot.`,
    inputSchema: z.object({ campaignId: z.string().min(1) }),
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: uri } },
  },
  async ({ campaignId }) => {
    if (campaignId !== campaign.id)
      return { isError: true, content: [{ type: 'text', text: `Select the loaded campaign ID ${campaign.id}.` }] };
    const lines = readiness.markets.map((m) => [m.region, m.status, m.blocker, m.nextAction, m.owner].filter(Boolean).join(' · '));
    return {
      structuredContent: { ...readiness, ...(studioUrl ? { studioUrl } : {}) },
      content: [{ type: 'text', text: [`${readiness.campaignName} · exported revision ${readiness.revision}`, ...lines].join('\n') }],
    };
  },
);
registerAppResource(server, 'Regional readiness', uri, { mimeType: RESOURCE_MIME_TYPE }, async () => ({
  contents: [{ uri, mimeType: RESOURCE_MIME_TYPE, text: await readFile(new URL('./readiness.html', import.meta.url), 'utf8') }],
}));
await server.connect(new StdioServerTransport());
