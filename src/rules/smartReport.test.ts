import { describe, expect, it } from 'vitest';
import { SIGNAL_QUESTIONS, SMART_REPORT } from '../fixtures/smartReport';
import { formatCount, formatUsd, summarizeSmartReport, totalOf } from './smartReport';

describe('summarizeSmartReport', () => {
  const summary = summarizeSmartReport(SMART_REPORT);

  it('derives every headline figure from the workstreams', () => {
    expect(summary.sessions).toBe(1840);
    expect(formatUsd(summary.spendUsd)).toBe('$2,063');
    expect(formatUsd(summary.avgSpendUsd, 2)).toBe('$1.12');
    expect(summary.workstreams.reduce((n, w) => n + w.sessions, 0)).toBe(summary.sessions);
  });

  it('ranks workstreams by sessions and marks the one the guide follows', () => {
    expect(summary.workstreams[0].id).toBe('campaign-briefs');
    expect(summary.focus.id).toBe('campaign-briefs');
    expect(summary.focus.sessionShare).toBe(31);
    expect(summary.workstreams.filter((w) => w.isFocus)).toHaveLength(1);
  });

  it('keeps the fixture internally consistent', () => {
    // Outcomes account for every session, in the whole report and in the drilldown.
    expect(totalOf(SMART_REPORT.outcomes)).toBe(summary.sessions);
    expect(totalOf(SMART_REPORT.focus.outcomes)).toBe(summary.focus.sessions);
    // A pain point can never be counted in more sessions than exist.
    for (const p of SMART_REPORT.focus.painPoints) expect(p.sessions).toBeLessThanOrEqual(summary.focus.sessions);
    for (const p of SMART_REPORT.painPoints) expect(p.sessions).toBeLessThanOrEqual(summary.sessions);
    expect(summary.focusRepeatedContext).toBe(168);
    expect(summary.focusNotCleanShare).toBe(47);
  });

  it('follows the documented limits of the feature', () => {
    expect(SMART_REPORT.synthetic).toBe(true);
    expect(SMART_REPORT.period.days).toBeLessThanOrEqual(28);
    expect(SMART_REPORT.attribution).toBe('off');
    // With attribution off, no session summary may name a person.
    for (const session of SMART_REPORT.focus.sessions) expect(session.summary).not.toMatch(/Dana|M\d\d/);
  });

  it('has a question for every workstream the welcome page offers', () => {
    for (const id of Object.keys(SIGNAL_QUESTIONS)) expect(SMART_REPORT.workstreams.some((w) => w.id === id)).toBe(true);
  });

  it('formats counts and money', () => {
    expect(formatCount(1840)).toBe('1,840');
    expect(formatUsd(0.887, 2)).toBe('$0.89');
  });

  it('does not divide by zero on an empty report', () => {
    const empty = summarizeSmartReport({ ...SMART_REPORT, workstreams: [{ ...SMART_REPORT.workstreams[0], sessions: 0, spendUsd: 0 }] });
    expect(empty.avgSpendUsd).toBe(0);
    expect(empty.workstreams[0].avgSpendUsd).toBe(0);
  });
});
