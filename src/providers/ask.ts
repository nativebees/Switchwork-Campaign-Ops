import { CONFIG } from '../config';
import { GUIDE_ENTRIES, GUIDE_ENTRY_BY_ID, type GuideContext, type GuideEntry } from '../fixtures/guide';
import { SOURCE_BY_ID } from '../fixtures/knowledge';

/**
 * The guide dock's question-answering boundary.
 *
 * ScenarioAskProvider is what runs today: retrieval over a fixed, reviewed answer
 * set. It never generates text. LiveAskProvider is wired for a server-side route
 * that calls Claude. It is selected only when an endpoint is configured, and every
 * response it returns is validated against the sources that were sent.
 */

export interface AskSuggestion {
  id: string;
  question: string;
}

export interface AskResponse {
  providerId: string;
  /** 'entry' is a reviewed answer, 'none' means nothing matched, 'live' came from a model. */
  kind: 'entry' | 'none' | 'live';
  entryId: string | null;
  paragraphs: string[];
  sourceIds: string[];
  suggestions: AskSuggestion[];
}

export interface AskRequest {
  text: string;
  entryId?: string;
  context: GuideContext;
}

export interface AskProvider {
  readonly id: string;
  readonly label: string;
  readonly mode: 'scenario' | 'live';
  readonly note: string;
  suggestions(context: GuideContext): AskSuggestion[];
  ask(request: AskRequest): Promise<AskResponse>;
}

const STOP = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'do',
  'does',
  'i',
  'me',
  'my',
  'to',
  'of',
  'in',
  'on',
  'it',
  'this',
  'that',
  'and',
  'or',
  'be',
  'can',
  'what',
  'would',
  'should',
  'with',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

/** Closest reviewed entry for free text, or null when nothing is close enough. */
export function matchEntry(text: string, entries: GuideEntry[] = GUIDE_ENTRIES): GuideEntry | null {
  const tokens = [...new Set(tokenize(text))];
  if (tokens.length === 0) return null;
  let best: { entry: GuideEntry; score: number } | null = null;
  for (const entry of entries) {
    const vocabulary = new Set([...entry.keywords, ...tokenize(entry.question)]);
    const score = tokens.filter((t) => vocabulary.has(t) || vocabulary.has(t.replace(/s$/, ''))).length;
    if (!best || score > best.score) best = { entry, score };
  }
  if (!best) return null;
  const needed = tokens.length <= 2 ? 1 : 2;
  return best.score >= needed ? best.entry : null;
}

function suggestionsFor(context: GuideContext, exclude?: string): AskSuggestion[] {
  return GUIDE_ENTRIES.filter((e) => e.views.includes(context.view) && e.id !== exclude)
    .slice(0, 4)
    .map((e) => ({ id: e.id, question: e.question }));
}

export class ScenarioAskProvider implements AskProvider {
  readonly id = 'scenario-ask';
  readonly label = 'Scripted answers';
  readonly mode = 'scenario' as const;
  readonly note = 'Answers come from a fixed, reviewed set. Nothing you type leaves this browser.';

  suggestions(context: GuideContext): AskSuggestion[] {
    return suggestionsFor(context);
  }

  ask({ text, entryId, context }: AskRequest): Promise<AskResponse> {
    const entry = (entryId ? GUIDE_ENTRY_BY_ID[entryId] : null) ?? matchEntry(text);
    if (!entry) {
      return Promise.resolve({
        providerId: this.id,
        kind: 'none',
        entryId: null,
        paragraphs: [
          'I don’t have a reviewed answer for that. In this build I answer from a fixed set, so I would rather say so than make something up.',
          'A live Claude connection would take a question like this. Here is what I can answer from here.',
        ],
        sourceIds: [],
        suggestions: suggestionsFor(context),
      });
    }
    return Promise.resolve({
      providerId: this.id,
      kind: 'entry',
      entryId: entry.id,
      paragraphs: entry.answer(context),
      sourceIds: entry.sourceIds,
      suggestions: suggestionsFor(context, entry.id).slice(0, 3),
    });
  }
}

/** Shape a server route must return. Anything else is rejected. */
export function validateLiveAnswer(value: unknown, allowedSourceIds: string[]): { paragraphs: string[]; sourceIds: string[] } | null {
  const v = value as { paragraphs?: unknown; sourceIds?: unknown } | null;
  if (!v || !Array.isArray(v.paragraphs) || v.paragraphs.length === 0 || v.paragraphs.length > 6) return null;
  if (!v.paragraphs.every((p) => typeof p === 'string' && p.trim().length > 0 && p.length < 1200)) return null;
  const sourceIds = Array.isArray(v.sourceIds) ? v.sourceIds : [];
  if (!sourceIds.every((id) => typeof id === 'string' && allowedSourceIds.includes(id))) return null;
  return { paragraphs: v.paragraphs as string[], sourceIds: sourceIds as string[] };
}

/**
 * Calls a server-side route that holds the credential and talks to Claude.
 * The browser never sees a key. If the route fails or returns something that does
 * not validate, the scripted provider answers instead and says it did.
 */
export class LiveAskProvider implements AskProvider {
  readonly id = 'live-ask';
  readonly label = 'Live answers from Claude';
  readonly mode = 'live' as const;
  readonly note = 'Your question is sent to a server route that asks Claude, grounded in the sources cited here.';
  private readonly fallback = new ScenarioAskProvider();

  constructor(
    private readonly endpoint: string,
    private readonly fetcher: typeof fetch = (...args) => fetch(...args),
  ) {}

  suggestions(context: GuideContext): AskSuggestion[] {
    return this.fallback.suggestions(context);
  }

  async ask(request: AskRequest): Promise<AskResponse> {
    const allowedSourceIds = Object.keys(SOURCE_BY_ID);
    try {
      const response = await this.fetcher(this.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: request.text.slice(0, 600),
          context: request.context,
          sources: allowedSourceIds.map((id) => ({ id, title: SOURCE_BY_ID[id].title, summary: SOURCE_BY_ID[id].summary })),
        }),
      });
      if (!response.ok) throw new Error(`Route answered ${response.status}`);
      const valid = validateLiveAnswer(await response.json(), allowedSourceIds);
      if (!valid) throw new Error('The answer did not validate');
      return { providerId: this.id, kind: 'live', entryId: null, ...valid, suggestions: this.suggestions(request.context).slice(0, 3) };
    } catch {
      const scripted = await this.fallback.ask(request);
      return {
        ...scripted,
        paragraphs: ['The live connection did not answer, so this is a scripted answer.', ...scripted.paragraphs],
      };
    }
  }
}

/** Live only when a route is configured. Otherwise the scripted provider, labeled as such. */
export function activeAskProvider(endpoint: string = CONFIG.askEndpoint): AskProvider {
  return /^https:\/\//.test(endpoint) ? new LiveAskProvider(endpoint) : new ScenarioAskProvider();
}
