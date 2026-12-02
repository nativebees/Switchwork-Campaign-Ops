import { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { ACCOUNT } from '../../fixtures/account';
import { SIGNAL_QUESTIONS, SMART_REPORT } from '../../fixtures/smartReport';
import { cn } from '../../lib/cn';
import { VIEWS, hrefFor } from '../../lib/router';
import { formatCount, summarizeSmartReport } from '../../rules/smartReport';
import { useGuideDock } from '../GuideDock';
import { prefersReducedMotion } from '../ui/motion';
import { Button, LinkButton, Tag } from '../ui/primitives';

/**
 * The welcome page. Its hero is the guide's one idea, shown working: a line in a
 * customer's Smart Report becomes a question worth asking. Selecting a different
 * workstream changes the question.
 */

function SignalToQuestion() {
  const summary = summarizeSmartReport(SMART_REPORT);
  const rows = summary.workstreams.filter((w) => SIGNAL_QUESTIONS[w.id]);
  const [selected, setSelected] = useState<string | null>(() => (prefersReducedMotion() ? rows[0].id : null));

  // One orchestrated moment on load: the bars draw, then the standout row is picked.
  useEffect(() => {
    if (selected !== null) return;
    const timer = window.setTimeout(() => setSelected(rows[0].id), 1100);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const active = selected ? SIGNAL_QUESTIONS[selected] : null;
  const max = Math.max(...rows.map((r) => r.sessionShare));

  return (
    <div className="relative" data-testid="hero-demo">
      <div className="rounded-[20px] border border-rule-strong bg-paper shadow-float">
        <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3">
          <p className="text-[13px] text-ink-2">
            Smart report, {SMART_REPORT.scope.name}, {SMART_REPORT.period.days} days
          </p>
          <Tag tone="outline">Synthetic</Tag>
        </div>
        <div className="px-3 py-3" role="group" aria-label="Workstreams by share of sessions. Choose one to see the question it raises.">
          {rows.map((row, i) => {
            const on = selected === row.id;
            return (
              <button
                key={row.id}
                type="button"
                aria-pressed={on}
                onClick={() => setSelected(row.id)}
                data-testid={`hero-row-${row.id}`}
                className={cn(
                  'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 rounded-xl px-3 py-2.5 text-left transition-colors duration-200',
                  on ? 'bg-terracotta-wash' : 'hover:bg-surface-soft',
                )}
              >
                <span className={cn('text-[14.5px]', on ? 'font-semibold' : 'text-ink')}>{row.label}</span>
                <span className="tabular text-[13px] text-ink-2">
                  {formatCount(row.sessions)} sessions, {row.sessionShare}%
                </span>
                <span className="col-span-2 h-2 overflow-hidden rounded-full bg-surface">
                  <span
                    className={cn(
                      'origin-bar block h-full rounded-full transition-colors duration-300',
                      on ? 'bg-terracotta' : 'bg-chart-other',
                    )}
                    style={{ width: `${(row.sessionShare / max) * 100}%`, ['--i' as string]: i }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-center py-2 text-terracotta-deep" aria-hidden="true">
        <ArrowDown size={20} className={cn('transition-opacity duration-500', active ? 'opacity-100' : 'opacity-0')} />
      </div>

      <div
        className={cn(
          'min-h-[168px] rounded-[20px] bg-ink px-6 py-5 text-canvas shadow-float transition-[opacity,transform] duration-500',
          active ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
        )}
        aria-live="polite"
      >
        {active && (
          <div key={selected}>
            <p className="animate-fade text-[13px] text-canvas/70">{active.reading} So ask:</p>
            <p className="font-display mt-2 animate-reveal text-[23px] leading-[1.25] text-canvas" data-testid="hero-question">
              “{active.question}”
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

const PRINCIPLES = [
  {
    title: 'Ask before you prescribe.',
    body: 'A report shows what repeats. Only the customer can tell you what hurts. The guide has you bring the finding as a question.',
  },
  {
    title: 'Build the plan in their words.',
    body: 'When the customer names the real constraint, the enablement plan changes with it. Their champion can run a plan that sounds like them.',
  },
  {
    title: 'Expand on evidence.',
    body: 'Agree one measure before the work starts. When it moves, growth is the customer’s idea, and the renewal conversation is short.',
  },
];

export function HomeView() {
  const dock = useGuideDock();
  return (
    <div data-testid="home">
      <section className="hero-glow border-b border-rule">
        <div className="mx-auto grid max-w-[1180px] items-center gap-x-14 gap-y-12 px-4 pt-14 pb-16 sm:px-6 sm:pt-20 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:pb-24">
          <div>
            <h1 className="font-display text-[44px] leading-[1.04] tracking-[-0.02em] sm:text-[60px] lg:text-[68px]">
              Turn a Smart Report into the next conversation worth having.
            </h1>
            <p className="mt-6 max-w-[54ch] text-[17px] leading-relaxed text-ink-2">
              Fieldwork guides sellers and CSMs from a customer’s Claude Smart Report to a discovery question, a tailored enablement plan
              and a way to prove the work got better. Customers who can see their own teams improving are the ones who stay and grow.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <LinkButton
                href={hrefFor('account')}
                variant="accent"
                size="lg"
                iconAfter={<ArrowRight size={16} aria-hidden="true" />}
                testId="start-guide"
              >
                Open the Smart Report
              </LinkButton>
              <Button size="lg" variant="secondary" onClick={() => dock.ask('what-is-fieldwork')} data-testid="hero-ask">
                Ask the guide
              </Button>
            </div>
            <p className="mt-5 text-[13px] text-ink-2">Five steps, about three minutes, on one synthetic account: {ACCOUNT.name}.</p>
          </div>
          <SignalToQuestion />
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-4 py-16 sm:px-6" aria-labelledby="steps-title">
        <h2 id="steps-title" className="font-display max-w-[20ch] text-[32px] sm:text-[40px]">
          One account, five steps.
        </h2>
        <ol className="mt-8 grid border-t border-rule-strong sm:grid-cols-5">
          {VIEWS.map((view) => (
            <li key={view.id} className="border-b border-rule sm:border-r sm:border-b-0 sm:last:border-r-0">
              <a
                href={hrefFor(view.id)}
                className="group flex h-full flex-col gap-2 px-1 py-5 no-underline transition-colors hover:bg-surface-soft sm:px-4"
                data-testid={`home-step-${view.id}`}
              >
                <span className="font-display text-[34px] leading-none text-terracotta-deep">{view.step}</span>
                <span className="text-[16px] font-semibold group-hover:underline group-hover:underline-offset-4">{view.label}</span>
                <span className="text-[13.5px] leading-snug text-ink-2">{view.summary}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-rule bg-paper">
        <div className="mx-auto grid max-w-[1180px] gap-x-14 gap-y-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
          <h2 className="font-display max-w-[14ch] text-[32px] sm:text-[40px]">How good sellers use a usage report.</h2>
          <ol className="flex flex-col">
            {PRINCIPLES.map((p) => (
              <li key={p.title} className="border-t border-rule py-5 first:border-t-0 first:pt-0">
                <p className="font-display text-[24px]">{p.title}</p>
                <p className="mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-ink-2">{p.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-4 py-16 sm:px-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-[20px] bg-ink px-7 py-7 text-canvas">
            <h2 className="font-display text-[26px] text-canvas">You bring</h2>
            <ul className="mt-4 flex flex-col gap-2.5 text-[15px] leading-snug text-canvas/85">
              <li>The relationship with the customer and their champion.</li>
              <li>The judgement about what to ask and when.</li>
              <li>The decision. Nothing is applied until you accept it.</li>
            </ul>
          </div>
          <div className="rounded-[20px] border border-rule-strong bg-surface-soft px-7 py-7">
            <h2 className="font-display text-[26px]">The guide brings</h2>
            <ul className="mt-4 flex flex-col gap-2.5 text-[15px] leading-snug text-ink-2">
              <li>An honest reading of the report: what it shows and what it can’t.</li>
              <li>Practice for the conversation, tailored to your role, tenure and deal.</li>
              <li>A plan, a customer preview and the measures to agree.</li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-6">
          <p className="max-w-[62ch] text-[13.5px] leading-snug text-ink-2">
            Smart reports are a real Claude Enterprise feature. {ACCOUNT.name}, its report and every number here are invented, and the
            coaching is scripted. This is an independent concept by Sean Gillespie.
          </p>
          <LinkButton href={hrefFor('account')} variant="primary" size="lg" iconAfter={<ArrowRight size={16} aria-hidden="true" />}>
            Open the Smart Report
          </LinkButton>
        </div>
      </section>
    </div>
  );
}
