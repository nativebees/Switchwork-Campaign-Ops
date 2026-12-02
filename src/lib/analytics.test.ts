import { describe, expect, it } from 'vitest';
import { analyticsStatus } from './analytics';

const live = { hostname: 'nativebees.github.io', doNotTrack: false };

describe('analyticsStatus', () => {
  it('is off when no site code is configured', () => {
    expect(analyticsStatus('', live).enabled).toBe(false);
    expect(analyticsStatus('', live).reason).toBe('No analytics service is configured.');
  });

  it('rejects a code that is not a plain site code', () => {
    expect(analyticsStatus('https://evil.test/x', live).enabled).toBe(false);
    expect(analyticsStatus('a b', live).enabled).toBe(false);
  });

  it('is off on local addresses', () => {
    expect(analyticsStatus('fieldwork', { hostname: 'localhost', doNotTrack: false }).enabled).toBe(false);
    expect(analyticsStatus('fieldwork', { hostname: '127.0.0.1', doNotTrack: false }).enabled).toBe(false);
  });

  it('respects Do Not Track and Global Privacy Control', () => {
    const status = analyticsStatus('fieldwork', { ...live, doNotTrack: true });
    expect(status.enabled).toBe(false);
    expect(status.reason).toContain('asked not to be tracked');
  });

  it('is on for a configured code on a public host', () => {
    expect(analyticsStatus('fieldwork', live)).toEqual({
      enabled: true,
      reason: 'Visits are counted with GoatCounter. No cookies are set.',
    });
  });

  it('is off in this build', () => {
    expect(analyticsStatus().enabled).toBe(false);
  });
});
