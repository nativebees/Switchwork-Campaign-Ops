import { useState, type FormEvent } from 'react';
import { Check, ChevronDown, ClipboardCheck, Download, FlaskConical, SlidersHorizontal } from 'lucide-react';
import { downloadText } from '../lib/download';
import { formatDate } from '../lib/format';
import { PRIMARY_ID, type Campaign, type CampaignProps } from './types';
import {
  PILOT,
  acceptedMeetings,
  attributedRegistrations,
  budgetTotal,
  coverage,
  decideTest,
  decisionLabel,
  displayCost,
  displayRate,
  leadershipReadout,
  MAX_TEST_USD,
  money,
  nextAction,
  pilotMetrics,
  pilotWindow,
  previewBudget,
  proposedTest,
  uniqueRegistrations,
  type Optimization,
  type OptimizationStatus,
  type PilotRow,
} from './performanceRules';
import './performance.css';

function Comparison() {
  const costs = PILOT.attributed.map(pilotMetrics);
  const comparisons = [
    { label: 'Cost per registration', values: costs.map((cost) => cost.registrationCost) },
    { label: 'Cost per accepted meeting', values: costs.map((cost) => cost.meetingCost) },
  ];
  return (
    <section className="sy-card sy-perf-card" aria-labelledby="comparison-title">
      <header className="sy-perf-card-header">
        <div>
          <p className="sy-perf-meta">Prior US pilot</p>
          <h3 id="comparison-title" className="sy-section-title">
            Channel economics
          </h3>
        </div>
        <span className="sy-perf-unit">USD</span>
      </header>
      <figure className="sy-perf-chart" aria-label="Cost comparison for two channels. Full values appear in the pilot records table.">
        {comparisons.map((group) => {
          const high = Math.max(1, ...group.values.map((value) => value ?? 0));
          return (
            <div className="sy-perf-chart-group" key={group.label}>
              <p className="sy-perf-chart-title">{group.label}</p>
              {PILOT.attributed.map((row, index) => (
                <div className="sy-perf-chart-row" key={row.channel}>
                  <span className="sy-perf-chart-label">{row.channel}</span>
                  <span className="sy-perf-bar-track" aria-hidden="true">
                    <span
                      className={index ? 'sy-perf-bar search' : 'sy-perf-bar'}
                      style={{ width: `${((group.values[index] ?? 0) / high) * 100}%` }}
                    />
                  </span>
                  <strong>{displayCost(group.values[index])}</strong>
                </div>
              ))}
            </div>
          );
        })}
        <p className="sy-perf-footnote">Each pair uses its own scale. Lower cost is better.</p>
      </figure>
      <p className="sy-perf-conclusion">
        Paid social generated cheaper registrations. Search converted {displayRate(costs[1].conversionRate)} of registrants into accepted
        meetings, compared with {displayRate(costs[0].conversionRate)} for paid social.
      </p>
    </section>
  );
}

function PilotTable() {
  const rows: readonly PilotRow[] = [...PILOT.attributed, PILOT.unattributed];
  return (
    <section className="sy-card sy-perf-card" aria-labelledby="records-title">
      <header className="sy-perf-card-header">
        <div>
          <h3 id="records-title" className="sy-section-title">
            Pilot records
          </h3>
          <p className="sy-perf-secondary">Synthetic US registration cohort · {pilotWindow}</p>
        </div>
      </header>
      <div className="sy-perf-table-wrap">
        <table className="sy-perf-table">
          <caption className="sr-only">Attributed and unattributed pilot measurements in US dollars</caption>
          <thead>
            <tr>
              <th scope="col">Metric</th>
              {rows.map((row) => (
                <th scope="col" key={row.channel}>
                  {row.channel}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['Media spend', (row: PilotRow) => (row.spend === null ? 'Unknown' : money(row.spend))],
                ['Registrations', (row: PilotRow) => row.registrations ?? 'Unknown'],
                ['Accepted meetings', (row: PilotRow) => row.meetings ?? 'Unknown'],
                ['Cost / registration', (row: PilotRow) => displayCost(pilotMetrics(row).registrationCost)],
                ['Cost / accepted meeting', (row: PilotRow) => displayCost(pilotMetrics(row).meetingCost)],
                ['Registration to meeting', (row: PilotRow) => displayRate(pilotMetrics(row).conversionRate)],
              ] as const
            ).map(([label, cell]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {rows.map((row) => (
                  <td key={row.channel}>{cell(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="sy-perf-details">
        <summary>
          Measurement notes <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <p>
          Each registration is assigned to its last tagged registration touch. A matching registration ID links a Sales-accepted meeting to
          its channel in the CRM snapshot on {PILOT.snapshot}.
        </p>
        <p>
          Unit costs divide channel spend in USD by its unique registrations or accepted meetings. Registration-to-meeting rate divides that
          channel’s accepted meetings by its registrations. Five untagged registrations sit outside the channel totals.
        </p>
      </details>
    </section>
  );
}

function Quality({ owner }: { owner: string }) {
  return (
    <section className="sy-card sy-perf-card" aria-labelledby="qa-title">
      <header className="sy-perf-card-header">
        <div>
          <p className="sy-perf-meta">Measurement QA</p>
          <h3 id="qa-title" className="sy-section-title">
            Attribution check
          </h3>
        </div>
        <ClipboardCheck size={21} aria-hidden="true" />
      </header>
      <dl className="sy-perf-qa">
        <div>
          <dt>UTM coverage</dt>
          <dd>
            {coverage}{' '}
            <small>
              {attributedRegistrations} / {uniqueRegistrations}
            </small>
          </dd>
        </div>
        <div>
          <dt>Untagged registrations</dt>
          <dd>{PILOT.unattributed.registrations}</dd>
        </div>
        <div>
          <dt>Duplicate leads merged</dt>
          <dd>{PILOT.deduplicated}</dd>
        </div>
      </dl>
      <p className="sy-perf-secondary">
        <strong>{owner || 'Marketing Ops and Analytics'}</strong> owns reconciliation of the five untagged registrations. Duplicate leads
        were merged before counting.
      </p>
    </section>
  );
}

function BudgetTable({ before, after, applied }: { before: Campaign['budget']; after: Campaign['budget']; applied: boolean }) {
  return (
    <table className="sy-perf-budget">
      <caption className="sr-only">Budget test preview in USD</caption>
      <thead>
        <tr>
          <th scope="col">Allocation</th>
          <th scope="col">{applied ? 'Before' : 'Current'}</th>
          <th scope="col">{applied ? 'Approved' : 'Proposed'}</th>
        </tr>
      </thead>
      <tbody>
        {(
          [
            ['social', 'Paid social'],
            ['search', 'Search'],
            ['production', 'Production'],
          ] as const
        ).map(([key, title]) => (
          <tr key={key}>
            <th scope="row">{title}</th>
            <td>{money(before[key])}</td>
            <td>{money(after[key])}</td>
          </tr>
        ))}
        <tr className="sy-perf-total">
          <th scope="row">Total</th>
          <td>{money(budgetTotal(before))}</td>
          <td>{money(budgetTotal(after))}</td>
        </tr>
      </tbody>
    </table>
  );
}

type Edits = Pick<Optimization, 'amount' | 'owner' | 'hypothesis' | 'measure' | 'reviewDate' | 'rationale'>;
function AmendForm({ value, save, cancel }: { value: Optimization; save: (edits: Edits) => void; cancel: () => void }) {
  const [edits, set] = useState<Edits>({
    amount: value.amount,
    owner: value.owner,
    hypothesis: value.hypothesis,
    measure: value.measure,
    reviewDate: value.reviewDate,
    rationale: value.rationale,
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    save(edits);
  }
  return (
    <form className="sy-perf-amend" onSubmit={submit}>
      <label className="sy-field">
        Transfer amount (USD, up to $2,000)
        <input
          type="number"
          min={1}
          max={MAX_TEST_USD}
          step={1}
          value={edits.amount || ''}
          required
          onChange={(e) => set({ ...edits, amount: Number(e.target.value) })}
        />
      </label>
      <label className="sy-field">
        Decision owner
        <input value={edits.owner} required onChange={(e) => set({ ...edits, owner: e.target.value })} />
      </label>
      <label className="sy-field">
        Review date
        <input type="date" value={edits.reviewDate} required onChange={(e) => set({ ...edits, reviewDate: e.target.value })} />
      </label>
      <label className="sy-field">
        Hypothesis
        <textarea value={edits.hypothesis} required onChange={(e) => set({ ...edits, hypothesis: e.target.value })} />
      </label>
      <label className="sy-field">
        Success measure
        <input value={edits.measure} required onChange={(e) => set({ ...edits, measure: e.target.value })} />
      </label>
      <label className="sy-field">
        Decision note (optional)
        <textarea value={edits.rationale} onChange={(e) => set({ ...edits, rationale: e.target.value })} />
      </label>
      <div className="sy-perf-actions">
        <button type="submit" className="sy-button primary">
          Save amendment
        </button>
        <button type="button" className="sy-button" onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Decision({ campaign, commit }: CampaignProps) {
  const test = campaign.optimization ?? proposedTest(campaign.owner);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const approved = test.status === 'approved';
  const rejected = test.status === 'rejected';
  const before = test.beforeApproval ?? campaign.budget;
  const enoughBudget = test.amount <= before.social;
  const after = approved ? campaign.budget : enoughBudget ? previewBudget(before, test.amount) : before;
  function apply(action: Exclude<OptimizationStatus, 'proposed'>, edits: Partial<Edits> = {}) {
    try {
      const next = decideTest(campaign, action, edits);
      if (next !== campaign) commit(next);
      setError('');
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to record this decision.');
    }
  }
  return (
    <section className="sy-card sy-perf-card sy-perf-decision" aria-labelledby="test-title">
      <header className="sy-perf-card-header">
        <div className="sy-perf-test-label">
          <FlaskConical size={17} aria-hidden="true" />
          <span>Next-flight test</span>
        </div>
        <span className={`sy-perf-status ${approved ? 'approved' : ''}`} role="status">
          {decisionLabel[test.status]}
        </span>
      </header>
      <h3 id="test-title">Shift {money(test.amount)} to search</h3>
      <p className="sy-perf-secondary">{test.hypothesis}</p>
      <BudgetTable before={before} after={after} applied={approved} />
      <dl className="sy-perf-test-meta">
        <div>
          <dt>Owner</dt>
          <dd>{test.owner}</dd>
        </div>
        <div>
          <dt>Review date</dt>
          <dd>{formatDate(test.reviewDate)}</dd>
        </div>
        {test.decisionDate && (
          <div>
            <dt>Decision date</dt>
            <dd>{formatDate(test.decisionDate)}</dd>
          </div>
        )}
      </dl>
      <p className="sy-perf-measure">
        <strong>Success measure</strong> {test.measure}
      </p>
      {test.rationale && (
        <p className="sy-perf-measure">
          <strong>Decision note</strong> {test.rationale}
        </p>
      )}
      {!enoughBudget && <p role="alert">Amend the transfer to fit the available paid social budget.</p>}
      {approved || rejected || test.status === 'held' ? <p className="sy-perf-action-note">{nextAction(test)}</p> : null}
      {editing ? (
        <AmendForm
          value={test}
          save={(edits) => apply('amended', edits)}
          cancel={() => {
            setEditing(false);
            setError('');
          }}
        />
      ) : (
        !approved && (
          <div className="sy-perf-actions">
            {!rejected && (
              <button type="button" className="sy-button primary" disabled={!enoughBudget} onClick={() => apply('approved')}>
                <Check size={16} aria-hidden="true" />
                Approve test
              </button>
            )}
            <button type="button" className="sy-button" onClick={() => setEditing(true)}>
              <SlidersHorizontal size={15} aria-hidden="true" />
              Amend
            </button>
            {!rejected && test.status !== 'held' && (
              <button type="button" className="sy-perf-link" onClick={() => apply('held')}>
                Hold for QA
              </button>
            )}
            {!rejected && (
              <button type="button" className="sy-perf-link" onClick={() => apply('rejected')}>
                Reject
              </button>
            )}
          </div>
        )
      )}
      {error && (
        <p role="alert" className="sy-perf-error">
          {error}
        </p>
      )}
    </section>
  );
}

export function Performance({ campaign, commit }: CampaignProps) {
  if (campaign.id !== PRIMARY_ID)
    return (
      <section className="sy-card sy-perf-card">
        <h2 className="sy-section-title">No pilot linked</h2>
        <p className="sy-perf-secondary">
          {campaign.name} has no measured prior flight. The Review Desk contains the US pilot and its budget test.
        </p>
      </section>
    );
  const decision = campaign.optimization ?? proposedTest(campaign.owner);
  return (
    <div className="sy-performance">
      <div className="sy-perf-opening">
        <div>
          <p className="sy-perf-meta">Weekly review · {pilotWindow}</p>
          <h2>What decision does this week’s data support?</h2>
          <p>
            The prior US pilot yielded {acceptedMeetings} accepted meetings. The observed channel difference supports a capped test for{' '}
            {campaign.name}.
          </p>
        </div>
        <button
          type="button"
          className="sy-button"
          onClick={() => downloadText(`${campaign.id}-leadership-readout.md`, leadershipReadout(campaign, decision), 'text/markdown')}
        >
          <Download size={16} aria-hidden="true" />
          Leadership readout
        </button>
      </div>
      <div className="sy-perf-grid">
        <div className="sy-perf-evidence">
          <Comparison />
          <PilotTable />
        </div>
        <div className="sy-perf-decisions">
          <Decision key={campaign.id} campaign={campaign} commit={commit} />
          <Quality owner={campaign.brief.measurementOwner} />
        </div>
      </div>
    </div>
  );
}
