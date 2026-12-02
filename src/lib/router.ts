import { useCallback, useEffect, useState } from 'react';

/**
 * Hash navigation. Direct links such as #/studio survive a reload on any static
 * host with no server configuration. The URL identifies a view, not a visitor's
 * local edits.
 */

export type ViewId = 'home' | 'account' | 'rehearsal' | 'studio' | 'preview' | 'review';

/** The five steps of the guide. The welcome page ('home') sits in front of them. */
export const VIEWS: Array<{ id: Exclude<ViewId, 'home'>; label: string; step: number; summary: string }> = [
  { id: 'account', label: 'Signal', step: 1, summary: 'Read the Smart Report and pick the signal worth a conversation.' },
  { id: 'rehearsal', label: 'Rehearse', step: 2, summary: 'Practise discovery with a scripted sponsor. The customer changes the brief.' },
  { id: 'studio', label: 'Build', step: 3, summary: 'Shape an enablement plan around what the customer told you.' },
  { id: 'preview', label: 'Preview', step: 4, summary: 'See the plan as the customer’s team will, and try the practice.' },
  { id: 'review', label: 'Prove', step: 5, summary: 'Compare before and after, and set the measures that show it worked.' },
];

export interface Route {
  view: ViewId;
  param: string | null;
}

export function parseHash(hash: string): Route {
  const [, view, param] = hash.replace(/^#/, '').split('/');
  const known = VIEWS.find((v) => v.id === view);
  return { view: known ? known.id : 'home', param: known && param ? decodeURIComponent(param) : null };
}

export function hrefFor(view: ViewId, param?: string | null): string {
  if (view === 'home') return '#/';
  return `#/${view}${param ? `/${encodeURIComponent(param)}` : ''}`;
}

export function useHashRoute(): { route: Route; navigate: (view: ViewId, param?: string | null) => void } {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((view: ViewId, param?: string | null) => {
    const next = hrefFor(view, param);
    if (window.location.hash === next) return;
    window.location.hash = next;
  }, []);

  return { route, navigate };
}
