import { useState } from 'react';
import { ArrowRight, ChevronDown, CircleAlert, RefreshCw, TriangleAlert } from 'lucide-react';
import { ACCOUNT, OBSERVATION_WINDOW, SELLER_PROFILES, SNAPSHOT_LABEL } from '../../fixtures/account';
import { cn } from '../../lib/cn';
import { daysBetween, formatDate, formatDateRange } from '../../lib/format';
import { useAsyncValue } from '../../lib/hooks';
import { hrefFor } from '../../lib/router';
import { activeCoachingProvider } from '../../providers/coaching';
import { summarizeSmartReport } from '../../rules/smartReport';
import { useAccountData } from '../../state/data';
import { PRIMARY_RECOMMENDATION_ID } from '../../state/reducer';
import { useStore } from '../../state/store';
import type { LearningNeedHypothesis } from '../../types';
import { useGuideDock } from '../GuideDock';
import { ProfileSwitch } from '../ProfileSwitch';
import { useFeedback } from '../ui/feedback';
import { Collapse, Stage } from '../ui/motion';
import { Button, LinkButton, SourceLine, Tag } from '../ui/primitives';
import { CohortTable } from './CohortTable';
import { EvidenceDrawer } from './EvidenceDrawer';
import { RecommendationCard } from './RecommendationCard';
import { SmartReportCard } from './SmartReportCard';

/**
 * Step 1 of the guide. The page opens on the customer's Smart Report and nothing
 * else. Each further part appears when the seller acts: open a workstream, read it
 * like a seller, plan the conversation, record a call.
 */

function ConversationPlan({ hypothesis, onOpenEvidence }: { hypothesis: LearningNeedHypothesis; onOpenEvidence: () => void }) {
  const { state } = useStore();
  const coaching = activeCoachingProvider();
  const seller = SELLER_PROFILES[state.sellerProfileId];
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const guidance = useAsyncValue(() => coaching.getGuidance({ seller, account: ACCOUNT, hypothesis }), [seller.id, hypothesis.id]);

  if (guidance.status === 'loading') {
    return (
      <p className="text-ink-2" aria-busy="true">
        Loading guidance.
      </p>
    );
  }
  if (guidance.status === 'error') return <p className="text-ink-2">Guidance is unavailable right now. The report above is unaffected.</p>;

  const g = guidance.value;
  return (
    <section aria-labelledby="next-decision" data-testid="next-decision">
      <dl
        className="flex flex-wrap items-center gap-x-2 gap-y-1.5"
        data-testid="tailored-to"
        aria-label="What this guidance is tailored to"
      >
        <dt className="mr-1 text-[13px] text-ink-2">Tailored to</dt>
        <dd>
          <Tag tone="neutral">Role: {seller.shortRole}</Tag>
        </dd>
        <dd>
          <Tag tone="neutral">Tenure: {seller.tenureLabel}</Tag>
        </dd>
        <dd>
          <Tag tone="neutral">Live deal: {ACCOUNT.crm.dealLabel}</Tag>
        </dd>
        <dd>
          <Tag tone="outline">{coaching.label}</Tag>
        </dd>
      </dl>
      <h2 id="next-decision" className="font-display mt-3 max-w-[22ch] text-[30px] sm:text-[38px]" data-testid="next-decision-title">
        {g.nextDecision}
      </h2>
      <p className="mt-3 max-w-[60ch] text-[15.5px] leading-relaxed text-ink-2">{g.objective}</p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <figure className="rounded-[20px] bg-ink px-6 py-6 text-canvas">
          <figcaption className="text-[13px] text-canvas/70">A question worth asking</figcaption>
          <blockquote className="font-display mt-2 text-[24px] leading-[1.25] text-canvas" data-testid="next-decision-question">
            “{g.question}”
          </blockquote>
        </figure>
        <div className="rounded-[20px] border border-rule-strong bg-paper px-6 py-5">
          <p className="text-[13px] text-ink-2">You will know it went well if</p>
          <ul className="mt-2 flex flex-col gap-2 text-[14.5px] leading-snug" data-testid="next-decision-criteria">
            {g.successCriteria.map((c) => (
              <li key={c} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-terracotta-deep" />
                {c}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="mt-5 max-w-[68ch] text-[14.5px] leading-relaxed" data-testid="deal-note">
        <span className="font-semibold">On this deal. </span>
        {g.dealNote}
      </p>
      <p className="mt-2.5 flex max-w-[68ch] items-start gap-2 text-[14.5px] leading-relaxed">
        <TriangleAlert size={16} className="mt-[3px] shrink-0 text-terracotta-deep" aria-hidden="true" />
        <span>
          <span className="font-semibold">Watch out. </span>
          {g.watchOut}
        </span>
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={sourcesOpen}
          onClick={() => setSourcesOpen((v) => !v)}
          data-testid="toggle-leans-on"
        >
          What this leans on
          <ChevronDown size={14} className={cn('transition-transform duration-200', sourcesOpen && 'rotate-180')} aria-hidden="true" />
        </Button>
        <Button size="sm" variant="ghost" onClick={onOpenEvidence} data-testid={`evidence-${hypothesis.id}`}>
          See the evidence
        </Button>
      </div>
      <Collapse open={sourcesOpen}>
        <ul className="mt-3 grid gap-x-10 gap-y-4 border-t border-rule pt-4 md:grid-cols-2">
          {g.sourcedAdvice.map((advice) => (
            <li key={advice.sourceId} className="text-[13.5px] leading-snug">
              <p className="mb-1.5">{advice.text}</p>
              <SourceLine sourceId={advice.sourceId} compact />
            </li>
          ))}
          <li className="text-[13.5px] leading-snug">
            <p className="mb-1.5">
              Call note, {formatDate(ACCOUNT.crm.lastCallNote.date)}: {ACCOUNT.crm.lastCallNote.text}
            </p>
            <p className="text-[12.5px] text-ink-2">{ACCOUNT.crm.label}</p>
          </li>
        </ul>
      </Collapse>
    </section>
  );
}

export function AccountView() {
  const { data, retry } = useAccountData();
  const { state } = useStore();
  const { announce } = useFeedback();
  const dock = useGuideDock();
  const decision = state.decisions[PRIMARY_RECOMMENDATION_ID];
  const [evidenceFor, setEvidenceFor] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [planned, setPlanned] = useState(false);
  const [restOpen, setRestOpen] = useState(false);

  if (data.status === 'loading') {
    return (
      <div className="mx-auto max-w-[1040px] px-4 py-16 sm:px-6" aria-busy="true" data-testid="account-loading">
        <p className="font-display text-[28px]">Loading the Smart Report.</p>
      </div>
    );
  }

  if (data.status === 'error') {
    return (
      <div className="mx-auto max-w-[760px] px-4 py-16 sm:px-6" data-testid="account-unavailable">
        <h1 className="font-display text-[32px]">The account evidence is unavailable.</h1>
        <p className="mt-3 flex items-start gap-2 text-[15px] leading-relaxed text-ink-2">
          <CircleAlert size={17} className="mt-[3px] shrink-0 text-ochre-deep" aria-hidden="true" />
          {data.error} No figures are shown, because an unavailable value is not a zero. The studio and the customer preview still work.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="primary" icon={<RefreshCw size={14} aria-hidden="true" />} onClick={retry}>
            Try again
          </Button>
          <LinkButton href={hrefFor('studio')}>Open the studio</LinkButton>
        </div>
      </div>
    );
  }

  const { snapshot, organization, cohorts, observations, hypotheses } = data.value;
  const report = snapshot.smartReport;
  const summary = summarizeSmartReport(report);
  const primary = hypotheses.find((h) => h.id === PRIMARY_RECOMMENDATION_ID) ?? hypotheses[0];
  const others = hypotheses.filter((h) => h.id !== primary.id);
  const evidenceHypothesis = hypotheses.find((h) => h.id === evidenceFor) ?? null;
  const evidenceCohort = evidenceHypothesis ? (cohorts.find((c) => c.id === evidenceHypothesis.cohortId) ?? null) : null;

  // A recorded call means the visitor has been through every stage already.
  const activeWorkstream = selected ?? (decision ? summary.focus.id : null);
  const focusOpen = activeWorkstream === summary.focus.id;
  const planOpen = focusOpen && (planned || Boolean(decision));
  const sponsor = ACCOUNT.sponsor.name.split(' ')[0];

  return (
    <div className="mx-auto max-w-[1040px] px-4 pt-10 pb-28 sm:px-6 sm:pt-14">
      <header>
        <h1 className="font-display max-w-[18ch] text-[40px] sm:text-[52px]">Make the next customer conversation useful.</h1>
        <p className="mt-4 max-w-[62ch] text-[16.5px] leading-relaxed text-ink-2">
          {sponsor} shared {report.scope.name}’s Smart Report ahead of your adoption review on {formatDate(ACCOUNT.crm.nextMeeting.date)}.
          Find the one signal worth a conversation.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <ProfileSwitch />
          <p className="flex flex-wrap items-center gap-2 text-[13px] text-ink-2" data-testid="flow-of-work">
            <Tag tone="ochre">Simulated CRM</Tag>
            Opens from {ACCOUNT.crm.surface.charAt(0).toLowerCase() + ACCOUNT.crm.surface.slice(1)},{' '}
            {daysBetween(ACCOUNT.crm.asOf, ACCOUNT.crm.nextMeeting.date)} days before the review
          </p>
        </div>
      </header>

      <div className="mt-8">
        <SmartReportCard
          report={report}
          summary={summary}
          selected={activeWorkstream}
          onSelect={(id) => {
            setSelected(id);
            announce(id === summary.focus.id ? 'Workstream opened. The next step is below the report.' : 'Workstream opened.');
          }}
        />
        {!focusOpen && (
          <p className="mt-4 text-center text-[14px] text-ink-2" data-testid="stage-hint">
            Start with the report. Choose the workstream that stands out to open it.
          </p>
        )}
      </div>

      <Stage show={focusOpen} className="mt-14" testId="stage-read">
        <h2 className="font-display text-[30px] sm:text-[38px]">Read it like a seller.</h2>
        <dl className="mt-5 border-t border-rule-strong">
          {[
            { term: 'The report shows', body: <p>{primary.signal}</p> },
            {
              term: 'It might mean',
              body: (
                <p>
                  <Tag tone="outline" className="mr-2 align-[1px]">
                    Hypothesis, not a diagnosis
                  </Tag>
                  {primary.statement} <span className="text-ink-2">{primary.reason}</span>
                </p>
              ),
            },
            {
              term: 'It can’t tell you',
              body: (
                <p>
                  {primary.alternativeExplanation}{' '}
                  <span className="text-ink-2">
                    Still unknown: {primary.missingContext.charAt(0).toLowerCase() + primary.missingContext.slice(1)}
                  </span>
                </p>
              ),
            },
          ].map((row, i) => (
            <div
              key={row.term}
              className="reveal grid gap-x-8 gap-y-1 border-b border-rule py-4 sm:grid-cols-[180px_1fr]"
              style={{ ['--i' as string]: i * 2 }}
            >
              <dt className="font-display text-[19px]">{row.term}</dt>
              <dd className="max-w-[66ch] text-[15px] leading-relaxed">{row.body}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {!planOpen && (
            <Button
              variant="accent"
              size="lg"
              iconAfter={<ArrowRight size={16} aria-hidden="true" />}
              onClick={() => setPlanned(true)}
              data-testid="plan-conversation"
            >
              Plan the conversation
            </Button>
          )}
          <Button variant="ghost" onClick={() => dock.ask('why-not-pitch')} data-testid="ask-why-not-pitch">
            Why not just pitch the skill?
          </Button>
        </div>
      </Stage>

      <Stage show={planOpen} className="mt-14" testId="stage-plan">
        <ConversationPlan hypothesis={primary} onOpenEvidence={() => setEvidenceFor(primary.id)} />
        <div className="mt-8">
          <h3 className="font-display mb-3 text-[22px]">Before you rehearse, make your call.</h3>
          <RecommendationCard hypothesis={primary} onOpenEvidence={() => setEvidenceFor(primary.id)} decisionOnly />
        </div>
      </Stage>

      <Stage show={planOpen && Boolean(decision)} className="mt-10" testId="stage-next">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[20px] bg-ink px-6 py-6 text-canvas sm:px-8">
          <div>
            <p className="font-display text-[26px] text-canvas">Now see if it survives the customer.</p>
            <p className="mt-1 max-w-[52ch] text-[14.5px] text-canvas/75">
              Rehearse the review with {sponsor}. What she says may change the plan.
            </p>
          </div>
          <LinkButton
            href={hrefFor('rehearsal')}
            variant="accent"
            size="lg"
            iconAfter={<ArrowRight size={16} aria-hidden="true" />}
            testId="go-rehearsal"
          >
            Rehearse the conversation
          </LinkButton>
        </div>
      </Stage>

      <section className="mt-16 border-t border-rule-strong pt-4" aria-labelledby="rest-title">
        <button
          type="button"
          aria-expanded={restOpen}
          onClick={() => setRestOpen((v) => !v)}
          data-testid="rest-toggle"
          className="flex w-full items-center justify-between gap-4 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-soft"
        >
          <span>
            <span id="rest-title" className="font-display block text-[22px]">
              The rest of the account
            </span>
            <span className="mt-0.5 block text-[13.5px] text-ink-2">
              Usage analytics for all three departments, and {others.length} other {others.length === 1 ? 'signal' : 'signals'} that can
              wait.
            </span>
          </span>
          <ChevronDown
            size={20}
            className={cn('shrink-0 text-ink-2 transition-transform duration-300', restOpen && 'rotate-180')}
            aria-hidden="true"
          />
        </button>
        <Collapse open={restOpen}>
          <div className="pt-6">
            <p className="text-[15px] leading-relaxed" data-testid="org-summary">
              <span className="tabular font-semibold">
                {organization.active} of {organization.assigned}
              </span>{' '}
              assigned seats were active, or{' '}
              <span className="tabular font-semibold">
                {organization.activePercent === null ? 'an unavailable share' : `${organization.activePercent}%`}
              </span>
              . That is activity. It does not say whether the work was useful.
            </p>
            <p className="meta mt-1">
              Usage analytics, {formatDateRange(OBSERVATION_WINDOW.start, OBSERVATION_WINDOW.end)} UTC. {SNAPSHOT_LABEL}
            </p>
            <div className="mt-5">
              <CohortTable cohorts={cohorts} observations={observations} priorityCohortId={primary.cohortId} />
            </div>
            <p className="mt-3 text-[12.5px] leading-snug text-ink-2">
              Unique members are counted once. The three departments are disjoint in this fixture only. Real groups overlap and must not be
              summed.
            </p>
            <div className="mt-8 flex flex-col gap-5">
              {others.map((h) => (
                <RecommendationCard key={h.id} hypothesis={h} onOpenEvidence={() => setEvidenceFor(h.id)} />
              ))}
            </div>
          </div>
        </Collapse>
      </section>

      <EvidenceDrawer
        hypothesis={evidenceHypothesis}
        cohort={evidenceCohort}
        observations={observations}
        onClose={() => setEvidenceFor(null)}
      />
    </div>
  );
}
