import type { SmartReport, SmartReportCount, SmartReportWorkstream } from '../types';
import { percent } from './analytics';

/** Derivations for the synthetic Smart Report. Every figure on screen comes through here. */

export interface WorkstreamRow extends SmartReportWorkstream {
  sessionShare: number;
  spendShare: number;
  avgSpendUsd: number;
  isFocus: boolean;
}

export interface SmartReportSummary {
  sessions: number;
  spendUsd: number;
  avgSpendUsd: number;
  workstreams: WorkstreamRow[];
  focus: WorkstreamRow;
  /** Share of the focus workstream's sessions that needed rework or were not achieved. */
  focusNotCleanShare: number;
  focusRepeatedContext: number;
}

export function summarizeSmartReport(report: SmartReport): SmartReportSummary {
  const sessions = report.workstreams.reduce((n, w) => n + w.sessions, 0);
  const spendUsd = report.workstreams.reduce((n, w) => n + w.spendUsd, 0);
  const workstreams = [...report.workstreams]
    .sort((a, b) => b.sessions - a.sessions)
    .map((w) => ({
      ...w,
      sessionShare: percent(w.sessions, sessions) ?? 0,
      spendShare: percent(w.spendUsd, spendUsd) ?? 0,
      avgSpendUsd: w.sessions > 0 ? w.spendUsd / w.sessions : 0,
      isFocus: w.id === report.focus.workstreamId,
    }));
  const focus = workstreams.find((w) => w.isFocus) ?? workstreams[0];
  const clean = report.focus.outcomes.find((o) => o.id === 'achieved')?.sessions ?? 0;
  return {
    sessions,
    spendUsd,
    avgSpendUsd: sessions > 0 ? spendUsd / sessions : 0,
    workstreams,
    focus,
    focusNotCleanShare: percent(focus.sessions - clean, focus.sessions) ?? 0,
    focusRepeatedContext: report.focus.painPoints.find((p) => p.id === 'context-repeated')?.sessions ?? 0,
  };
}

export function totalOf(counts: SmartReportCount[]): number {
  return counts.reduce((n, c) => n + c.sessions, 0);
}

export function formatUsd(value: number, digits = 0): string {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}
