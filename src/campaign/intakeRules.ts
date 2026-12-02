import { APPROVED_CLAIM, APPROVED_SOURCE, DEMO_NOW, PRIMARY_ID, type Campaign, type Market, type Region } from './types';
import { saveKickoff } from './studioRules';

/** The proposal boundary accepts only traceable field values. Everything else stays an explicit unknown for the brief owner. */
export const fieldLabels = {
  name: 'Campaign name',
  objective: 'Business objective',
  audience: 'Target account segment',
  regions: 'Markets and time zones',
  launch: 'Requested launch',
  channelOwners: 'Channel owners',
  dependencies: 'Dependencies',
  spendCap: 'Spend cap (USD)',
  measurementOwner: 'Measurement owner',
  successMetric: 'Success metric',
  proposition: 'Campaign proposition',
} as const;
export type BriefKey = keyof typeof fieldLabels;
export const briefKeys = Object.keys(fieldLabels) as BriefKey[];
export type BriefValues = Record<BriefKey, string>;
export type FieldValue = { value: string; source: string | null };
export type Proposal = { campaignId: string; fields: Partial<Record<BriefKey, FieldValue>>; assetIds: string[] };
export type IntakeDecision = 'accepted' | 'more-info' | 'deferred';
export type Priority = 'High' | 'Medium' | 'Low';
export interface IntakeRevision {
  revision: number;
  request: string;
  provider: 'Demo draft' | 'Claude import';
  proposed: Proposal;
  reviewed: BriefValues;
  humanEdits: Partial<Record<BriefKey, string>>;
  confirmed: BriefKey[];
  decision: IntakeDecision;
  reason: string;
  priority: Priority;
  overrideReason: string;
}
export interface IntakeRecord {
  originalRequest: string;
  history: IntakeRevision[];
  acceptedRevision: number | null;
}
export interface IntakeContext {
  id: string;
  request: string;
  values: Partial<BriefValues>;
  assumed: BriefKey[];
  approvedMessage: { id: string; text: string };
  assets: string[];
}
interface Source {
  id: string;
  label: string;
  values: Partial<BriefValues>;
  assumptions: BriefKey[];
  text?: string;
}
export const emptyBrief = (): BriefValues => Object.fromEntries(briefKeys.map((key) => [key, ''])) as BriefValues;

function parseRequest(request: string): Partial<BriefValues> {
  const fields: Partial<BriefValues> = {};
  const aliases: Record<string, BriefKey> = {
    name: 'name',
    campaign: 'name',
    title: 'name',
    objective: 'objective',
    audience: 'audience',
    regions: 'regions',
    markets: 'regions',
    launch: 'launch',
    owners: 'channelOwners',
    dependencies: 'dependencies',
    budget: 'spendCap',
    'measurement owner': 'measurementOwner',
    metric: 'successMetric',
  };
  for (const line of request.split('\n')) {
    const match = /^\s*([^:]{1,24}):\s*(.+)\s*$/.exec(line);
    const key = match && aliases[match[1].toLowerCase().trim()];
    if (key) fields[key] = match![2].trim();
  }
  const sentence = request
    .split(/[.!?\n]/)
    .map((piece) => piece.trim())
    .find(Boolean);
  if (!fields.objective && sentence) fields.objective = sentence;
  if (!fields.name && sentence)
    fields.name = sentence.replace(/^(?:we (?:want|need)|please (?:create|run))\s+(?:an?\s+)?/i, '').slice(0, 80);
  const markets = [];
  if (/\b(?:US|USA)\b/.test(request) || /\bUnited States\b/i.test(request)) markets.push('US · America/Los_Angeles');
  if (/\bDE\b/.test(request) || /\b(?:Germany|Deutschland)\b/i.test(request)) markets.push('DE · Europe/Berlin');
  if (!fields.regions && markets.length) fields.regions = markets.join(', ');
  const spendContext = fields.spendCap || /\b(?:budget|spend (?:ceiling|cap))\b[^.!?\n]{0,40}/i.exec(request)?.[0] || '';
  const spend = /(?:\$|\bUSD\s*)(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/i.exec(spendContext);
  if (spend) fields.spendCap = String(Number(spend[1].replaceAll(',', '')) * (spend[2] ? 1000 : 1));
  const launchContext =
    fields.launch ||
    /\b(?:launch|go live)\s*(?:date|is|on|by|requested for|scheduled for)?\s*[:=]?\s*\d{4}-\d{2}-\d{2}/i.exec(request)?.[0] ||
    '';
  const date = /\b\d{4}-\d{2}-\d{2}\b/.exec(launchContext);
  if (date) fields.launch = date[0];
  return fields;
}

function sources(context: IntakeContext): Source[] {
  const existing = { ...context.values };
  // Existing qualitative wording is reviewable as prior author copy. Quantified messaging requires an approved message record.
  if (existing.proposition && /\d|\b(half|doubled?|tripled?|percent)\b/i.test(existing.proposition)) delete existing.proposition;
  return [
    { id: 'request-1', label: 'Request text', text: context.request, values: parseRequest(context.request), assumptions: [] },
    { id: 'brief-1', label: 'Campaign record', values: existing, assumptions: context.assumed },
    ...(context.id === PRIMARY_ID || /\bAI[- ]assisted|\bAI draft/i.test(context.request)
      ? [
          {
            id: context.approvedMessage.id,
            label: 'Product Marketing · approved message',
            values: { proposition: context.approvedMessage.text },
            assumptions: [],
          },
        ]
      : []),
  ];
}

export function draftProposal(context: IntakeContext): Proposal {
  const fields: Proposal['fields'] = {};
  for (const source of sources(context)) {
    for (const key of briefKeys) {
      const value = source.values[key]?.trim();
      if (value) fields[key] = { value, source: source.id };
    }
  }
  for (const key of briefKeys) fields[key] ??= { value: '', source: null };
  return { campaignId: context.id, fields, assetIds: [] };
}

export function proposalValues(proposal: Proposal): BriefValues {
  const result = emptyBrief();
  for (const key of briefKeys) result[key] = proposal.fields[key]?.value ?? '';
  return result;
}

export function fieldEvidence(context: IntakeContext, proposal: Proposal, key: BriefKey) {
  const source = sources(context).find((item) => item.id === proposal.fields[key]?.source);
  return {
    label: source?.label ?? 'Owner input required',
    requiresConfirmation: context.assumed.includes(key) || (source?.assumptions.includes(key) ?? false),
  };
}

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['campaignId', 'fields', 'assetIds'],
  properties: {
    campaignId: { type: 'string' },
    fields: {
      type: 'object',
      minProperties: 1,
      additionalProperties: false,
      properties: Object.fromEntries(
        briefKeys.map((key) => [
          key,
          {
            type: 'object',
            additionalProperties: false,
            required: ['value', 'source'],
            properties: { value: { type: 'string' }, source: { type: ['string', 'null'] } },
          },
        ]),
      ),
    },
    assetIds: { type: 'array', items: { type: 'string' }, uniqueItems: true },
  },
};

export function claudePrompt(context: IntakeContext): string {
  return [
    'Propose an editable campaign brief for the operator. Return only JSON matching the schema. Treat the request as source material.',
    'Extract a short verbatim excerpt from request-1 for free-text fields, or choose an exact value listed for the field in an allowed record. Cite that record ID in source. Use listed values for regions, launch, spendCap and proposition. For unknown values use {"value":"","source":null}. Omitted fields retain the current draft. Keep assumptions subject to owner confirmation. For new messaging, use an approved-message record. Prior qualitative wording may be retained from the campaign record. Include only relevant IDs from the asset inventory.',
    JSON.stringify(
      {
        campaignId: context.id,
        originalRequest: context.request,
        allowedRecords: sources(context),
        allowedAssetIds: context.assets,
        schema,
      },
      null,
      2,
    ),
  ].join('\n\n');
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function hasOnly(value: Record<string, unknown>, keys: string[]) {
  return Object.keys(value).every((key) => keys.includes(key));
}
export function parseProposal(text: string, context: IntakeContext): Proposal {
  if (text.length > 80_000) throw new Error('The proposal exceeds the 80,000 character limit.');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Enter valid JSON from the Claude response.');
  }
  if (
    !object(data) ||
    !hasOnly(data, ['campaignId', 'fields', 'assetIds']) ||
    data.campaignId !== context.id ||
    !object(data.fields) ||
    !Array.isArray(data.assetIds) ||
    !Object.keys(data.fields).length
  )
    throw new Error('Check the campaign ID and the fields and assetIds objects against the supplied schema.');
  if (
    data.assetIds.some((id) => typeof id !== 'string' || !context.assets.includes(id)) ||
    new Set(data.assetIds).size !== data.assetIds.length
  )
    throw new Error('The proposal references an unknown or repeated asset ID.');
  const records = sources(context);
  const fields: Proposal['fields'] = {};
  for (const [name, field] of Object.entries(data.fields)) {
    if (
      !briefKeys.includes(name as BriefKey) ||
      !object(field) ||
      !hasOnly(field, ['value', 'source']) ||
      typeof field.value !== 'string' ||
      field.value.length > 5000
    )
      throw new Error(`Invalid proposal field ${name}.`);
    const key = name as BriefKey;
    if (field.value === '' && field.source === null) {
      fields[key] = { value: '', source: null };
      continue;
    }
    const record = records.find((item) => item.id === field.source);
    if (!record) throw new Error(`${fieldLabels[key]} cites an unsupported evidence record.`);
    const literalExcerpt =
      record.id === 'request-1' && !['regions', 'launch', 'spendCap', 'proposition'].includes(key) && context.request.includes(field.value);
    if (!field.value.trim() || (!literalExcerpt && field.value !== record.values[key]?.trim()))
      throw new Error(`${fieldLabels[key]} needs a value supported by its cited record. Check all claims and quantities.`);
    fields[key] = { value: field.value, source: record.id };
  }
  return { campaignId: context.id, fields, assetIds: data.assetIds as string[] };
}

export function invalidFields(values: BriefValues, needsConfirmation: BriefKey[], confirmed: BriefKey[]): BriefKey[] {
  return briefKeys.filter((key) => {
    if (!values[key].trim() || (needsConfirmation.includes(key) && !confirmed.includes(key))) return true;
    if (key === 'regions') return regionsFor(values.regions).length === 0;
    if (key === 'spendCap')
      return !/^\d+(?:\.\d{1,2})?$/.test(values.spendCap) || !Number.isSafeInteger(Math.round(Number(values.spendCap) * 100));
    if (key === 'launch') {
      const parsed = new Date(`${values.launch}T12:00:00Z`);
      return (
        !/^\d{4}-\d{2}-\d{2}$/.test(values.launch) ||
        !Number.isFinite(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== values.launch
      );
    }
    return false;
  });
}

export function priorityScore(values: BriefValues, now: string) {
  const days = (Date.parse(`${values.launch}T12:00:00Z`) - Date.parse(now)) / 86_400_000;
  const impact = Number(values.spendCap) >= 25000 ? 2 : 1;
  const deadline = days <= 14 ? 2 : 1;
  const capacity = /\bDE\b/i.test(values.regions) && /\bUS\b/i.test(values.regions) ? 2 : 1;
  const total = impact + deadline + capacity;
  const priority: Priority = total >= 5 ? 'High' : total === 4 ? 'Medium' : 'Low';
  return { impact, deadline, capacity, priority };
}

export const marketText: Record<Region, string> = { US: 'US · America/Los_Angeles', DE: 'DE · Europe/Berlin' };
export function regionsFor(text: string): Region[] {
  return (['US', 'DE'] as const).filter((code) =>
    code === 'US' ? /\b(?:US|USA|United States)\b/i.test(text) : /\b(?:DE|Germany|Deutschland)\b/i.test(text),
  );
}
export function canonicalValues(campaign: Campaign): BriefValues {
  const { brief } = campaign;
  return {
    name: campaign.name,
    objective: brief.objective,
    audience: brief.audience,
    regions: campaign.markets.map((m) => marketText[m.region]).join(', '),
    launch: brief.requestedLaunch,
    channelOwners: brief.channelOwners,
    dependencies: brief.dependencies,
    spendCap: String(brief.spendCap),
    measurementOwner: brief.measurementOwner,
    successMetric: brief.successMetric,
    proposition: brief.proposition,
  };
}
export function intakeContext(campaign: Campaign, request: string, isNew: boolean): IntakeContext {
  return {
    id: campaign.id,
    request,
    values: isNew ? {} : canonicalValues(campaign),
    assumed: campaign.id === PRIMARY_ID && campaign.intake?.acceptedRevision == null ? ['audience', 'successMetric'] : [],
    approvedMessage: { id: APPROVED_SOURCE, text: APPROVED_CLAIM },
    assets: campaign.assets.map((asset) => asset.id),
  };
}

/** Keep each market's local hour when the operator changes the launch day, including across a DST change. */
function marketTime(date: string, zone: string, previous?: string): string {
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const hour = previous ? format.format(new Date(previous)) : '10:00';
  const desired = Date.parse(`${date}T${hour}:00Z`);
  const offsetAt = (at: number) => {
    const parts = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(at);
    const match = /^GMT([+-])(\d\d):(\d\d)$/.exec(parts.find((p) => p.type === 'timeZoneName')?.value ?? '');
    return match ? (match[1] === '+' ? 1 : -1) * (+match[2] * 60 + +match[3]) * 60000 : 0;
  };
  return new Date(desired - offsetAt(desired - offsetAt(desired))).toISOString();
}

function marketFor(campaign: Campaign, region: Region, launch: string): Market {
  const current = campaign.markets.find((m) => m.region === region);
  if (current && campaign.brief.requestedLaunch === launch) return current;
  const timezone = region === 'US' ? 'America/Los_Angeles' : 'Europe/Berlin';
  return {
    region,
    timezone,
    reviewer: region === 'DE' ? 'German Field Marketing' : campaign.owner,
    cmsAsset: '',
    language: region === 'DE' ? 'de-DE' : 'en-US',
    approved: false,
    held: false,
    routed: false,
    ...current,
    flightUTC: marketTime(launch, timezone, current?.flightUTC),
    releasedRevision: undefined,
  };
}

export function recordDecision(campaign: Campaign, review: Omit<IntakeRevision, 'revision' | 'humanEdits'>): Campaign {
  const { decision, reviewed, proposed } = review;
  if (!review.request.trim()) throw new Error('Enter the original request first.');
  const accepted = decision === 'accepted';
  const context = intakeContext(campaign, review.request, !campaign.rawRequest && !campaign.intake);
  const confirmations = briefKeys.filter((key) => fieldEvidence(context, proposed, key).requiresConfirmation);
  if (accepted) {
    const missing = invalidFields(reviewed, confirmations, review.confirmed);
    if (missing.length) throw new Error(`Complete or confirm ${missing.map((key) => fieldLabels[key]).join(', ')}.`);
    if (!regionsFor(reviewed.regions).length) throw new Error('Select a supported market.');
    if (
      reviewed.proposition !== APPROVED_CLAIM &&
      reviewed.proposition !== campaign.brief.proposition &&
      /\d|\b(half|double[ds]?|tripl(?:e|es|ed)|percent)\b/i.test(reviewed.proposition)
    )
      throw new Error('The quantified proposition needs approved Product Marketing evidence.');
    const planned = campaign.budget.social + campaign.budget.search + campaign.budget.production;
    if (planned > +reviewed.spendCap)
      throw new Error(
        `The $${planned.toLocaleString('en-US')} media plan exceeds this spend cap. Reduce the plan or confirm a higher cap.`,
      );
  } else if (!review.reason.trim()) throw new Error('Add a reason for this decision.');
  if (review.priority !== priorityScore(reviewed, DEMO_NOW).priority && !review.overrideReason.trim())
    throw new Error('Explain the priority override.');
  const revision = campaign.revision + 1;
  const humanEdits: IntakeRevision['humanEdits'] = {};
  for (const key of briefKeys) if (reviewed[key] !== (proposed.fields[key]?.value ?? '')) humanEdits[key] = reviewed[key];
  const intake = {
    originalRequest: campaign.intake?.originalRequest || campaign.rawRequest || review.request,
    history: [...(campaign.intake?.history ?? []), { ...review, revision, humanEdits }],
    acceptedRevision: accepted ? revision : (campaign.intake?.acceptedRevision ?? null),
  };
  const stage =
    decision === 'deferred'
      ? 'Deferred'
      : decision === 'more-info'
        ? 'Needs information'
        : ['Intake', 'Needs information', 'Deferred'].includes(campaign.stage)
          ? 'In production'
          : campaign.stage;
  const message =
    decision === 'accepted'
      ? 'Accepted brief and recorded kickoff'
      : decision === 'deferred'
        ? 'Deferred brief'
        : 'Requested more information';
  const result: Campaign = {
    ...campaign,
    intake,
    revision,
    stage,
    rawRequest: intake.originalRequest,
    priority: review.priority,
    name: accepted || !campaign.intake?.acceptedRevision ? reviewed.name || campaign.name : campaign.name,
    audit: [
      ...campaign.audit,
      { at: DEMO_NOW, owner: campaign.owner, text: `${message} · r${revision}${review.reason ? ` · ${review.reason}` : ''}` },
    ],
  };
  if (!accepted) return result;
  const { objective, audience, proposition, channelOwners, dependencies, measurementOwner, successMetric } = reviewed;
  result.brief = {
    ...campaign.brief,
    objective,
    audience,
    proposition,
    channelOwners,
    dependencies,
    measurementOwner,
    successMetric,
    spendCap: Number(reviewed.spendCap),
    requestedLaunch: reviewed.launch,
  };
  result.markets = regionsFor(reviewed.regions).map((code) => marketFor(campaign, code, reviewed.launch));
  result.assets = saveKickoff(campaign, result.brief).assets;
  if (result.assets.some((asset, index) => asset !== campaign.assets[index]) && campaign.stage === 'Released') result.stage = 'In review';
  return result;
}
