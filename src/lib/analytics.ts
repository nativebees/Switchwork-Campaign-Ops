import { CONFIG } from '../config';

/**
 * Visit counting with GoatCounter: no cookies, no cross-site identifiers, and no
 * personal profile. It is off unless a site code is configured, off on localhost,
 * and off for visitors who send Do Not Track or Global Privacy Control.
 *
 * Only the view name is sent (for example "/studio"). Nothing a visitor types,
 * chooses or builds is ever included.
 */

type GoatCounter = { count?: (vars: { path: string; title?: string; event?: boolean }) => void; no_onload?: boolean };

declare global {
  interface Window {
    goatcounter?: GoatCounter;
  }
}

export interface AnalyticsStatus {
  enabled: boolean;
  reason: string;
}

export function analyticsStatus(
  code: string = CONFIG.goatcounterCode,
  env: { hostname: string; doNotTrack: boolean } = {
    hostname: globalThis.location?.hostname ?? '',
    doNotTrack:
      globalThis.navigator?.doNotTrack === '1' ||
      (globalThis.navigator as { globalPrivacyControl?: boolean } | undefined)?.globalPrivacyControl === true,
  },
): AnalyticsStatus {
  if (!/^[a-z0-9-]{2,}$/i.test(code)) return { enabled: false, reason: 'No analytics service is configured.' };
  if (env.hostname === 'localhost' || env.hostname === '127.0.0.1' || env.hostname === '') {
    return { enabled: false, reason: 'Visit counting is off on local addresses.' };
  }
  if (env.doNotTrack) return { enabled: false, reason: 'Your browser asked not to be tracked, so this visit is not counted.' };
  return { enabled: true, reason: 'Visits are counted with GoatCounter. No cookies are set.' };
}

let started = false;

/** Load the counter once. Safe to call when analytics is off. */
export function startAnalytics(): void {
  if (started || !analyticsStatus().enabled) return;
  started = true;
  // Hash routes are counted by hand, so the script's automatic first count is turned off.
  window.goatcounter = { no_onload: true };
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.dataset.goatcounter = `https://${CONFIG.goatcounterCode}.goatcounter.com/count`;
  script.onload = () => trackView(currentView());
  document.head.appendChild(script);
}

function currentView(): string {
  const view = window.location.hash.replace(/^#\/?/, '').split('/')[0];
  return `/${view || 'home'}`;
}

/** Count a view change. Only the view name is sent. */
export function trackView(path: string): void {
  if (!started) return;
  window.goatcounter?.count?.({ path, title: document.title });
}
