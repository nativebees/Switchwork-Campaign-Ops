import { APPROVED_CLAIM, DEMO_NOW, PRIMARY_ID, type Campaign, type Market, type Region } from './types';
import { seedAssets } from './studioRules';

export const STORAGE_KEY = 'switchyard.campaigns.v1';
export const RAW_REQUEST =
  'We want a webinar for ops leaders in the US and Germany. Paid, email and a landing page. Can we reuse the US kit? Sales needs the attendee follow-up. Agency needs a brief by Friday. Budget ceiling $40k.';

export function makeMarket(region: Region, date: string, approved: boolean): Market {
  const germany = region === 'DE';
  return {
    region,
    language: germany ? 'de-DE' : 'en-US',
    timezone: germany ? 'Europe/Berlin' : 'America/Los_Angeles',
    reviewer: germany ? 'Lena Vogt' : 'Maya Chen',
    cmsAsset: germany ? 'CMS-DE-042' : 'CMS-US-042',
    flightUTC: date + (germany ? 'T10:00:00Z' : 'T18:00:00Z'),
    approved,
    routed: false,
    held: false,
  };
}
export function blankCampaign(id: string, code: string): Campaign {
  return {
    id,
    code,
    name: 'Untitled campaign',
    type: 'Campaign brief',
    owner: 'Sean Gillespie',
    revision: 1,
    stage: 'Intake',
    priority: 'Medium',
    rawRequest: '',
    receivedAt: DEMO_NOW,
    brief: {
      objective: '',
      audience: '',
      exclusions: '',
      proposition: '',
      cta: '',
      strategy: '',
      successMetric: '',
      channelOwners: '',
      dependencies: '',
      measurementOwner: '',
      spendCap: 0,
      requestedLaunch: '',
    },
    assets: [],
    markets: [],
    budget: { social: 0, search: 0, production: 0 },
    claimApproved: false,
    claim: '',
    audit: [],
    receipts: [],
  };
}
export function seedCampaigns(): Campaign[] {
  const primary: Campaign = {
    ...blankCampaign(PRIMARY_ID, 'CAM-026'),
    name: 'The Review Desk',
    type: 'Webinar campaign',
    priority: 'High',
    rawRequest: RAW_REQUEST,
    receivedAt: '2026-11-30T17:00:00Z',
    brief: {
      objective: 'Equip operations leaders to review AI-assisted work and start qualified sales conversations.',
      audience: 'Named enterprise accounts with operations leaders in the US and Germany.',
      exclusions: 'Suppress employees, existing registrants and opted-out contacts.',
      proposition: APPROVED_CLAIM,
      cta: 'Reserve a seat',
      strategy:
        'Invite named target accounts, capture registration, host a session, route attendees and high-intent questions to Sales, then review accepted meetings.',
      successMetric: 'Sales-accepted meetings',
      channelOwners:
        'Maya Chen · Product Marketing; Olivia Park · Email; Theo Miller · Webinar production; Northline Media · Paid; Lena Vogt · German Field Marketing',
      dependencies: 'Approved global messaging and German landing-page review',
      measurementOwner: 'Iris Patel · Marketing Ops & Analytics',
      spendCap: 40000,
      requestedLaunch: '2026-12-08',
    },
    claim: 'Cuts review time in half',
    assets: seedAssets(),
    markets: [makeMarket('US', '2026-12-08', true), makeMarket('DE', '2026-12-08', false)],
    budget: { social: 20000, search: 12000, production: 8000 },
    audit: [
      {
        at: '2026-11-30T17:00:00Z',
        text: 'Kickoff · Enterprise Field requested a two-market webinar and a handoff to Sales.',
        owner: 'Sean Gillespie',
      },
    ],
  };
  function context(
    id: string,
    code: string,
    name: string,
    type: string,
    owner: string,
    date: string,
    region: Region,
    stage: Campaign['stage'],
  ): Campaign {
    return {
      ...blankCampaign(id, code),
      name,
      type,
      owner,
      stage,
      claimApproved: true,
      claim: 'Share practical workflows with field teams.',
      priority: 'Medium',
      receivedAt: '2026-11-27T17:00:00Z',
      brief: {
        ...blankCampaign(id, code).brief,
        requestedLaunch: date,
        objective: name,
        audience: 'Regional enterprise accounts',
        measurementOwner: owner,
      },
      markets: [makeMarket(region, date, true)],
      audit: [],
    };
  }
  return [
    primary,
    context('operator-exchange', 'CAM-025', 'Operator Exchange', 'Field roundtable', 'Maya Chen', '2026-12-04', 'US', 'Scheduled'),
    context('systems-in-practice', 'CAM-024', 'Systems in Practice', 'Partner campaign', 'Lena Vogt', '2026-12-15', 'DE', 'In production'),
  ];
}

export function routeHref(view: string, id?: string) {
  return '#/campaign/' + view + (id ? '/' + encodeURIComponent(id) : '');
}
export function displayDate(date: string, long = false) {
  if (!date || !Number.isFinite(Date.parse(date))) return 'Unscheduled';
  return new Intl.DateTimeFormat('en-US', { month: long ? 'long' : 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date));
}
export function slaDate(c: Campaign) {
  return new Date(Date.parse(c.receivedAt) + 48 * 3600000).toISOString();
}
export function shortName(owner: string) {
  return owner.split(' · ')[0];
}
export function initials(owner: string) {
  return shortName(owner)
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('');
}
