import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowUp, Minus } from 'lucide-react';
import { ACCOUNT, SELLER_PROFILES } from '../fixtures/account';
import { GUIDE_ENTRY_BY_ID, type GuideContext, type GuideView } from '../fixtures/guide';
import { cn } from '../lib/cn';
import { activeAskProvider, type AskResponse, type AskSuggestion } from '../providers/ask';
import { activeCoachingProvider } from '../providers/coaching';
import { baselineProgram } from '../rules/export';
import { diffPrograms } from '../rules/program';
import { rubricTotal, scoreSellerRubric } from '../rules/sellerRubric';
import { useAccountData } from '../state/data';
import { PRIMARY_RECOMMENDATION_ID } from '../state/reducer';
import { useStore } from '../state/store';
import { Pip } from './Pip';
import { prefersReducedMotion } from './ui/motion';
import { SourceLine, Tag } from './ui/primitives';

/**
 * The standing prompt box. It stays minimized until asked, never opens by itself
 * and can be put away again. Pip lives here.
 *
 * What answers is stated in the header at all times. In this build that is a
 * reviewed, scripted answer set, so the label says "Scripted answers".
 */

interface DockApi {
  /** Open the dock, optionally asking one of the reviewed questions straight away. */
  ask: (entryId?: string) => void;
}

const DockContext = createContext<DockApi>({ ask: () => {} });

export function useGuideDock(): DockApi {
  return useContext(DockContext);
}

interface Message {
  key: number;
  role: 'user' | 'guide';
  text?: string;
  response?: AskResponse;
}

function useGuideContext(view: GuideView): GuideContext {
  const { state } = useStore();
  const { data } = useAccountData();
  const [question, setQuestion] = useState('Can you walk me through a recent piece of recurring work, from first draft to sign-off?');
  const seller = SELLER_PROFILES[state.sellerProfileId];

  // The suggested discovery question comes from the coaching provider, so the dock and the page agree.
  useEffect(() => {
    if (data.status !== 'ready') return;
    const hypothesis = data.value.hypotheses.find((h) => h.id === PRIMARY_RECOMMENDATION_ID);
    if (!hypothesis) return;
    let live = true;
    activeCoachingProvider()
      .getGuidance({ seller, account: ACCOUNT, hypothesis })
      .then((g) => live && setQuestion(g.question))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [data, seller]);

  return useMemo(() => {
    const total = rubricTotal(
      scoreSellerRubric({
        profileId: state.sellerProfileId,
        rehearsal: state.rehearsal,
        program: state.program,
        constraintKnown: state.constraint !== null,
      }),
    );
    return {
      view,
      sellerId: state.sellerProfileId,
      constraintKnown: state.constraint !== null,
      decisionRecorded: Boolean(state.decisions[PRIMARY_RECOMMENDATION_ID]),
      programChanges: diffPrograms(baselineProgram(state), state.program).length,
      rubricPoints: total.points,
      rubricMax: total.max,
      suggestedQuestion: question,
    };
  }, [view, state, question]);
}

export function GuideDock({ view, hidden = false, children }: { view: GuideView; hidden?: boolean; children: ReactNode }) {
  const provider = useMemo(() => activeAskProvider(), []);
  const context = useGuideContext(view);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [thinking, setThinking] = useState(false);
  const [draft, setDraft] = useState('');
  const counter = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const contextRef = useRef(context);
  contextRef.current = context;

  const send = useCallback(
    async (text: string, entryId?: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      counter.current += 1;
      setMessages((m) => [...m, { key: counter.current, role: 'user', text: trimmed }]);
      setDraft('');
      setThinking(true);
      const started = Date.now();
      const response = await provider.ask({ text: trimmed, entryId, context: contextRef.current });
      // A short beat so the considering state is visible. Skipped for reduced motion.
      const wait = prefersReducedMotion() ? 0 : Math.max(0, 520 - (Date.now() - started));
      window.setTimeout(() => {
        counter.current += 1;
        setMessages((m) => [...m, { key: counter.current, role: 'guide', response }]);
        setThinking(false);
      }, wait);
    },
    [provider],
  );

  const api = useMemo<DockApi>(
    () => ({
      ask: (entryId) => {
        setOpen(true);
        if (entryId) {
          void send(GUIDE_ENTRY_BY_ID[entryId]?.question ?? entryId, entryId);
        }
      },
    }),
    [send],
  );

  // Focus follows the dock: into the prompt when it opens, back to the launcher when it closes.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true });
    else if (wasOpen.current) launcherRef.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [messages, thinking]);

  const minimize = () => setOpen(false);

  const suggestions: AskSuggestion[] =
    messages.length > 0 && messages[messages.length - 1].response
      ? messages[messages.length - 1].response!.suggestions
      : provider.suggestions(context);

  return (
    <DockContext.Provider value={api}>
      {children}

      <div className={cn('pointer-events-none fixed inset-x-0 bottom-0 z-[45] flex justify-end p-3 sm:p-5', hidden && 'hidden')}>
        {open ? (
          <section
            role="dialog"
            aria-labelledby={titleId}
            data-testid="guide-panel"
            onKeyDown={(event) => {
              if (event.key === 'Escape') minimize();
            }}
            className="pointer-events-auto flex max-h-[min(640px,calc(100vh-7rem))] w-full animate-pop flex-col overflow-hidden rounded-3xl border border-rule-strong bg-paper shadow-float sm:w-[400px]"
          >
            <header className="flex items-center gap-3 border-b border-rule bg-surface-soft px-4 py-3">
              <Pip state={thinking ? 'considering' : 'ready'} size={40} decorative />
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="font-display text-[18px] leading-tight">
                  Pip, your guide
                </h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  <Tag tone={provider.mode === 'live' ? 'sage' : 'outline'} className="bg-paper">
                    <span
                      className={cn('h-1.5 w-1.5 rounded-full', provider.mode === 'live' ? 'bg-sage-deep' : 'bg-ink-2')}
                      aria-hidden="true"
                    />
                    <span data-testid="guide-mode">{provider.label}</span>
                  </Tag>
                </p>
              </div>
              <button
                type="button"
                onClick={minimize}
                aria-label="Minimize the guide"
                data-testid="guide-minimize"
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-surface hover:text-ink"
              >
                <Minus size={16} aria-hidden="true" />
              </button>
            </header>

            <div
              ref={listRef}
              className="scroll-quiet min-h-0 flex-1 overflow-y-auto px-4 py-4"
              tabIndex={0}
              role="log"
              aria-label="Conversation with the guide"
              aria-live="polite"
            >
              {messages.length === 0 && (
                <div className="reveal text-[14px] leading-relaxed">
                  <p className="font-display text-[19px] leading-snug">Ask me about the report, the conversation or the plan.</p>
                  <p className="mt-2 text-[13px] text-ink-2">
                    I know this account and this guide. I don’t know anything else, and I’ll say so.
                  </p>
                </div>
              )}
              <ul className="flex flex-col gap-3.5">
                {messages.map((m) =>
                  m.role === 'user' ? (
                    <li
                      key={m.key}
                      className="reveal ml-10 self-end rounded-2xl rounded-br-sm bg-ink px-3.5 py-2 text-[13.5px] leading-relaxed text-canvas"
                    >
                      <span className="sr-only">You asked: </span>
                      {m.text}
                    </li>
                  ) : (
                    <li
                      key={m.key}
                      className="mr-4 flex flex-col gap-2 text-[13.5px] leading-relaxed"
                      data-testid="guide-answer"
                      data-kind={m.response!.kind}
                    >
                      <span className="sr-only">The guide answered: </span>
                      {m.response!.paragraphs.map((p, i) => (
                        <p key={i} className="reveal" style={{ ['--i' as string]: i * 2 }}>
                          {p}
                        </p>
                      ))}
                      {m.response!.sourceIds.length > 0 && (
                        <div
                          className="reveal mt-1 flex flex-col gap-2 border-l-2 border-rule pl-3"
                          style={{ ['--i' as string]: m.response!.paragraphs.length * 2 }}
                        >
                          <p className="eyebrow">Based on</p>
                          {m.response!.sourceIds.map((id) => (
                            <SourceLine key={id} sourceId={id} compact />
                          ))}
                        </div>
                      )}
                    </li>
                  ),
                )}
                {thinking && (
                  <li className="flex items-center gap-1.5 text-ink-2" aria-label="The guide is considering">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="h-1.5 w-1.5 animate-dot rounded-full bg-ink-2" style={{ animationDelay: `${i * 160}ms` }} />
                    ))}
                  </li>
                )}
              </ul>
            </div>

            <div className="border-t border-rule px-4 pt-3 pb-3.5">
              {suggestions.length > 0 && (
                <ul className="scroll-quiet -mx-1 mb-2.5 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Suggested questions">
                  {suggestions.map((s) => (
                    <li key={s.id} className="shrink-0">
                      <button
                        type="button"
                        disabled={thinking}
                        onClick={() => void send(s.question, s.id)}
                        data-testid={`guide-suggestion-${s.id}`}
                        className="rounded-full border border-rule-strong bg-paper px-3 py-1.5 text-[12.5px] whitespace-nowrap text-ink transition-colors hover:border-ink hover:bg-surface-soft disabled:opacity-50"
                      >
                        {s.question}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="flex items-end gap-2 rounded-2xl border border-control bg-paper py-1.5 pr-1.5 pl-3.5 transition-shadow focus-within:border-terracotta-deep focus-within:shadow-[0_0_0_3px_rgb(168_72_42_/_0.18)]"
                onSubmit={(event) => {
                  event.preventDefault();
                  void send(draft);
                }}
              >
                <label htmlFor={`${titleId}-input`} className="sr-only">
                  Ask the guide a question
                </label>
                <textarea
                  id={`${titleId}-input`}
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  maxLength={600}
                  placeholder="Ask a question"
                  data-testid="guide-input"
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      void send(draft);
                    }
                  }}
                  className="max-h-28 min-h-[36px] flex-1 resize-none bg-transparent py-2 text-[14px] leading-snug outline-none placeholder:text-ink-3"
                />
                <button
                  type="submit"
                  disabled={thinking || draft.trim() === ''}
                  aria-label="Send question"
                  data-testid="guide-send"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-terracotta-deep text-paper transition-[transform,opacity,background-color] hover:bg-[#93401f] active:scale-95 disabled:opacity-35"
                >
                  <ArrowUp size={17} aria-hidden="true" />
                </button>
              </form>
              <p className="mt-2 text-[11.5px] leading-snug text-ink-2" data-testid="guide-note">
                {provider.note}
              </p>
            </div>
          </section>
        ) : (
          <button
            ref={launcherRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={false}
            data-testid="guide-launcher"
            className="group pointer-events-auto flex items-center gap-2 rounded-full border border-rule-strong bg-paper py-1.5 pr-4 pl-1.5 shadow-float transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-glow"
          >
            <Pip size={40} decorative idle />
            <span className="text-left leading-tight">
              <span className="block text-[13.5px] font-semibold">Ask the guide</span>
              <span className="block text-[11px] text-ink-2">{provider.label}</span>
            </span>
          </button>
        )}
      </div>
    </DockContext.Provider>
  );
}
