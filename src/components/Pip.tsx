import { useId, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import type { PipState } from '../providers/coaching';

/**
 * Pip, the practice guide.
 *
 * An original character: a terracotta ink-seed with a folded-paper sprout. It is
 * drawn here as inline SVG. It is not the Claude logo, not an Anthropic mascot and
 * not derived from either.
 *
 * Motion is small on purpose: a blink every few seconds, a slow breath when Pip is
 * waiting in the dock and three dots while it is considering. All of it stops for
 * visitors who ask for reduced motion.
 */

const LABEL: Record<PipState, string> = {
  ready: 'Pip, ready',
  considering: 'Pip, considering',
  nudge: 'Pip, with a suggestion',
  done: 'Pip, task complete',
};

const INK = '#141413';

function Face({ state }: { state: PipState }) {
  if (state === 'done') {
    return (
      <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round">
        <path d="M22.500 40.500c1.900-3.900 6.900-3.900 8.800 0" />
        <path d="M40.700 40.500c1.900-3.900 6.900-3.900 8.800 0" />
        <path d="M31 48.500c2.600 3 7.400 3 10 0" />
      </g>
    );
  }
  const gaze = state === 'considering' ? { x: -1.5, y: -2.2 } : state === 'nudge' ? { x: 1.7, y: 0.6 } : { x: 0, y: 0 };
  return (
    <g>
      {/* The eyes blink as one group, scaled around their own centre. */}
      <g className="animate-blink" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
        <ellipse cx="27" cy="39.500" rx="4.300" ry="5.400" fill={INK} />
        <ellipse cx="45" cy="39.500" rx="4.300" ry="5.400" fill={INK} />
        <circle cx={28.4 + gaze.x} cy={37.4 + gaze.y} r="1.600" fill="#FAF9F5" />
        <circle cx={46.4 + gaze.x} cy={37.4 + gaze.y} r="1.600" fill="#FAF9F5" />
      </g>
      {state === 'nudge' && <path d="M40 30.500c2.800-2 6.600-2 9.400-.2" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />}
      {state === 'considering' ? (
        <path d="M32.500 49.500h7" fill="none" stroke={INK} strokeWidth="2.200" strokeLinecap="round" />
      ) : (
        <path d="M32 48.500c2 2.200 6 2.200 8 0" fill="none" stroke={INK} strokeWidth="2.200" strokeLinecap="round" />
      )}
    </g>
  );
}

interface PipProps {
  state?: PipState;
  size?: number;
  className?: string;
  decorative?: boolean;
  /** A slow breathing motion for when Pip is waiting. Off by default. */
  idle?: boolean;
}

export function Pip({ state = 'ready', size = 40, className, decorative = false, idle = false }: PipProps) {
  const id = useId();
  const body = `${id}-body`;
  const shine = `${id}-shine`;
  return (
    <svg
      viewBox="0 0 72 72"
      width={size}
      height={size}
      className={cn('shrink-0 overflow-visible', className)}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : LABEL[state]}
      aria-hidden={decorative ? true : undefined}
      data-pip-state={state}
    >
      <defs>
        <linearGradient id={body} x1="14" y1="12" x2="58" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E6906F" />
          <stop offset="0.55" stopColor="#D97757" />
          <stop offset="1" stopColor="#BE5C3C" />
        </linearGradient>
        <radialGradient id={shine} cx="0" cy="0" r="1" gradientTransform="matrix(15 0 0 11 26 25)" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.38" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="36" cy="66.500" rx="17" ry="2.600" fill={INK} opacity="0.1" />

      <g className={idle ? 'animate-breathe' : undefined}>
        {/* Folded-paper sprout */}
        <path
          d="M37 15.500c1.500-6.500 7-10.500 14.500-10.500-1 6.800-5.500 11.500-12.500 12.500Z"
          fill="#FAF9F5"
          stroke="#A8482A"
          strokeWidth="1.300"
          strokeLinejoin="round"
        />
        <path d="M38 16.500 51 5.500" fill="none" stroke="#A8482A" strokeWidth="1.100" strokeLinecap="round" opacity="0.7" />

        {/* Ink-seed body */}
        <path
          d="M36 14.500c13.500 0 24 10.800 24 25.200 0 14-10.200 24.300-24 24.300S12 53.700 12 39.700c0-14.400 10.500-25.200 24-25.200Z"
          fill={`url(#${body})`}
        />
        <path
          d="M36 14.500c13.500 0 24 10.800 24 25.200 0 14-10.200 24.300-24 24.300S12 53.700 12 39.700c0-14.400 10.500-25.200 24-25.200Z"
          fill={`url(#${shine})`}
        />

        {/* Cheeks */}
        <ellipse cx="20.500" cy="46.500" rx="3.400" ry="2.200" fill="#F4B79F" opacity="0.75" />
        <ellipse cx="51.500" cy="46.500" rx="3.400" ry="2.200" fill="#F4B79F" opacity="0.75" />

        <Face state={state} />

        {state === 'considering' && (
          <g fill="#5C5B57">
            {[0, 1, 2].map((i) => (
              <circle
                key={i}
                cx={56 + i * 5.5}
                cy={14 - i * 2.5}
                r={1.7 + i * 0.3}
                className="animate-dot"
                style={{ animationDelay: `${i * 160}ms` }}
              />
            ))}
          </g>
        )}
        {state === 'nudge' && (
          <path
            d="M63 36l5.500 3.700L63 43.400"
            fill="none"
            stroke="#A8482A"
            strokeWidth="2.400"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {state === 'done' && (
          <g>
            <circle cx="57" cy="17" r="7.500" fill="#EEF2E7" stroke="#4C6035" strokeWidth="1.300" />
            <path
              d="M53.500 17.200l2.500 2.600 4.600-5.200"
              fill="none"
              stroke="#4C6035"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}
      </g>
    </svg>
  );
}

const NOTE_TONE: Record<PipState, string> = {
  ready: 'border-rule-strong bg-paper',
  considering: 'border-rule-strong bg-paper',
  nudge: 'border-terracotta/60 bg-terracotta-wash',
  done: 'border-sage/60 bg-sage-wash',
};

/** An inline note from Pip. It sits in the flow of the page and never covers the work. */
export function PipNote({
  state = 'ready',
  children,
  className,
  testId,
}: {
  state?: PipState;
  children: ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <div role="note" data-testid={testId} className={cn('flex animate-pop items-start gap-3', className)}>
      <Pip state={state} size={44} />
      <div
        className={cn('relative min-w-0 flex-1 rounded-2xl rounded-tl-sm border px-4 py-3 text-[13.5px] leading-relaxed', NOTE_TONE[state])}
      >
        <span className="sr-only">Pip, the practice guide, says: </span>
        {children}
      </div>
    </div>
  );
}
