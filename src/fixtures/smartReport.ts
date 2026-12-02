import type { SmartReport } from '../types';

/**
 * A synthetic Smart Report for Meridian Works' Marketing department.
 *
 * The structure follows the documented feature (Analytics > Smart reports), read on
 * 2026-11-30: a scope, a range of up to 28 days, sections such as Workstreams,
 * Task outcomes, Most common pain points, Inefficiencies and Recommendations, and
 * units of sessions and spend at list price. Attribution to individuals is off.
 *
 * Every number, label inside a section and session summary is invented. Claude did
 * not generate this report, and the on-screen layout is Fieldwork's own.
 */
export const SMART_REPORT: SmartReport = {
  id: 'smart-report-meridian-marketing',
  synthetic: true,
  title: 'Marketing: how the team uses Claude',
  scope: { kind: 'department', name: 'Marketing' },
  products: ['Chat'],
  period: { start: '2026-10-26', end: '2026-11-22', days: 28 },
  generatedOn: '2026-11-23',
  sharedBy: { name: 'Dana Whitfield', role: 'Owner' },
  attribution: 'off',
  workstreams: [
    { id: 'campaign-briefs', label: 'Campaign briefs', sessions: 570, spendUsd: 508.2 },
    { id: 'launch-copy', label: 'Launch and web copy', sessions: 442, spendUsd: 386.1 },
    { id: 'email-sequences', label: 'Email sequences', sessions: 313, spendUsd: 221.4 },
    { id: 'market-research', label: 'Competitor and market research', sessions: 258, spendUsd: 623.7 },
    { id: 'reporting', label: 'Reporting and summaries', sessions: 166, spendUsd: 247.5 },
    { id: 'other', label: 'Other', sessions: 91, spendUsd: 76.1 },
  ],
  deliverables: [
    { id: 'briefs', label: 'Briefs', count: 548 },
    { id: 'copy', label: 'Copy drafts', count: 611 },
    { id: 'emails', label: 'Emails', count: 402 },
    { id: 'research', label: 'Research summaries', count: 197 },
  ],
  outcomes: [
    { id: 'achieved', label: 'Achieved', sessions: 1104 },
    { id: 'reworked', label: 'Achieved after rework', sessions: 571 },
    { id: 'not-achieved', label: 'Not achieved', sessions: 165 },
  ],
  painPoints: [
    {
      id: 'context-repeated',
      label: 'Same background pasted in again',
      sessions: 212,
      note: 'The session opens with material used in earlier sessions.',
    },
    {
      id: 'heavy-revision',
      label: 'Output revised three or more times',
      sessions: 148,
      note: 'The report counts revisions. It does not say why.',
    },
    { id: 'connector', label: 'A connector that wasn’t set up', sessions: 37 },
    { id: 'tool-failure', label: 'Tool failures', sessions: 12 },
  ],
  inefficiencies: { sessions: 64, spendUsd: 41.8 },
  recommendations: [
    {
      id: 'rec-skill',
      title: 'Package campaign briefs as a shared skill',
      basis:
        'Campaign briefs are the largest workstream and follow a repeated pattern. In 168 of those sessions the same background was pasted in again.',
      workstreamId: 'campaign-briefs',
    },
    {
      id: 'rec-connector',
      title: 'Set up the document connector for Marketing',
      basis: '37 sessions stalled on a connector that wasn’t set up.',
    },
    {
      id: 'rec-research',
      title: 'Share the research workflow that already works',
      basis: 'Competitor and market research has the highest spend per session and a high share of achieved outcomes.',
      workstreamId: 'market-research',
    },
  ],
  focus: {
    workstreamId: 'campaign-briefs',
    outcomes: [
      { id: 'achieved', label: 'Achieved', sessions: 302 },
      { id: 'reworked', label: 'Achieved after rework', sessions: 211 },
      { id: 'not-achieved', label: 'Not achieved', sessions: 57 },
    ],
    painPoints: [
      { id: 'context-repeated', label: 'Same background pasted in again', sessions: 168 },
      { id: 'heavy-revision', label: 'Output revised three or more times', sessions: 97 },
    ],
    sessions: [
      {
        id: 'session-1',
        summary:
          'Drafted a launch brief for Relay 3.0. The session opened with the audience notes and the brief template pasted in. The section on product claims was revised four times before the brief was exported.',
        product: 'Chat',
        date: '2026-11-17',
        outputType: 'Brief',
        costUsd: 3.42,
      },
      {
        id: 'session-2',
        summary:
          'Adapted an earlier brief for a partner webinar. Most of the session was spent re-entering positioning and correcting figures in the draft.',
        product: 'Chat',
        date: '2026-11-12',
        outputType: 'Brief',
        costUsd: 2.87,
      },
      {
        id: 'session-3',
        summary: 'Produced a short brief for a pricing update from a pasted template. One revision, then exported.',
        product: 'Chat',
        date: '2026-11-05',
        outputType: 'Brief',
        costUsd: 1.16,
      },
    ],
  },
};

/**
 * The question a seller might take from each workstream. Scripted, and used on the
 * welcome page to show the one idea behind the guide: a line in a report becomes a
 * question for the customer.
 */
export const SIGNAL_QUESTIONS: Record<string, { reading: string; question: string }> = {
  'campaign-briefs': {
    reading: 'The largest workstream, and the same background gets pasted in again and again.',
    question: 'Can you walk me through the last campaign brief, from first draft to sign-off? Where did it get sent back?',
  },
  'launch-copy': {
    reading: 'A lot of sessions, and many need a second pass.',
    question: 'When launch copy needs rework, what is usually wrong with the first draft?',
  },
  'email-sequences': {
    reading: 'Steady volume at a low cost per session.',
    question: 'Who decides an email sequence is ready to send, and what do they check?',
  },
};
