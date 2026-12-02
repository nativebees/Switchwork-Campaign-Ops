import { createContext, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { campaignAsset } from '../assetUrl';
import { palmImagePaths } from './PalmMotion';

export const ARRIVAL_MS = 14500;
export const engineMask = 'campaign/engine-mask.webp';
export const edgePlate = 'campaign/edge-plate.webp';
export const ArrivalContext = createContext({
  ready: false,
  palmsReady: false,
  parked: true,
  run: 0,
  position: (): number => ARRIVAL_MS,
});

/** One scene clock for the visit. It keeps running across route changes and while the artwork viewer is open. */
export function usePlatformArrival(playing: boolean, reduced: boolean) {
  const [ready, setReady] = useState(false);
  const [palmsReady, setPalmsReady] = useState(false);
  const [parked, setParked] = useState(reduced);
  const [run, setRun] = useState(0);
  const timer = useRef({ elapsed: 0, startedAt: null as number | null });
  const position = useCallback(() => {
    const { elapsed, startedAt } = timer.current;
    return Math.min(ARRIVAL_MS, elapsed + (startedAt === null ? 0 : performance.now() - startedAt));
  }, []);

  useEffect(() => {
    if (reduced) {
      setParked(true);
      return;
    }
    if (ready) return;
    let active = true;
    const decode = (paths: string[]) =>
      Promise.all(
        paths.map((path) => {
          const image = new Image();
          image.src = campaignAsset(path);
          return image.decode();
        }),
      );
    // The first moving frame includes the background crowns, even on a cold cache.
    Promise.allSettled([decode(['campaign/platform.webp', engineMask, edgePlate]), decode(palmImagePaths)]).then(([train, palms]) => {
      if (!active) return;
      setPalmsReady(palms.status === 'fulfilled');
      if (train.status === 'fulfilled') setReady(true);
      else setParked(true);
    });
    return () => {
      active = false;
    };
  }, [ready, reduced]);

  const replay = useCallback(() => {
    if (!ready || reduced) return;
    timer.current = { elapsed: 0, startedAt: null };
    setParked(false);
    setRun((count) => count + 1);
  }, [ready, reduced]);

  useLayoutEffect(() => {
    if (!playing || !ready || parked || reduced) return;
    timer.current.startedAt = performance.now();
    const end = window.setTimeout(
      () => {
        timer.current = { elapsed: ARRIVAL_MS, startedAt: null };
        setParked(true);
      },
      Math.max(0, ARRIVAL_MS - timer.current.elapsed),
    );
    return () => {
      window.clearTimeout(end);
      timer.current = { elapsed: position(), startedAt: null };
    };
  }, [playing, ready, parked, reduced, position, run]);

  return { ready, palmsReady, parked: parked || reduced, position, run, replay };
}

export function syncArrivalTracks(container: Element, elapsed: number) {
  container.querySelectorAll<HTMLElement>('[data-arrival-track]').forEach((node) => {
    node.getAnimations().forEach((animation) => {
      animation.currentTime = elapsed;
    });
  });
}
