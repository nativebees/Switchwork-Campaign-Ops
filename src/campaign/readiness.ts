import { APPROVED_CLAIM, APPROVED_SOURCE, DEMO_NOW } from './types';
import type { Campaign, Market, Region } from './types';

export const REGIONAL_EVENT = { name: 'Regional Field Summit', date: '2026-12-10' };
export const REGION_LABEL = { US: 'United States', DE: 'Germany' } as const;

export function localDate(utc: string, timeZone: string) {
  const instant = new Date(utc);
  if (!Number.isFinite(instant.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

export function flightLabels(market: Pick<Market, 'flightUTC' | 'timezone'>) {
  const instant = new Date(market.flightUTC);
  if (!Number.isFinite(instant.getTime())) return { local: 'Unscheduled', utc: 'Pending' };
  const options = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' } as const;
  return {
    local: new Intl.DateTimeFormat('en-US', { ...options, timeZone: market.timezone }).format(instant),
    utc: new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(instant),
  };
}

export function hasCollision(market: Pick<Market, 'flightUTC' | 'timezone'>) {
  return localDate(market.flightUTC, market.timezone) === REGIONAL_EVENT.date;
}

export function suggestedFlight(market: Market) {
  // Both fixture markets stay on the same time-zone offset across the summit.
  return new Date(Date.parse(market.flightUTC) + 24 * 60 * 60 * 1000).toISOString();
}

function releaseBasis(campaign: Campaign, market: Market) {
  // Region-specific scheduling or approval in the other market does not change this flight.
  return JSON.stringify([
    market.region,
    market.reviewer,
    market.cmsAsset,
    market.language,
    market.flightUTC,
    campaign.claim,
    campaign.brief.objective,
    campaign.brief.audience,
    campaign.brief.cta,
    campaign.brief.proposition,
    campaign.brief.strategy,
    campaign.assets.map((asset) => [
      asset.id,
      asset.name,
      asset.owner,
      asset.due,
      asset.dependency,
      asset.headline,
      asset.body,
      asset.cta,
      asset.evidence,
      asset.status,
      market.region === 'DE' ? asset.regionalOverride : '',
    ]),
  ]);
}

function marketStatus(campaign: Campaign, market: Market) {
  const owner = market.reviewer || campaign.owner;
  const info = { region: market.region, owner, flightUTC: market.flightUTC };
  const blockers: string[] = [];
  if (!campaign.claimApproved || campaign.claim !== APPROVED_CLAIM) blockers.push('Shared claim needs a source');
  if (!market.approved) blockers.push(`${market.region === 'DE' ? 'German' : 'US'} landing page needs local approval`);
  if (!market.language.trim() || !market.reviewer.trim() || !market.cmsAsset.trim()) blockers.push('Local handoff details are incomplete');
  if (!Number.isFinite(Date.parse(market.flightUTC))) blockers.push('Flight time missing');
  if (hasCollision(market)) blockers.push('Regional Field Summit overlap');
  const assetsNeedingReview = campaign.assets.filter((a) => a.status !== 'Approved');
  const needsAssetReview = assetsNeedingReview.some((a) => campaign.claimApproved || a.id !== 'paid-01');
  if (needsAssetReview) blockers.push('Campaign kit needs asset approval');
  if (!campaign.assets.length) blockers.push('Campaign kit is empty');
  if (campaign.stage === 'Deferred' || campaign.stage === 'Needs information') blockers.push('Intake decision is pending');
  if (market.held)
    return {
      ...info,
      status: 'Held' as const,
      blocker: ['Regional hold', ...blockers].join(' · '),
      nextAction: 'Lift the hold when the market is ready.',
    };
  if (blockers.length) {
    let nextAction = 'Review the shared claim against its approved source.';
    if (!market.approved) nextAction = market.routed ? `${owner} to review the local landing page.` : `Route the landing page to ${owner}.`;
    else if (hasCollision(market)) nextAction = 'Move this flight outside the regional summit.';
    else if (campaign.claimApproved && needsAssetReview) nextAction = 'Approve the revised deliverables in Campaign studio.';
    else if (!campaign.assets.length) nextAction = 'Add channel deliverables in Campaign studio.';
    else if (campaign.claimApproved) nextAction = 'Complete the outstanding intake or local settings.';
    return { ...info, status: 'Blocked' as const, blocker: blockers.join(' · '), nextAction };
  }
  const released =
    market.releasedRevision !== undefined &&
    (market.releaseBasis ? market.releaseBasis === releaseBasis(campaign, market) : market.releasedRevision === campaign.revision);
  if (released) return { ...info, status: 'Released' as const, blocker: '', nextAction: 'View the recorded demo release receipt.' };
  return { ...info, status: 'Ready' as const, blocker: '', nextAction: `Release the ${market.region} flight to demo.` };
}

export function getReadiness(campaign: Campaign) {
  return {
    campaignId: campaign.id,
    campaignName: campaign.name,
    revision: campaign.revision,
    markets: campaign.markets.map((market) => marketStatus(campaign, market)),
  };
}

function audit(campaign: Campaign, text: string, owner: string) {
  return [...campaign.audit, { at: DEMO_NOW, text, owner }];
}

function editMarket(campaign: Campaign, region: Region, updates: Partial<Market>, note: string, owner: string) {
  return {
    ...campaign,
    markets: campaign.markets.map((market) => (market.region === region ? { ...market, ...updates } : market)),
    audit: audit(campaign, note, owner),
  };
}

export function approveClaim(campaign: Campaign): Campaign {
  if (campaign.claimApproved && campaign.claim === APPROVED_CLAIM) return campaign;
  const old = campaign.claim
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '');
  const replaceClaim = (value: string) => {
    if (!old || !value.toLowerCase().includes(old)) return value;
    return value
      .split(/(?<=[.!?])\s+/)
      .map((sentence) => (sentence.toLowerCase().includes(old) ? APPROVED_CLAIM : sentence))
      .join(' ');
  };
  return {
    ...campaign,
    revision: campaign.revision + 1,
    claim: APPROVED_CLAIM,
    claimApproved: true,
    brief: { ...campaign.brief, proposition: replaceClaim(campaign.brief.proposition) },
    assets: campaign.assets.map((asset) => {
      const body = replaceClaim(asset.body);
      const headline = replaceClaim(asset.headline);
      if (body === asset.body && headline === asset.headline) return asset;
      const claimWasOnlyReview = asset.id === 'paid-01' && asset.revision === 1 && asset.status === 'Needs review';
      const approved = asset.status === 'Approved' || claimWasOnlyReview;
      return {
        ...asset,
        body,
        headline,
        evidence: APPROVED_SOURCE,
        revision: asset.revision + 1,
        approvedRevision: approved ? asset.revision + 1 : asset.approvedRevision,
        status: approved ? 'Approved' : asset.status,
      };
    }),
    audit: audit(campaign, `Approved global claim from ${APPROVED_SOURCE} and replaced matching kit copy.`, 'Product Marketing'),
  };
}

export function routeReview(campaign: Campaign, region: Region): Campaign {
  const market = campaign.markets.find((item) => item.region === region);
  if (!market || market.routed || market.approved) return campaign;
  return editMarket(
    campaign,
    region,
    { routed: true },
    `Regional handoff · ${region} · ${market.cmsAsset} sent for local approval.`,
    market.reviewer,
  );
}

export function approveLocal(campaign: Campaign, region: Region): Campaign {
  const market = campaign.markets.find((item) => item.region === region);
  if (!market || market.approved || !market.routed || !market.cmsAsset.trim() || !market.reviewer.trim() || !market.language.trim())
    return campaign;
  return editMarket(
    campaign,
    region,
    { approved: true },
    `Local review complete · ${region} · ${market.reviewer} approved ${market.cmsAsset} (${market.language}).`,
    market.reviewer,
  );
}

export function setHold(campaign: Campaign, region: Region, held: boolean, reason: string): Campaign {
  const market = campaign.markets.find((item) => item.region === region);
  if (!market || held === market.held || (held && !reason.trim()) || marketStatus(campaign, market).status === 'Released') return campaign;
  return editMarket(
    campaign,
    region,
    { held },
    `Readiness decision · ${region} · ${held ? 'Held — ' + reason.trim() : 'Hold lifted'}`,
    campaign.owner,
  );
}

export type LocalSettings = Pick<Market, 'language' | 'flightUTC' | 'reviewer' | 'cmsAsset'>;

export function saveLocalSettings(campaign: Campaign, region: Region, values: LocalSettings): Campaign {
  const market = campaign.markets.find((item) => item.region === region);
  if (
    !market ||
    !values.language.trim() ||
    !values.reviewer.trim() ||
    !values.cmsAsset.trim() ||
    !Number.isFinite(Date.parse(values.flightUTC))
  )
    return campaign;
  const localChanged = ['language', 'reviewer', 'cmsAsset'].some(
    (key) => market[key as keyof LocalSettings] !== values[key as keyof LocalSettings].trim(),
  );
  const timeChanged = Date.parse(market.flightUTC) !== Date.parse(values.flightUTC);
  if (!timeChanged && !localChanged) return campaign;
  const flightUTC = new Date(values.flightUTC).toISOString();
  const updated = editMarket(
    campaign,
    region,
    {
      language: values.language.trim(),
      reviewer: values.reviewer.trim(),
      cmsAsset: values.cmsAsset.trim(),
      flightUTC,
      approved: localChanged ? false : market.approved,
      routed: localChanged ? false : market.routed,
      releasedRevision: undefined,
      releaseBasis: undefined,
    },
    timeChanged
      ? `Rescheduled ${region} flight to ${flightLabels({ ...market, flightUTC }).utc}.`
      : `Updated ${region} handoff settings. Regional approval requested.`,
    campaign.owner,
  );
  const earliest = updated.markets
    .map((item) => localDate(item.flightUTC, item.timezone))
    .filter(Boolean)
    .sort()[0];
  return {
    ...updated,
    revision: campaign.revision + 1,
    stage: campaign.stage === 'Released' ? 'In review' : campaign.stage,
    brief: earliest ? { ...campaign.brief, requestedLaunch: earliest } : campaign.brief,
  };
}

export function releaseMarket(campaign: Campaign, region: Region) {
  const market = campaign.markets.find((item) => item.region === region);
  if (!market) return { campaign, receipt: undefined };
  const readiness = marketStatus(campaign, market);
  const alreadyReleased = readiness.status === 'Released';
  if (!alreadyReleased && readiness.status !== 'Ready') return { campaign, receipt: undefined };
  const revision = alreadyReleased ? market.releasedRevision! : campaign.revision;
  const id = `${campaign.id}-${region}-r${revision}`;
  const existing = campaign.receipts.find((receipt) => receipt.id === id);
  if (existing && alreadyReleased) return { campaign, receipt: existing };
  const receipt = existing || { id, channel: `${region} regional release`, revision, at: DEMO_NOW, owner: market.reviewer };
  const updated = editMarket(
    campaign,
    region,
    { releasedRevision: revision, releaseBasis: releaseBasis(campaign, market) },
    `Readiness decision · ${region} released to demo. Regional handoff recorded for ${flightLabels(market).local}.`,
    market.reviewer,
  );
  const allReleased = updated.markets.every((item) => marketStatus(updated, item).status === 'Released');
  return {
    campaign: {
      ...updated,
      stage: allReleased ? ('Released' as const) : ('In review' as const),
      receipts: existing ? campaign.receipts : [...campaign.receipts, receipt],
    },
    receipt,
  };
}
