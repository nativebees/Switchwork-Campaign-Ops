import { formatDate, formatDateRange } from '../lib/format';
import { DEMO_NOW, PRIMARY_ID, type Campaign } from './types';

type Budget = Campaign['budget'];
export type OptimizationStatus = 'proposed' | 'amended' | 'held' | 'rejected' | 'approved';
export type Optimization = {
  status: OptimizationStatus;
  amount: number;
  owner: string;
  hypothesis: string;
  measure: string;
  reviewDate: string;
  decisionDate: string | null;
  rationale: string;
  beforeApproval?: Budget;
};

export interface PilotRow {
  channel: string;
  spend: number | null;
  registrations: number | null;
  meetings: number | null;
}

export const PILOT = {
  id: 'pilot-us-2026-11-29',
  start: '2026-11-23',
  end: '2026-11-29',
  snapshot: '30 Nov 2026 at 17:00 UTC',
  deduplicated: 2,
  attributed: [
    { channel: 'Paid social', spend: 4800, registrations: 80, meetings: 8 },
    { channel: 'Search', spend: 3600, registrations: 45, meetings: 9 },
  ],
  unattributed: { channel: 'Unattributed', spend: null, registrations: 5, meetings: null },
} as const satisfies {
  id: string;
  start: string;
  end: string;
  snapshot: string;
  deduplicated: number;
  attributed: readonly PilotRow[];
  unattributed: PilotRow;
};

export const pilotWindow = formatDateRange(PILOT.start, PILOT.end);
export const MAX_TEST_USD = 2000;

export function divide(value: number | null, denominator: number | null): number | null {
  if (value === null || denominator === null || denominator <= 0) return null;
  return value / denominator;
}

export function pilotMetrics(row: PilotRow) {
  return {
    registrationCost: divide(row.spend, row.registrations),
    meetingCost: divide(row.spend, row.meetings),
    conversionRate: divide(row.meetings, row.registrations),
  };
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const percentage = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });

export const money = (value: number) => currency.format(value).replace(/\.00$/, '');
export const displayCost = (value: number | null) => (value === null ? 'Insufficient data' : money(value));
export const displayRate = (value: number | null) => (value === null ? 'Insufficient data' : percentage.format(value));
export const budgetTotal = (budget: Budget) => budget.social + budget.search + budget.production;

export const attributedRegistrations = PILOT.attributed.reduce((sum, row) => sum + row.registrations, 0);
export const acceptedMeetings = PILOT.attributed.reduce((sum, row) => sum + row.meetings, 0);
export const uniqueRegistrations = attributedRegistrations + PILOT.unattributed.registrations;
export const coverage = displayRate(divide(attributedRegistrations, uniqueRegistrations));

export function proposedTest(owner: string): Optimization {
  return {
    status: 'proposed',
    amount: MAX_TEST_USD,
    owner,
    decisionDate: null,
    reviewDate: '2026-12-22',
    hypothesis: 'Shifting a small share of paid social spend to search may lower the cost of a Sales-accepted meeting.',
    measure: 'Cost per Sales-accepted meeting by channel (USD)',
    rationale: '',
  };
}

export function previewBudget(budget: Budget, amount: number): Budget {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_TEST_USD) {
    throw new Error('Enter a whole-dollar transfer from $1 to $2,000.');
  }
  if (amount > budget.social) throw new Error('The transfer exceeds the paid social allocation.');
  return { ...budget, social: budget.social - amount, search: budget.search + amount };
}

export function nextAction(decision: Optimization): string {
  switch (decision.status) {
    case 'approved':
      return `Send the updated buyer sheet to the media agency. Review the test results against “${decision.measure}” on ${formatDate(decision.reviewDate)}.`;
    case 'held':
      return 'Marketing Ops and Analytics should reconcile five untagged registrations, then return the test for review.';
    case 'rejected':
      return 'Retain the current media allocations and record the channel comparison at the next review.';
    default:
      return 'Review the five untagged registrations, then approve, amend or hold the next-flight test.';
  }
}

export const decisionLabel: Record<OptimizationStatus, string> = {
  proposed: 'Awaiting decision',
  amended: 'Amended',
  approved: 'Approved',
  rejected: 'Rejected',
  held: 'On hold',
};

export function decisionSentence(decision: Optimization) {
  const move = `${money(decision.amount)} from paid social to search`;
  switch (decision.status) {
    case 'proposed':
      return `Propose moving ${move} in the next flight.`;
    case 'amended':
      return `An amended transfer of ${move} is awaiting approval.`;
    case 'approved':
      return `Approved the transfer of ${move} in the next flight.`;
    case 'held':
      return `Held the transfer of ${move} pending measurement QA.`;
    case 'rejected':
      return `Rejected the transfer of ${move} in the next flight.`;
  }
}

export function leadershipReadout(campaign: Campaign, decision: Optimization): string {
  const evidence = PILOT.attributed.map((row) => {
    const metrics = pilotMetrics(row);
    return `| ${row.channel} | ${money(row.spend)} | ${row.registrations} | ${row.meetings} | ${displayCost(metrics.registrationCost)} | ${displayCost(metrics.meetingCost)} | ${displayRate(metrics.conversionRate)} |`;
  });
  const plan = campaign.budget;
  const sections = [
    `# ${campaign.name} — weekly leadership readout`,
    `Prior US pilot · ${pilotWindow} · Synthetic data  \nCampaign ${campaign.id} · Revision ${campaign.revision}`,
    `## Decision\n\n${decisionSentence(decision)}`,
    [
      '| Owner | Decision date | Review date |',
      '| --- | --- | --- |',
      `| ${decision.owner.replaceAll('|', '\\|')} | ${decision.decisionDate ? formatDate(decision.decisionDate) : 'Pending'} | ${formatDate(decision.reviewDate)} |`,
    ].join('\n'),
    '## Supporting evidence',
    [
      '| Channel | Spend | Registrations | Accepted meetings | USD / registration | USD / accepted meeting | Registration to meeting |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...evidence,
    ].join('\n'),
    `Unit costs divide media spend in USD by the registrations or accepted meetings attributed to each channel. The last tagged registration touch supplies the channel. Sales acceptance comes from a matching registration ID in the CRM snapshot on ${PILOT.snapshot}.`,
    '## Limitation',
    `This observational pilot yielded ${acceptedMeetings} accepted meetings. Five registrations have no UTM source (${coverage} coverage). The counts exclude ${PILOT.deduplicated} duplicate lead records. ${campaign.brief.measurementOwner || 'Marketing Ops and Analytics'} owns reconciliation.`,
    '## Next flight',
    `${decision.hypothesis} The team will measure ${decision.measure}.`,
    `The ${money(budgetTotal(plan))} plan includes ${money(plan.social)} paid social, ${money(plan.search)} search and ${money(plan.production)} production.`,
    decision.rationale ? `**Decision note** ${decision.rationale}` : '',
    nextAction(decision),
  ];
  return sections.filter(Boolean).join('\n\n') + '\n';
}

export function decideTest(
  campaign: Campaign,
  action: Exclude<OptimizationStatus, 'proposed'>,
  edits: Partial<Pick<Optimization, 'amount' | 'owner' | 'reviewDate' | 'hypothesis' | 'measure' | 'rationale'>> = {},
): Campaign {
  if (campaign.id !== PRIMARY_ID) throw new Error('This pilot is linked only to The Review Desk.');
  const current = campaign.optimization ?? proposedTest(campaign.owner);
  if (current.status === 'approved' || (current.status === action && action !== 'amended')) return campaign;
  if (current.status === 'rejected' && action !== 'amended') throw new Error('Amend the rejected test before submitting a new decision.');
  const next = { ...current, ...edits, status: action, decisionDate: DEMO_NOW.slice(0, 10) };
  const preview = action === 'approved' || action === 'amended' ? previewBudget(campaign.budget, next.amount) : campaign.budget;
  if (!next.owner.trim() || !next.hypothesis.trim() || !next.measure.trim()) {
    throw new Error('Enter an owner, hypothesis and success measure.');
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(next.reviewDate) ||
    Number.isNaN(Date.parse(next.reviewDate)) ||
    new Date(next.reviewDate).toISOString().slice(0, 10) !== next.reviewDate ||
    next.reviewDate <= DEMO_NOW.slice(0, 10)
  ) {
    throw new Error('Choose a review date after the decision date.');
  }
  if (action === 'approved') next.beforeApproval = { ...campaign.budget };
  const text = decisionSentence(next) + (next.rationale ? ` ${next.rationale}` : '');
  return {
    ...campaign,
    optimization: next,
    budget: action === 'approved' ? preview : campaign.budget,
    revision: campaign.revision + (action === 'approved' ? 1 : 0),
    audit: [...campaign.audit, { at: DEMO_NOW, owner: next.owner, text }],
  };
}
