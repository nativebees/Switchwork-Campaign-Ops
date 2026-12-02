import { ACCOUNT } from './account';
import type { SellerProfileId } from '../types';

/**
 * The guide's answer set. In this build the dock answers from these reviewed
 * entries only. Free text is matched to the closest entry, and anything else gets
 * an honest "I don't have that" with the questions it can answer.
 */

export type GuideView = 'home' | 'account' | 'rehearsal' | 'studio' | 'preview' | 'review';

export interface GuideContext {
  view: GuideView;
  sellerId: SellerProfileId;
  constraintKnown: boolean;
  decisionRecorded: boolean;
  programChanges: number;
  rubricPoints: number;
  rubricMax: number;
  /** The discovery question the coaching provider suggests for this seller. */
  suggestedQuestion: string;
}

export interface GuideEntry {
  id: string;
  question: string;
  keywords: string[];
  views: GuideView[];
  answer: (ctx: GuideContext) => string[];
  sourceIds: string[];
}

const SPONSOR = ACCOUNT.sponsor.name.split(' ')[0];

export const GUIDE_ENTRIES: GuideEntry[] = [
  {
    id: 'what-is-fieldwork',
    question: 'What is Fieldwork for?',
    keywords: ['fieldwork', 'purpose', 'tool', 'guide', 'for', 'about', 'does'],
    views: ['home'],
    answer: () => [
      'Fieldwork takes you from a customer’s Smart Report to a discovery question, a tailored enablement plan and a way to show the work got better.',
      'The idea behind it is simple. Customers who can see their own teams doing better work with Claude renew and grow. So the seller’s job is to help them get there, starting with a useful conversation.',
    ],
    sourceIds: [],
  },
  {
    id: 'what-is-smart-report',
    question: 'What is a Smart Report?',
    keywords: ['smart', 'report', 'reports', 'analytics', 'feature', 'dashboard', 'workstream', 'workstreams'],
    views: ['home', 'account'],
    answer: () => [
      'Smart reports are an analytics feature on Claude Enterprise plans. An owner or admin creates one for a team or department and a range of up to 28 days. Claude reads a sample of transcripts in that scope and reports on the work getting done, what it costs at list price, where sessions hit friction and which repeated patterns are worth packaging as shared skills.',
      'The report in this demo is synthetic. Its sections and units follow the help article. The numbers, session summaries and layout are Fieldwork’s own.',
    ],
    sourceIds: ['src-smart-reports-doc', 'src-smart-report'],
  },
  {
    id: 'how-to-get-one',
    question: 'How would I get a customer’s Smart Report?',
    keywords: ['get', 'access', 'share', 'shared', 'see', 'obtain', 'permission', 'customer', 'owner', 'admin', 'request'],
    views: ['account'],
    answer: () => [
      'You don’t have one by default. The feature is off until the customer’s owner turns it on, and only their owners, admins and delegated leads can create or view a report.',
      'The customer chooses to share it with you, and attribution to individuals stays off unless they decide otherwise. Asking for it is a useful discovery move in itself. It tells you whether your champion has the access and the appetite to look at the work.',
    ],
    sourceIds: ['src-smart-reports-doc'],
  },
  {
    id: 'what-it-cannot-tell',
    question: 'What can’t this report tell me?',
    keywords: ['cannot', 'cant', 'limit', 'limits', 'limitation', 'missing', 'trust', 'reliable', 'accurate', 'accuracy', 'wrong', 'tell'],
    views: ['account'],
    answer: () => [
      'It counts sessions and spend. It can show that campaign briefs are reworked often. It cannot say why a brief was sent back, who sent it back or what good looks like to this customer.',
      'It is built from a sample of transcripts, and it is not designed for judging individual people. Read every finding as a reason to ask a question.',
    ],
    sourceIds: ['src-smart-reports-doc', 'src-smart-report'],
  },
  {
    id: 'why-hypothesis',
    question: 'Why is this a hypothesis and not a diagnosis?',
    keywords: ['hypothesis', 'diagnosis', 'assume', 'assumption', 'gap', 'skill', 'why', 'prove', 'conclude'],
    views: ['account'],
    answer: () => [
      'Because the data shows a pattern, and a pattern has more than one explanation. A repeated workflow might be waste. It might also be the right way to do that job.',
      'If you walk in with a diagnosis, the customer has to defend their team. If you walk in with a hypothesis, they correct you, and the correction is the discovery.',
    ],
    sourceIds: ['src-smart-report'],
  },
  {
    id: 'what-to-ask',
    question: `What should I ask ${SPONSOR} first?`,
    keywords: ['ask', 'question', 'discovery', 'first', 'open', 'opening', 'say', 'start', 'conversation', 'dana'],
    views: ['account', 'rehearsal'],
    answer: (ctx) => [
      `Start with this: “${ctx.suggestedQuestion}”`,
      ctx.sellerId === 'ae-new'
        ? 'It asks about a real, recent piece of work and where it broke. Early in a role, that habit matters more than any pitch: state what you saw, then ask.'
        : 'It gets the sponsor to define the pass mark before the pilot starts. With your history on the account, you can afford to ask for a commitment.',
    ],
    sourceIds: ['src-sponsor-note'],
  },
  {
    id: 'why-not-pitch',
    question: 'The report recommends a shared skill. Why not pitch that?',
    keywords: ['pitch', 'recommend', 'recommends', 'recommendation', 'skill', 'sell', 'propose', 'solution', 'just', 'package'],
    views: ['account', 'studio'],
    answer: () => [
      'Because the report sees the pattern and not the pain. It knows briefs repeat. It does not know what the campaign owner rejects.',
      'Prescribing before discovery is the fastest way to solve the wrong problem. Bring the recommendation as a question, let the customer tell you what is in the way, then shape the plan around that. A plan built on their words is one they will run.',
    ],
    sourceIds: ['src-smart-report', 'src-sponsor-constraint'],
  },
  {
    id: 'expansion',
    question: 'When is it right to talk about more seats?',
    keywords: ['expansion', 'expand', 'seat', 'seats', 'upsell', 'upgrade', 'renewal', 'grow', 'growth', 'more', 'license', 'licenses'],
    views: ['rehearsal', 'review'],
    answer: () => [
      'After the customer has seen a result they chose themselves. Agree one measure before the work starts, show that it moved, and the expansion conversation becomes their idea.',
      `${SPONSOR} said it plainly on the last call: value before any conversation about seats. Activity is not value, so an active-seat number does not earn that conversation.`,
    ],
    sourceIds: ['src-sponsor-note'],
  },
  {
    id: 'what-changed',
    question: `What changed after ${SPONSOR}’s answer?`,
    keywords: ['changed', 'change', 'constraint', 'answer', 'said', 'revise', 'revised', 'program', 'plan', 'why', 'different'],
    views: ['studio', 'preview', 'review'],
    answer: (ctx) =>
      ctx.constraintKnown
        ? [
            `${SPONSOR} said the team repeats campaign briefs, but the sticking point is unsupported product claims, and approval has to stay with the campaign owner.`,
            `So the plan moves from “package the pattern” to “check the claims and keep the owner’s approval”. ${
              ctx.programChanges > 0
                ? `The program has ${ctx.programChanges} ${ctx.programChanges === 1 ? 'change' : 'changes'} since she said it. The review lists each one with its reason.`
                : 'The program has not been changed yet. The studio shows the suggested changes, and each one opens as a preview first.'
            }`,
          ]
        : [
            'You have not heard it yet. Rehearse the conversation and ask your first question. What the customer says will change the plan.',
          ],
    sourceIds: ['src-sponsor-constraint'],
  },
  {
    id: 'score',
    question: 'How is my practice scored?',
    keywords: ['score', 'scored', 'scoring', 'points', 'rubric', 'criteria', 'grade', 'graded', 'seven', 'ten', 'marks'],
    views: ['rehearsal', 'review'],
    answer: (ctx) => [
      `You are at ${ctx.rubricPoints} of ${ctx.rubricMax}. Five criteria, two points each, read from the choices you make and from the program you actually build.`,
      'Two of the five look at the program itself. Good answers in the conversation top out at seven, and the rest arrives when the plan reflects what the customer said. Anything you type in your own words is kept for you and never scored.',
    ],
    sourceIds: [],
  },
  {
    id: 'measure',
    question: 'How would we know this worked?',
    keywords: [
      'measure',
      'measured',
      'measurement',
      'impact',
      'ramp',
      'win',
      'rate',
      'attainment',
      'proof',
      'value',
      'roi',
      'worked',
      'success',
      'know',
    ],
    views: ['review'],
    answer: () => [
      'In four steps, each one harder to fake than the last: the guidance gets used before real meetings, the seller behaves differently in the room, the customer’s own measure moves, and then ramp time, win rate and attainment follow.',
      'None of that is measured here. The review marks every one of them as proposed, and it leaves completion and satisfaction off the list on purpose.',
    ],
    sourceIds: [],
  },
  {
    id: 'studio-help',
    question: 'How do I change the program?',
    keywords: ['drag', 'move', 'add', 'remove', 'lesson', 'lessons', 'edit', 'studio', 'reorder', 'keyboard', 'build', 'how'],
    views: ['studio'],
    answer: () => [
      'Drag a lesson from the library into the journey, or use its plus button. Drag a lesson by its handle to reorder it, or use the arrow buttons. Select a lesson to edit it on the right.',
      'Suggested changes always open as a preview. Nothing replaces your work until you apply it, and a removed lesson can be brought back with Undo.',
    ],
    sourceIds: [],
  },
  {
    id: 'finance',
    question: 'Why does Finance say “check access first”?',
    keywords: ['finance', 'access', 'restricted', 'permission', 'permissions', 'unavailable', 'check'],
    views: ['account'],
    answer: () => [
      'Skills are restricted for Finance in this scenario, so “no Skill use” cannot be observed there. An unavailable value is not a zero.',
      'People cannot use what they have not been given. Find out whether the restriction is deliberate and who owns it before anyone suggests training.',
    ],
    sourceIds: ['src-snapshot', 'src-analytics-api'],
  },
  {
    id: 'is-this-claude',
    question: 'Is this Claude answering?',
    keywords: ['claude', 'ai', 'model', 'real', 'live', 'chatbot', 'bot', 'who', 'pip', 'you', 'llm', 'answering'],
    views: ['home', 'account', 'rehearsal', 'studio', 'preview', 'review'],
    answer: () => [
      'No. In this build I answer from a fixed set of reviewed answers, and anything you type is matched to the closest one. Nothing you type leaves your browser.',
      'The dock is built to take a live Claude connection: a server-side route that holds the key and grounds each answer in the same sources cited here. That needs an account and a budget, so it stays off until the author adds it. When it is on, this label changes and says so.',
    ],
    sourceIds: [],
  },
  {
    id: 'synthetic',
    question: 'What here is real?',
    keywords: ['real', 'synthetic', 'fake', 'data', 'simulated', 'demo', 'true', 'made', 'invented', 'actual'],
    views: ['home', 'preview'],
    answer: () => [
      'The product feature is real: Smart reports exist, and the help article is cited. Meridian Works, its people, its report and every number are invented.',
      'The coaching is scripted, and no outcome is claimed. “How this works” in the header has the full list.',
    ],
    sourceIds: ['src-smart-reports-doc'],
  },
];

export const GUIDE_ENTRY_BY_ID: Record<string, GuideEntry> = Object.fromEntries(GUIDE_ENTRIES.map((e) => [e.id, e]));
