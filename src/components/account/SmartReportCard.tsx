import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatDate, formatDateRange } from '../../lib/format';
import { percent } from '../../rules/analytics';
import { formatCount, formatUsd, totalOf, type SmartReportSummary } from '../../rules/smartReport';
import type { SmartReport, SmartReportCount } from '../../types';
import { Collapse, CountUp } from '../ui/motion';
import { Tag } from '../ui/primitives';

/**
 * A synthetic Smart Report. The sections, units and sharing rules follow the
 * documented feature. The layout is Fieldwork's own and the numbers are invented,
 * which the card says on its face.
 *
 * Marks follow the validated chart palette: terracotta for sessions, blue for
 * spend. Every bar has its figure beside it, so nothing is read by colour alone.
 */

type TabId = 'workstreams' | 'outcomes' | 'pain-points' | 'recommendations';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'workstreams', label: 'Workstreams' },
  { id: 'outcomes', label: 'Task outcomes' },
  { id: 'pain-points', label: 'Most common pain points' },
  { id: 'recommendations', label: 'Recommendations' },
];

const OUTCOME_CLASS: Record<string, string> = {
  achieved: 'bg-chart-project',
  reworked: 'bg-chart-focus',
  'not-achieved': 'bg-ink',
};

function Outcomes({ counts, label }: { counts: SmartReportCount[]; label: string }) {
  const total = totalOf(counts);
  return (
    <div>
      <div
        className="flex h-2.5 w-full gap-[2px]"
        role="img"
        aria-label={`${label}. ${counts.map((c) => `${c.label}: ${c.sessions} of ${total} sessions`).join('. ')}.`}
      >
        {counts.map((c, i) => (
          <span
            key={c.id}
            className={cn('origin-bar h-full min-w-[4px] first:rounded-l-full last:rounded-r-full', OUTCOME_CLASS[c.id])}
            style={{ flexGrow: c.sessions, flexBasis: 0, ['--i' as string]: i }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5">
        {counts.map((c) => (
          <li key={c.id} className="flex items-center gap-2 text-[13px]">
            <span aria-hidden="true" className={cn('h-2.5 w-2.5 rounded-[3px]', OUTCOME_CLASS[c.id])} />
            {c.label}
            <span className="tabular font-semibold">{formatCount(c.sessions)}</span>
            <span className="tabular text-ink-2">{percent(c.sessions, total)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RankedCounts({ counts, of }: { counts: SmartReportCount[]; of: number }) {
  const max = Math.max(...counts.map((c) => c.sessions));
  return (
    <ul className="flex flex-col gap-3">
      {counts.map((c, i) => (
        <li key={c.id}>
          <p className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span>{c.label}</span>
            <span className="tabular shrink-0 text-ink-2">
              <span className="font-semibold text-ink">{formatCount(c.sessions)}</span> sessions, {percent(c.sessions, of)}%
            </span>
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface">
            <span
              className="origin-bar block h-full rounded-full bg-ink-2"
              style={{ width: `${(c.sessions / max) * 100}%`, ['--i' as string]: i }}
            />
          </div>
          {c.note && <p className="mt-1 text-[12.5px] text-ink-2">{c.note}</p>}
        </li>
      ))}
    </ul>
  );
}

interface Props {
  report: SmartReport;
  summary: SmartReportSummary;
  selected: string | null;
  onSelect: (workstreamId: string) => void;
}

export function SmartReportCard({ report, summary, selected, onSelect }: Props) {
  const [tab, setTab] = useState<TabId>('workstreams');
  const maxShare = Math.max(...summary.workstreams.flatMap((w) => [w.sessionShare, w.spendShare]));
  const selectedRow = summary.workstreams.find((w) => w.id === selected) ?? null;

  return (
    <section
      className="overflow-hidden rounded-[20px] border border-rule-strong bg-paper shadow-float"
      aria-labelledby="smart-report-title"
      data-testid="smart-report"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-surface-soft px-5 py-2.5 sm:px-6">
        <p className="flex items-center gap-1 text-[12.5px] text-ink-2">
          Analytics <ChevronRight size={13} aria-hidden="true" /> Smart reports
        </p>
        <Tag tone="ochre" title="The structure follows the documented feature. The numbers and layout are Fieldwork’s.">
          Synthetic report, modeled on the real feature
        </Tag>
      </div>

      <div className="px-5 pt-5 sm:px-6">
        <h2 id="smart-report-title" className="font-display text-[26px]">
          {report.title}
        </h2>
        <p className="mt-1.5 text-[13px] leading-snug text-ink-2" data-testid="smart-report-scope">
          {report.scope.name} department, {report.products.join(', ')}. {formatDateRange(report.period.start, report.period.end)},{' '}
          {report.period.days} days. Shared by {report.sharedBy.name} ({report.sharedBy.role}) on {formatDate(report.generatedOn)}, with
          attribution to individuals {report.attribution}.
        </p>

        <dl className="mt-5 grid grid-cols-3 divide-x divide-rule border-y border-rule">
          {[
            { label: 'Sessions analysed', node: <CountUp value={summary.sessions} /> },
            { label: 'Spend at list price', node: <CountUp value={summary.spendUsd} format={(n) => formatUsd(n)} /> },
            { label: 'Average per session', node: <CountUp value={summary.avgSpendUsd} format={(n) => formatUsd(n, 2)} /> },
          ].map((stat, i) => (
            <div key={stat.label} className={cn('py-3.5', i > 0 && 'pl-4 sm:pl-6')}>
              <dt className="text-[12.5px] text-ink-2">{stat.label}</dt>
              <dd className="mt-0.5 text-[24px] leading-tight font-semibold sm:text-[28px]">{stat.node}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div role="tablist" aria-label="Report sections" className="scroll-quiet mt-4 flex gap-1 overflow-x-auto px-4 sm:px-5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`report-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="report-panel"
            onClick={() => setTab(t.id)}
            data-testid={`report-tab-${t.id}`}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-[13px] whitespace-nowrap transition-colors duration-200',
              tab === t.id ? 'bg-ink font-semibold text-canvas' : 'text-ink-2 hover:bg-surface-soft hover:text-ink',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="report-panel" role="tabpanel" aria-labelledby={`report-tab-${tab}`} className="px-5 pt-4 pb-5 sm:px-6" key={tab}>
        {tab === 'workstreams' && (
          <div className="animate-fade">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] text-ink-2">Share of sessions and share of spend, side by side. Choose a workstream to open it.</p>
              <ul className="flex gap-4 text-[12.5px] text-ink-2" aria-label="Legend">
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-chart-focus" /> Sessions
                </li>
                <li className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-chart-project" /> Spend
                </li>
              </ul>
            </div>
            <ul className="flex flex-col">
              {summary.workstreams.map((w, i) => {
                const on = selected === w.id;
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => onSelect(w.id)}
                      data-testid={`ws-${w.id}`}
                      className={cn(
                        'grid w-full grid-cols-1 items-center gap-x-5 gap-y-1.5 rounded-xl px-3 py-2.5 text-left transition-colors duration-200 sm:grid-cols-[210px_minmax(0,1fr)_92px]',
                        on ? 'bg-terracotta-wash' : 'hover:bg-surface-soft',
                      )}
                    >
                      <span className={cn('text-[14px]', on && 'font-semibold')}>{w.label}</span>
                      <span className="flex flex-col gap-1">
                        {[
                          { share: w.sessionShare, className: 'bg-chart-focus', label: 'sessions' },
                          { share: w.spendShare, className: 'bg-chart-project', label: 'spend' },
                        ].map((bar) => (
                          <span key={bar.label} className="flex items-center gap-2">
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
                              <span
                                className={cn(
                                  'origin-bar block h-full rounded-full transition-opacity duration-300',
                                  bar.className,
                                  selected !== null && !on && 'opacity-45',
                                )}
                                style={{ width: `${(bar.share / maxShare) * 100}%`, ['--i' as string]: i }}
                              />
                            </span>
                            <span className="tabular w-9 text-right text-[12px] text-ink-2">{bar.share}%</span>
                          </span>
                        ))}
                      </span>
                      <span className="tabular text-[13px] text-ink-2 sm:text-right">{formatCount(w.sessions)} sessions</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <Collapse open={selectedRow !== null}>
              {selectedRow && (
                <div className="mt-3 rounded-2xl border border-rule bg-canvas px-4 py-4 sm:px-5" data-testid="ws-drilldown">
                  <p className="text-[14px]">
                    <span className="font-semibold">{selectedRow.label}.</span>{' '}
                    <span className="tabular text-ink-2">
                      {formatCount(selectedRow.sessions)} sessions, {formatUsd(selectedRow.spendUsd)} at list price,{' '}
                      {formatUsd(selectedRow.avgSpendUsd, 2)} a session.
                    </span>
                  </p>
                  {selectedRow.isFocus ? (
                    <div className="mt-4 grid gap-x-8 gap-y-5 lg:grid-cols-2">
                      <div>
                        <p className="eyebrow mb-2">Task outcomes</p>
                        <Outcomes counts={report.focus.outcomes} label={`Task outcomes for ${selectedRow.label}`} />
                        <p className="eyebrow mt-5 mb-2">Most common pain points</p>
                        <RankedCounts counts={report.focus.painPoints} of={selectedRow.sessions} />
                      </div>
                      <div>
                        <p className="eyebrow mb-2">Sessions, ranked by cost</p>
                        <ul className="flex flex-col gap-2.5">
                          {report.focus.sessions.map((session) => (
                            <li key={session.id} className="rounded-xl border border-rule bg-paper px-3.5 py-3">
                              <p className="text-[13px] leading-snug">{session.summary}</p>
                              <p className="tabular mt-1.5 text-[12px] text-ink-2">
                                User, {session.product}, {formatDate(session.date)}, {session.outputType}, {formatUsd(session.costUsd, 2)}
                              </p>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-[12px] text-ink-2">Attribution is off, so each session shows “User”.</p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-[13px] text-ink-2">
                      This demo follows one workstream in depth. {summary.focus.label} is the largest, so the guide opens that one.
                    </p>
                  )}
                </div>
              )}
            </Collapse>
          </div>
        )}

        {tab === 'outcomes' && (
          <div className="animate-fade">
            <p className="mb-3 text-[13px] text-ink-2">Across every workstream in scope.</p>
            <Outcomes counts={report.outcomes} label="Task outcomes for all sessions" />
          </div>
        )}

        {tab === 'pain-points' && (
          <div className="animate-fade">
            <RankedCounts counts={report.painPoints} of={summary.sessions} />
            <p className="mt-4 border-t border-rule pt-3 text-[13px] text-ink-2">
              Inefficiencies: {report.inefficiencies.sessions} sessions produced nothing usable, {formatUsd(report.inefficiencies.spendUsd)}{' '}
              at list price. Shown as an aggregate only.
            </p>
          </div>
        )}

        {tab === 'recommendations' && (
          <ol className="flex animate-fade flex-col">
            {report.recommendations.map((r, i) => (
              <li key={r.id} className="grid grid-cols-[28px_1fr] gap-x-2 border-t border-rule py-3 first:border-t-0 first:pt-0">
                <span className="font-display text-[22px] leading-none text-terracotta-deep">{i + 1}</span>
                <div>
                  <p className="text-[14.5px] font-semibold">{r.title}</p>
                  <p className="mt-0.5 text-[13px] leading-snug text-ink-2">{r.basis}</p>
                  {r.workstreamId === report.focus.workstreamId && (
                    <button
                      type="button"
                      className="mt-2 text-[13px] font-semibold text-terracotta-deep underline underline-offset-4"
                      onClick={() => {
                        setTab('workstreams');
                        onSelect(r.workstreamId!);
                      }}
                    >
                      Open this workstream
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <p className="border-t border-rule bg-surface-soft px-5 py-2.5 text-[12px] leading-snug text-ink-2 sm:px-6">
        Smart reports read a sample of transcripts in scope. They are not designed for evaluating individual performance.
      </p>
    </section>
  );
}
