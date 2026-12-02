import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** True when the visitor has asked for less motion. Every animation here honours it. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Fades and lifts its content in. `i` staggers siblings. */
export function Reveal({ children, i = 0, className, testId }: { children: ReactNode; i?: number; className?: string; testId?: string }) {
  return (
    <div className={cn('reveal', className)} style={{ '--i': i } as CSSProperties} data-testid={testId}>
      {children}
    </div>
  );
}

/** Animated open and close. Closed content is inert, so it cannot be tabbed into. */
export function Collapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn('collapse-grid', className)} data-open={open} inert={!open}>
      <div>{children}</div>
    </div>
  );
}

/**
 * A stage in a guided flow. It appears only once it is reached, animates in and
 * brings itself into view, so the page reads one step at a time.
 */
export function Stage({
  show,
  children,
  className,
  testId,
  scroll = true,
}: {
  show: boolean;
  children: ReactNode;
  className?: string;
  testId?: string;
  scroll?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const wasShown = useRef(show);
  useEffect(() => {
    if (show && !wasShown.current && scroll) {
      const el = ref.current;
      // Wait a frame so the new content has a size to scroll to.
      window.requestAnimationFrame(() => el?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }));
    }
    wasShown.current = show;
  }, [show, scroll]);
  if (!show) return null;
  return (
    <div ref={ref} className={cn('reveal scroll-mt-28', className)} data-testid={testId}>
      {children}
    </div>
  );
}

/** Counts up to a number once, when it first renders. */
export function CountUp({
  value,
  format = (n) => Math.round(n).toLocaleString('en-US'),
  durationMs = 900,
}: {
  value: number;
  format?: (n: number) => string;
  durationMs?: number;
}) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : 0));
  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      setShown(value * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs]);
  return (
    <span className="tabular">
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true">{format(shown)}</span>
    </span>
  );
}
