import { describe, expect, it } from 'vitest';
import { seedCampaigns } from './model';
import { buyerCsv } from './studioRules';
import { DEMO_NOW } from './types';
import {
  PILOT,
  budgetTotal,
  coverage,
  decideTest,
  displayCost,
  displayRate,
  leadershipReadout,
  pilotMetrics,
  previewBudget,
  proposedTest,
  uniqueRegistrations,
} from './performanceRules';

describe('weekly performance review', () => {
  it('calculates the four pilot unit costs and the registration-to-meeting rates', () => {
    expect(PILOT.attributed.map(pilotMetrics)).toEqual([
      { registrationCost: 60, meetingCost: 600, conversionRate: 0.1 },
      { registrationCost: 80, meetingCost: 400, conversionRate: 0.2 },
    ]);
    expect(PILOT.unattributed.registrations).toBe(5);
    expect(coverage).toBe('96.2%');
    expect(uniqueRegistrations).toBe(130);
  });

  it('distinguishes observed zero, missing denominators, and unassigned spend', () => {
    const empty = { channel: 'No records', spend: 0, registrations: 0, meetings: null };
    const zero = { channel: 'Zero spend', spend: 0, registrations: 2, meetings: 0 };
    expect(displayCost(pilotMetrics(empty).registrationCost)).toBe('Insufficient data');
    expect(displayCost(pilotMetrics(PILOT.unattributed).registrationCost)).toBe('Insufficient data');
    expect(displayCost(pilotMetrics(zero).registrationCost)).toBe('$0');
    expect(displayRate(pilotMetrics(zero).conversionRate)).toBe('0%');
    expect(displayCost(pilotMetrics(zero).meetingCost)).toBe('Insufficient data');
  });

  it('approves once and exports the resulting allocations without rewriting pilot results', () => {
    const campaign = seedCampaigns()[0];
    const pilotBefore = JSON.stringify(PILOT);
    const result = decideTest(campaign, 'approved');
    expect(result.budget).toEqual({ social: 18000, search: 14000, production: 8000 });
    expect(budgetTotal(result.budget)).toBe(40000);
    expect(result.audit).toHaveLength(campaign.audit.length + 1);
    expect(result.revision).toBe(campaign.revision + 1);
    expect(result.optimization?.decisionDate).toBe(DEMO_NOW.slice(0, 10));
    expect(result.optimization?.beforeApproval).toEqual(campaign.budget);
    expect(buyerCsv(result)).toContain(',18000,');
    expect(buyerCsv(result)).toContain(',14000,');
    expect(buyerCsv(result)).toContain(',8000,');
    expect(decideTest(result, 'approved')).toBe(result);
    expect(JSON.stringify(PILOT)).toBe(pilotBefore);
    const readout = leadershipReadout(result, result.optimization!);
    for (const item of ['$2,000', '$60', '$600', '$80', '$400', 'Five registrations', '$18,000', 'Review date']) {
      expect(readout).toContain(item);
    }
  });

  it('allows holds, rejections and a reviewed amendment without moving spend', () => {
    const campaign = seedCampaigns()[0];
    const held = decideTest(campaign, 'held');
    expect(held.budget).toEqual(campaign.budget);
    const rejected = decideTest(held, 'rejected');
    expect(rejected.optimization?.status).toBe('rejected');
    expect(() => decideTest(rejected, 'approved')).toThrow(/Amend/);
    const amended = decideTest(rejected, 'amended', { amount: 500, rationale: 'Limit the initial test.' });
    expect(amended.budget).toEqual(campaign.budget);
    expect(budgetTotal(decideTest(amended, 'approved').budget)).toBe(40000);
    expect(decideTest(amended, 'approved').budget.search).toBe(12500);
  });

  it('rejects invalid dates, over-cap tests and unrelated campaign records', () => {
    const campaign = seedCampaigns()[0];
    expect(() => previewBudget(campaign.budget, 2001)).toThrow(/\$2,000/);
    expect(() => previewBudget(campaign.budget, -10)).toThrow();
    expect(() => previewBudget({ ...campaign.budget, social: 100 }, 250)).toThrow(/allocation/);
    expect(() => decideTest(campaign, 'amended', { reviewDate: '2026-02-31' })).toThrow(/date/);
    expect(() => decideTest({ ...campaign, id: 'other' }, 'approved')).toThrow(/linked only/);
    expect(proposedTest(campaign.owner).decisionDate).toBeNull();
  });
});
