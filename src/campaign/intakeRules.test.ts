import { describe, expect, it } from 'vitest';
import { APPROVED_CLAIM, APPROVED_SOURCE, DEMO_NOW, PRIMARY_ID, type Campaign } from './types';
import { seedAssets } from './studioRules';
import {
  claudePrompt,
  draftProposal,
  fieldEvidence,
  intakeContext,
  invalidFields,
  parseProposal,
  priorityScore,
  proposalValues,
  recordDecision,
  type IntakeRevision,
} from './intakeRules';

function campaign(seed = true): Campaign {
  return {
    id: seed ? PRIMARY_ID : 'community-roundtable',
    name: seed ? 'The Review Desk' : '',
    code: 'CAM-1',
    type: 'Webinar',
    owner: 'Sean Gillespie',
    revision: 1,
    receivedAt: DEMO_NOW,
    stage: 'Intake',
    priority: 'High',
    rawRequest: seed ? 'A webinar for ops leaders in the US and Germany. Budget ceiling $40k.' : '',
    claim: 'cuts review time in half',
    claimApproved: false,
    brief: {
      objective: 'Invite operations leaders',
      audience: 'Named enterprise accounts',
      exclusions: '',
      proposition: APPROVED_CLAIM,
      cta: '',
      strategy: '',
      successMetric: 'Accepted meetings',
      channelOwners: 'Global campaign owner',
      dependencies: 'Local copy approval',
      measurementOwner: 'Marketing Ops',
      spendCap: seed ? 40000 : 0,
      requestedLaunch: '2026-12-08',
    },
    assets: seed ? seedAssets() : [],
    markets: [],
    budget: { social: seed ? 20000 : 0, search: seed ? 12000 : 0, production: seed ? 8000 : 0 },
    audit: [],
    receipts: [],
  };
}
function review(c: Campaign, request = c.rawRequest): Omit<IntakeRevision, 'revision' | 'humanEdits'> {
  const context = intakeContext(c, request, !c.rawRequest);
  const proposed = draftProposal(context);
  const reviewed = proposalValues(proposed);
  return {
    request,
    proposed,
    reviewed,
    provider: 'Demo draft',
    decision: 'accepted',
    confirmed: [],
    reason: '',
    priority: priorityScore(reviewed, DEMO_NOW).priority,
    overrideReason: '',
  };
}

describe('manual proposal boundary', () => {
  const c = campaign();
  const context = intakeContext(c, c.rawRequest, false);
  const valid = {
    campaignId: c.id,
    fields: { proposition: { value: APPROVED_CLAIM, source: APPROVED_SOURCE } },
    assetIds: [c.assets[0].id],
  };
  it('exports the actual request, allowed source values, assets and schema', () => {
    const prompt = claudePrompt(context);
    for (const value of [c.rawRequest, APPROVED_SOURCE, c.assets[0].id, 'additionalProperties', 'campaignId'])
      expect(prompt).toContain(value);
    expect(parseProposal(JSON.stringify(valid), context)).toEqual(valid);
    expect(parseProposal(JSON.stringify(draftProposal(context)), context)).toEqual(draftProposal(context));
  });
  it.each([
    ['malformed JSON', '{'],
    ['another campaign', JSON.stringify({ ...valid, campaignId: 'other' })],
    ['unknown asset', JSON.stringify({ ...valid, assetIds: ['made-up'] })],
    ['unverified evidence', JSON.stringify({ ...valid, fields: { proposition: { value: APPROVED_CLAIM, source: 'missing' } } })],
    ['invented field', JSON.stringify({ ...valid, fields: { launchNow: { value: 'yes', source: 'brief-1' } } })],
    [
      'invented figure',
      JSON.stringify({ ...valid, fields: { proposition: { value: 'Cut review time by 40%.', source: APPROVED_SOURCE } } }),
    ],
    [
      'invented verbal claim',
      JSON.stringify({ ...valid, fields: { proposition: { value: 'Cuts review time in half', source: APPROVED_SOURCE } } }),
    ],
    [
      'unsupported source/value pair',
      JSON.stringify({ ...valid, fields: { proposition: { value: APPROVED_CLAIM, source: 'request-1' } } }),
    ],
  ])('rejects %s and preserves the canonical record', (_, text) => {
    const before = structuredClone(c);
    expect(() => parseProposal(text, context)).toThrow();
    expect(c).toEqual(before);
  });
  it('accepts a Claude extraction grounded in the original request', () => {
    const patch = { ...valid, fields: { audience: { value: 'ops leaders', source: 'request-1' } } };
    expect(parseProposal(JSON.stringify(patch), context)).toEqual(patch);
    expect(fieldEvidence(context, patch, 'audience').requiresConfirmation).toBe(true);
  });
  it('keeps unrelated amounts, dates and pronouns out of operational fields', () => {
    const other = intakeContext(campaign(false), 'Help us book a room. The agency fee is $400 due 2026-12-05.', true);
    const v = proposalValues(draftProposal(other));
    expect(v.launch).toBe('');
    expect(v.spendCap).toBe('');
    expect(v.regions).toBe('');
  });
  it('preserves explicit unknowns', () => {
    const patch = { ...valid, fields: { audience: { value: '', source: null } } };
    expect(parseProposal(JSON.stringify(patch), context)).toEqual(patch);
  });
});

describe('campaign intake transitions', () => {
  it('requires the two assumptions to be confirmed, stores edits and provenance, and creates independent market records', () => {
    const c = campaign();
    const draft = review(c);
    expect(fieldEvidence(intakeContext(c, c.rawRequest, false), draft.proposed, 'audience').requiresConfirmation).toBe(true);
    expect(() => recordDecision(c, draft)).toThrow(/confirm/i);
    draft.reviewed.audience = 'West coast enterprise accounts';
    draft.confirmed = ['audience', 'successMetric'];
    const next = recordDecision(c, draft);
    expect(next.brief.audience).toBe(draft.reviewed.audience);
    expect(next.intake?.history[0].humanEdits).toEqual({ audience: draft.reviewed.audience });
    expect(next.intake?.history[0].proposed.fields.audience?.value).toBe(c.brief.audience);
    expect(next.intake?.acceptedRevision).toBe(next.revision);
    expect(next.assets[1].status).toBe('Needs review');
    expect(next.markets.map((m) => m.region)).toEqual(['US', 'DE']);
    expect(next.markets[0].flightUTC).toBe('2026-12-08T18:00:00.000Z');
  });
  it('turns an incomplete original request into a new accepted campaign with persisted review history', () => {
    const c = campaign(false);
    const request = 'A community roundtable for the US. Budget ceiling $2k.';
    const draft = review(c, request);
    expect(draft.reviewed.spendCap).toBe('2000');
    expect(draft.reviewed.audience).toBe('');
    expect(invalidFields(draft.reviewed, [], [])).toContain('measurementOwner');
    const pending = recordDecision(c, { ...draft, decision: 'more-info', reason: 'Confirm the audience and launch date.' });
    expect(pending.stage).toBe('Needs information');
    expect(pending.intake?.acceptedRevision).toBeNull();
    const complete = {
      ...draft,
      reviewed: {
        ...draft.reviewed,
        name: 'Community roundtable',
        audience: 'Community managers',
        launch: '2027-06-14',
        channelOwners: 'Event team',
        dependencies: 'None',
        successMetric: 'Accepted invitations',
        measurementOwner: 'Ops',
        proposition: 'Meet local peers.',
      },
    };
    complete.priority = priorityScore(complete.reviewed, DEMO_NOW).priority;
    const accepted = recordDecision(pending, complete);
    const restored = JSON.parse(JSON.stringify(accepted)) as Campaign;
    expect(restored.intake?.originalRequest).toBe(request);
    expect(restored.intake?.history).toHaveLength(2);
    expect(restored.intake?.acceptedRevision).toBe(restored.revision);
    expect(restored.markets[0].flightUTC).toBe('2027-06-14T17:00:00.000Z');
  });
  it('requires reasons when deferring or overriding priority and rejects invalid dates and caps', () => {
    const c = campaign(),
      draft = review(c);
    draft.confirmed = ['audience', 'successMetric'];
    expect(() => recordDecision(c, { ...draft, decision: 'deferred' })).toThrow(/reason/i);
    expect(() => recordDecision(c, { ...draft, priority: 'Low' })).toThrow(/override/i);
    expect(() => recordDecision(c, { ...draft, reviewed: { ...draft.reviewed, launch: '2026-02-30' } })).toThrow(/launch/i);
    expect(() => recordDecision(c, { ...draft, reviewed: { ...draft.reviewed, spendCap: '39999' } })).toThrow(/plan exceeds/i);
    const next = recordDecision(c, {
      ...draft,
      decision: 'deferred',
      reason: 'Awaiting capacity',
      priority: 'Low',
      overrideReason: 'SME unavailable',
    });
    expect(next.stage).toBe('Deferred');
    expect(next.brief).toEqual(c.brief);
    expect(next.intake?.history.at(-1)?.overrideReason).toBe('SME unavailable');
  });
});
