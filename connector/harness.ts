import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import { seedCampaigns } from '../src/campaign/model';
import { getReadiness, approveClaim } from '../src/campaign/readiness';
import type { Campaign } from '../src/campaign/types';

const { values } = parseArgs({ options: { snapshot: { type: 'string' } } });
const first = seedCampaigns()[0];
const cases: Campaign[] = values.snapshot ? [JSON.parse(await readFile(values.snapshot, 'utf8'))] : [first, approveClaim(first)];
const dir = await mkdtemp(join(tmpdir(), 'switchyard-readiness-'));
try {
  for (const campaign of cases) {
    const path = join(dir, 'export.json');
    const original = JSON.stringify(campaign);
    await writeFile(path, original);
    const base = 'http://127.0.0.1:5173/';
    const client = new Client({ name: 'Switchyard local protocol harness', version: '0.1.0' });
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL('./server.mjs', import.meta.url)), '--snapshot', path, '--studio-url', base],
    });
    try {
      await client.connect(transport);
      const { tools } = await client.listTools();
      assert.equal(tools.length, 1);
      const [tool] = tools;
      assert.equal(tool.name, 'get_campaign_readiness');
      assert.equal(tool.annotations?.readOnlyHint, true);
      const linked = (tool._meta?.ui as { resourceUri?: string })?.resourceUri;
      const { resources } = await client.listResources();
      assert.equal(resources.length, 1);
      assert.equal(resources[0].uri, linked);
      assert.equal(resources[0].mimeType, RESOURCE_MIME_TYPE);
      const result = await client.callTool({ name: tool.name, arguments: { campaignId: campaign.id } });
      assert.ok(!result.isError);
      assert.deepEqual(result.structuredContent, {
        ...getReadiness(campaign),
        studioUrl: `${base}#/campaign/studio/${encodeURIComponent(campaign.id)}`,
      });
      assert.match((result.content[0] as { text: string }).text, new RegExp(`revision ${campaign.revision}`));
      const invalid = await client.callTool({ name: tool.name, arguments: { campaignId: 'missing-campaign' } });
      assert.equal(invalid.isError, true);
      const resource = await client.readResource({ uri: resources[0].uri });
      const [html] = resource.contents;
      assert.equal(html.mimeType, RESOURCE_MIME_TYPE);
      assert.ok('text' in html && typeof html.text === 'string');
      assert.match(html.text as string, /<section id="markets"/);
      assert.match(html.text as string, /ui\/notifications\/tool-result/);
      assert.doesNotMatch(html.text as string, /<script\s+src=/);
      assert.equal(await readFile(path, 'utf8'), original);
      console.log(
        `PASS ${campaign.id} r${campaign.revision} · ${getReadiness(campaign)
          .markets.map((m) => `${m.region} ${m.status}`)
          .join(' / ')} · tool, handoff, inline resource and read-only snapshot`,
      );
    } finally {
      await client.close();
    }
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
