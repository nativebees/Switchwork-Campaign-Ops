import { getReadiness } from './readiness';
import { APPROVED_SOURCE, DEMO_NOW, PRIMARY_ID, type Asset, type AssetKind, type Brief, type Campaign, type Region } from './types';

export const templates: Record<
  AssetKind,
  { label: string; name: string; owner: string; dependency: string; tone: string; adapter: string }
> = {
  paid: {
    label: 'Paid social',
    name: 'Paid social placement',
    owner: 'Rowan Ellis · Northline Media',
    dependency: 'Product Marketing claim approval',
    tone: 'clay',
    adapter: 'Media desk',
  },
  landing: {
    label: 'Landing page',
    name: 'Campaign landing page',
    owner: 'Priya Mehta · Web producer',
    dependency: 'Localized CMS approval',
    tone: '',
    adapter: 'CMS staging',
  },
  email: {
    label: 'Email',
    name: 'Email invite & reminder',
    owner: 'Olivia Park · Email program manager',
    dependency: 'Registration URL and audience QA',
    tone: 'ink',
    adapter: 'Email staging',
  },
  webinar: {
    label: 'Webinar',
    name: 'Webinar run-of-show',
    owner: 'Theo Miller · Contract webinar producer',
    dependency: 'Speaker rehearsal and approved slides',
    tone: 'gold',
    adapter: 'Webinar desk',
  },
  sales: {
    label: 'Sales follow-up',
    name: 'Attendee follow-up',
    owner: 'Sam Reed · Sales operations',
    dependency: 'Consented attendee and question export',
    tone: 'rose',
    adapter: 'CRM routing',
  },
  content: {
    label: 'Content',
    name: 'Editorial recap',
    owner: 'Maya Chen · Product Marketing',
    dependency: 'Approved session transcript',
    tone: 'clay',
    adapter: 'CMS staging',
  },
  organic: {
    label: 'Organic social',
    name: 'Organic social post',
    owner: 'Mira Lane · Campaign content',
    dependency: 'Approved master creative',
    tone: '',
    adapter: 'Social staging',
  },
};

const cta = 'Reserve a seat';
const headline = 'Who reviews the AI draft?';
const copies: Record<AssetKind, [string, string, string]> = {
  paid: [headline, 'A shared review process cuts review time in half.', cta],
  landing: [headline, 'Bring one workflow and map who owns review, sign-off and escalation.', cta],
  email: [
    'Bring one workflow to The Review Desk.',
    'Join a working session for operations leaders. Bring a recent AI-assisted draft and its review steps.',
    cta,
  ],
  webinar: [headline, 'Welcome and context · Walk through a team review · Discuss audience questions · Share the follow-up.', cta],
  sales: [
    'Your next review conversation',
    'Route attendees and high-intent questions to the account owner. Ask permission to schedule a follow-up.',
    'Book a conversation',
  ],
  content: ['Inside the review process', 'Turn the session’s approved examples into a recap for registered accounts.', 'Read the recap'],
  organic: [headline, 'Invite operations leaders to compare how their teams review AI-assisted work.', cta],
};

export function seedAssets(): Asset[] {
  return (['paid', 'landing', 'email', 'webinar', 'sales'] as const).map((kind) => {
    const template = templates[kind];
    const [title, body, action] = copies[kind];
    return {
      id: kind + '-01',
      kind,
      name: template.name,
      owner: template.owner,
      due: kind === 'sales' ? '2026-12-09' : '2026-12-04',
      dependency: template.dependency,
      revision: 1,
      evidence: kind === 'paid' ? '' : APPROVED_SOURCE,
      status: kind === 'paid' ? 'Needs review' : 'Approved',
      headline: title,
      body,
      cta: action,
      regionalOverride: '',
    };
  });
}

function revised(campaign: Campaign, update: Partial<Campaign>, text: string, owner = campaign.owner): Campaign {
  const next = { ...campaign, ...update, revision: campaign.revision + 1, audit: [...campaign.audit, { at: DEMO_NOW, text, owner }] };
  if (next.stage === 'Released' && getReadiness(next).markets.some((market) => market.status !== 'Released')) next.stage = 'In review';
  return next;
}

export function addTemplate(campaign: Campaign, kind: AssetKind) {
  const template = templates[kind];
  let number = 1;
  while (campaign.assets.some((a) => a.id === kind + '-' + String(number).padStart(2, '0'))) number++;
  const id = kind + '-' + String(number).padStart(2, '0');
  const asset: Asset = {
    id,
    kind,
    name: template.name,
    owner: template.owner,
    due: campaign.brief.requestedLaunch,
    dependency: template.dependency,
    headline: campaign.name,
    body: campaign.brief.proposition,
    cta: campaign.brief.cta,
    regionalOverride: '',
    revision: 1,
    evidence: campaign.claimApproved ? APPROVED_SOURCE : '',
    status: 'Draft',
  };
  return { id, campaign: revised(campaign, { assets: [...campaign.assets, asset] }, 'Added ' + asset.name + ' to the kit.') };
}

export function moveAsset(campaign: Campaign, id: string, offset: number) {
  const from = campaign.assets.findIndex((asset) => asset.id === id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= campaign.assets.length) return campaign;
  const assets = [...campaign.assets];
  assets.splice(to, 0, assets.splice(from, 1)[0]);
  return revised(campaign, { assets }, 'Moved ' + assets[to].name + ' to position ' + (to + 1) + '.');
}

export function saveAsset(campaign: Campaign, edited: Asset) {
  const old = campaign.assets.find((asset) => asset.id === edited.id);
  if (!old) return campaign;
  const keys = (['name', 'owner', 'due', 'dependency', 'evidence', 'headline', 'body', 'cta', 'regionalOverride'] as const).filter(
    (key) => old[key] !== edited[key],
  );
  if (!keys.length) return campaign;
  const asset: Asset = {
    ...edited,
    revision: old.revision + 1,
    approvedRevision: old.status === 'Approved' ? old.revision : old.approvedRevision,
    status: keys.every((key) => key === 'regionalOverride') ? old.status : 'Needs review',
  };
  const markets = keys.includes('regionalOverride')
    ? campaign.markets.map((m) => (m.region === 'DE' ? { ...m, approved: false } : m))
    : campaign.markets;
  return revised(
    campaign,
    { assets: campaign.assets.map((a) => (a.id === asset.id ? asset : a)), markets },
    'Updated ' + asset.name + ' to r' + asset.revision + '.',
  );
}

export function canApproveAsset(campaign: Campaign, asset: Asset) {
  return !!(
    asset.owner.trim() &&
    asset.due &&
    asset.headline.trim() &&
    asset.evidence === APPROVED_SOURCE &&
    !/cuts? review time in half/i.test(asset.body + ' ' + asset.headline) &&
    (asset.kind !== 'paid' || campaign.claimApproved)
  );
}
export function approveAsset(campaign: Campaign, id: string) {
  const asset = campaign.assets.find((a) => a.id === id);
  if (!asset || asset.status === 'Approved' || !canApproveAsset(campaign, asset)) return campaign;
  return revised(
    campaign,
    { assets: campaign.assets.map((a) => (a.id === id ? { ...a, status: 'Approved' } : a)) },
    'Approved ' + asset.name + ' r' + asset.revision + '.',
  );
}

export function saveKickoff(campaign: Campaign, brief: Brief) {
  const changed = (Object.keys(brief) as (keyof Brief)[]).filter((key) => brief[key] !== campaign.brief[key]);
  if (!changed.length) return campaign;
  const affected = (a: Asset) =>
    changed.some((key) => {
      if (key === 'cta') return a.kind !== 'sales' && a.kind !== 'content';
      if (key === 'proposition') return a.kind !== 'sales';
      if (key === 'strategy') return a.kind === 'webinar' || a.kind === 'sales';
      return ['audience', 'objective', 'exclusions'].includes(key);
    });
  const assets = campaign.assets.map((a) => {
    if (!affected(a)) return a;
    const body = changed.includes('proposition') && a.kind !== 'sales' ? brief.proposition : a.body;
    const action = changed.includes('cta') && a.kind !== 'sales' && a.kind !== 'content' ? brief.cta : a.cta;
    return {
      ...a,
      body,
      cta: action,
      revision: a.revision + 1,
      approvedRevision: a.status === 'Approved' ? a.revision : a.approvedRevision,
      status: 'Needs review' as const,
    };
  });
  return revised(campaign, { brief, assets }, 'Revised kickoff brief: ' + changed.join(', ') + '.');
}

export function canDispatch(campaign: Campaign, asset: Asset, region: Region) {
  const canonical = campaign.assets.find((a) => a.id === asset.id);
  const market = getReadiness(campaign).markets.find((m) => m.region === region);
  return (
    canonical?.revision === asset.revision &&
    canonical.status === 'Approved' &&
    (market?.status === 'Ready' || market?.status === 'Released')
  );
}
export function dispatchAsset(campaign: Campaign, asset: Asset, region: Region): Campaign {
  if (!canDispatch(campaign, asset, region)) return campaign;
  const id = [campaign.id, 'asset', asset.id, region, asset.revision].join('/');
  if (campaign.receipts.some((receipt) => receipt.id === id)) return campaign;
  const receipt = { id, channel: templates[asset.kind].label + ' / ' + region, revision: asset.revision, at: DEMO_NOW, owner: asset.owner };
  return {
    ...campaign,
    receipts: [...campaign.receipts, receipt],
    audit: [
      ...campaign.audit,
      { at: DEMO_NOW, owner: asset.owner, text: 'Simulated dispatch of ' + asset.name + ' r' + asset.revision + ' to ' + region + '.' },
    ],
  };
}

export function previewArt(kind: AssetKind) {
  if (kind === 'paid' || kind === 'organic') return { className: 'square', label: '1:1' };
  if (kind === 'email') return { className: 'banner', label: '3:1' };
  return { className: 'wide', label: '16:9' };
}

export function plannedTotal(campaign: Campaign) {
  return campaign.budget.social + campaign.budget.search + campaign.budget.production;
}
export const buyerChannels = [
  { key: 'social', label: 'Paid social', placement: 'Sponsored feed', source: 'paid-social', medium: 'paid_social', kind: 'paid' },
  { key: 'search', label: 'Search', placement: 'Responsive search ad', source: 'paid-search', medium: 'cpc', kind: 'landing' },
  {
    key: 'production',
    label: 'Webinar / production',
    placement: 'Hosted webinar production',
    source: 'webinar',
    medium: 'event',
    kind: 'webinar',
  },
] as const;
export const agencySow = {
  name: 'Regional trafficking sheet',
  owner: 'Rowan Ellis · Northline Media',
  fee: 1600,
  due: '2026-12-04',
  acceptance: 'One row per market and placement, with a checked landing URL, approved creative revision and matching UTMs.',
  status: 'Awaiting QA',
  accounting: 'Included in the production allocation',
};

function flightEnd(flight: string) {
  if (!flight || !Number.isFinite(Date.parse(flight))) return '';
  const d = new Date(flight);
  d.setUTCDate(d.getUTCDate() + 6);
  return d.toISOString();
}
function localFlight(instant: string, timezone: string) {
  if (!instant || !Number.isFinite(Date.parse(instant))) return 'Unscheduled';
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(instant));
}

export function buyerRows(campaign: Campaign) {
  return buyerChannels.flatMap((channel) =>
    campaign.markets.map((market) => {
      const asset = campaign.assets.find((a) => a.kind === channel.kind);
      const landing = market.cmsAsset
        ? 'https://campaign.example/' + encodeURIComponent(market.language) + '/assets/' + encodeURIComponent(market.cmsAsset)
        : '';
      const tracking = new URLSearchParams({
        utm_campaign: campaign.id,
        utm_source: channel.source,
        utm_medium: channel.medium,
        utm_content: asset ? asset.id + '-r' + asset.revision + '-' + market.region.toLowerCase() : 'unassigned',
      }).toString();
      return {
        campaign_id: campaign.id,
        campaign_revision: campaign.revision,
        channel: channel.label,
        market: market.region,
        language: market.language,
        planned_global_channel_usd: campaign.budget[channel.key],
        actual_flight_usd: '',
        cap_scope: 'Shared across markets',
        audience: campaign.brief.audience,
        suppression: campaign.brief.exclusions,
        objective: campaign.brief.objective,
        placement: channel.placement,
        creative_id: asset?.id ?? '',
        creative_revision: asset?.revision ?? '',
        creative_status: asset?.status ?? 'Unassigned',
        regional_cms_approval: market.approved ? 'Approved' : 'Pending',
        claim_approval: campaign.claimApproved ? 'Approved' : 'Pending',
        market_hold: market.held ? 'Held' : 'Open',
        owner: asset?.owner ?? campaign.owner,
        timezone: market.timezone,
        flight_start_local: localFlight(market.flightUTC, market.timezone),
        flight_end_local: localFlight(flightEnd(market.flightUTC), market.timezone),
        flight_start_utc: market.flightUTC,
        landing_url: landing,
        utm_query: tracking,
        pacing:
          channel.key === 'production'
            ? 'Milestone acceptance'
            : 'Pace global allocation evenly across 7 days; rebalance by market within the shared cap.',
        shared_agency_commitment_usd: campaign.id === PRIMARY_ID && channel.key === 'production' ? agencySow.fee : '',
      };
    }),
  );
}
function csvCell(value: unknown) {
  let valueString = String(value ?? '');
  // Operator-entered copy remains text in spreadsheet applications.
  if (/^[=+@\-\t\r]/.test(valueString)) valueString = "'" + valueString;
  return /[",\n\r]/.test(valueString) ? '"' + valueString.replaceAll('"', '""') + '"' : valueString;
}
export function buyerCsv(campaign: Campaign) {
  const rows = buyerRows(campaign);
  return rows.length
    ? [Object.keys(rows[0]).join(','), ...rows.map((row) => Object.values(row).map(csvCell).join(','))].join('\r\n') + '\r\n'
    : 'campaign_id,campaign_revision,channel,market,planned_global_channel_usd\r\n';
}
export function buyerChecklist(campaign: Campaign) {
  return [
    'Verify inclusion against ' +
      (campaign.brief.audience || 'the account list') +
      ' and suppress ' +
      (campaign.brief.exclusions || 'the confirmed exclusion list') +
      '.',
    'Match creative ID and approved revision to each placement and local CMS record.',
    'Open each market’s preview URL and check all four UTM parameters before trafficking.',
    'Verify flight times in ' + (campaign.markets.map((m) => m.timezone).join(' and ') || 'each requested time zone') + '.',
    'Keep shared channel caps within the $' + plannedTotal(campaign).toLocaleString('en-US') + ' USD plan.',
  ];
}

export function kitMarkdown(campaign: Campaign) {
  const b = campaign.brief;
  const parts = [
    '# ' + campaign.name,
    'Campaign ' + campaign.code + ' · ' + campaign.id + ' · revision ' + campaign.revision,
    'Global owner: ' + campaign.owner,
    '## Kickoff brief',
    'Business problem: ' + b.objective,
    'Target accounts: ' + b.audience,
    'Exclusions: ' + b.exclusions,
    'Proposition: ' + b.proposition,
    'Claim: ' + campaign.claim + ' (' + (campaign.claimApproved ? APPROVED_SOURCE : 'source review required') + ')',
    'CTA: ' + b.cta,
    'Strategy: ' + b.strategy,
    'Success measure: ' + b.successMetric,
    'Measurement owner: ' + b.measurementOwner,
    'Channel owners: ' + b.channelOwners,
    'Dependencies: ' + b.dependencies,
    'Requested launch: ' + b.requestedLaunch,
    'Spend ceiling: $' + b.spendCap.toLocaleString('en-US') + ' USD',
    '## Delivery sequence',
    ...campaign.assets.map(
      (a, i) =>
        '### ' +
        (i + 1) +
        '. ' +
        a.name +
        ' · r' +
        a.revision +
        ' · ' +
        a.status +
        '\n\n' +
        a.headline +
        '\n\n' +
        a.body +
        '\n\nCTA: ' +
        a.cta +
        '\n\nOwner: ' +
        a.owner +
        ' · Due: ' +
        a.due +
        '\n\nDependency: ' +
        a.dependency +
        '\n\nEvidence: ' +
        (a.evidence || 'Pending source') +
        '\n\nGerman override: ' +
        (a.regionalOverride || 'Global copy'),
    ),
    '## Market handoff',
    ...campaign.markets.map(
      (m) =>
        '- ' +
        m.region +
        ' · ' +
        m.language +
        ' · ' +
        m.reviewer +
        ' · ' +
        m.cmsAsset +
        ' · ' +
        localFlight(m.flightUTC, m.timezone) +
        ' ' +
        m.timezone +
        ' / ' +
        m.flightUTC +
        ' · ' +
        (m.approved ? 'CMS approved' : 'CMS review pending'),
    ),
    '## Planned budget',
    ...buyerChannels.map((c) => '- ' + c.label + ': $' + campaign.budget[c.key].toLocaleString('en-US') + ' USD'),
    'Actual flight spend awaits reconciliation.',
    '## Buyer instructions',
    ...buyerChecklist(campaign).map((s) => '- ' + s),
  ];
  if (campaign.id === PRIMARY_ID)
    parts.push(
      '## Agency statement of work',
      agencySow.name +
        ' · ' +
        agencySow.owner +
        ' · $' +
        agencySow.fee +
        ' USD (' +
        agencySow.accounting +
        ') · due ' +
        agencySow.due +
        ' · ' +
        agencySow.status,
      agencySow.acceptance,
    );
  parts.push('## Campaign record', ...campaign.audit.map((a) => '- ' + a.at + ' · ' + a.owner + ' · ' + a.text));
  return parts.join('\n\n') + '\n';
}
