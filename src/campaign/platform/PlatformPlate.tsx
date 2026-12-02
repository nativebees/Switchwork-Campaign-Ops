import { useContext, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { ARRIVAL_MS, ArrivalContext, edgePlate, engineMask, syncArrivalTracks } from './platformArrival';
import { PlatformLights } from './PlatformLights';
import { PalmMotion } from './PalmMotion';
import { campaignAsset } from '../assetUrl';
import overlay from './platform-overlay.svg?raw';

export const platform = {
  asset: 'campaign/platform.webp',
  title: 'The station platform',
  alt: 'A copper streamliner at a glass-and-stone desert station. Palms rise behind the canopy and a round switch signal stands beside the rails.',
  width: 1921,
  height: 819,
  focusX: 0.67,
  focusY: 0.51,
  ink: '#173123',
};
export const plateStyle = {
  '--platform-native-width': platform.width + 'px',
  '--platform-native-height': platform.height + 'px',
  '--platform-ratio': platform.width / platform.height,
  '--platform-ink': platform.ink,
  '--sy-arrival-duration': ARRIVAL_MS + 'ms',
} as CSSProperties;
export const originalAlt = 'An engraved railway junction with a terracotta locomotive and branching tracks.';

const stationAtmosphere = { __html: overlay };

export function PlatformPainting({ detail = false, playing }: { detail?: boolean; playing: boolean }) {
  const arrival = useContext(ArrivalContext);
  const paint = useRef<HTMLDivElement>(null);
  const approaching = arrival.ready && !arrival.parked;
  useLayoutEffect(() => {
    if (!approaching || !paint.current) return;
    const align = () => {
      if (paint.current) syncArrivalTracks(paint.current, arrival.position());
    };
    align();
    const frame = requestAnimationFrame(align);
    return () => cancelAnimationFrame(frame);
  }, [approaching, playing, arrival.position, arrival.run]);
  return (
    <div
      ref={paint}
      data-approaching={approaching}
      data-waiting-for-art={!arrival.ready && !arrival.parked}
      className={'sy-platform-paint' + (detail ? ' sy-full-paint' : '')}
      role="img"
      aria-label={platform.alt}
      data-playing={playing}
      data-motion={playing ? 'running' : 'paused'}
    >
      <img src={campaignAsset(platform.asset)} alt="" width={platform.width} height={platform.height} />
      {arrival.palmsReady && <PalmMotion />}
      {approaching && (
        <div className="sy-arrival-layers" data-arrival-track="" aria-hidden="true">
          <img className="sy-arrival-edge" alt="" src={campaignAsset(edgePlate)} />
          {['side', 'cab'].map((part) => (
            <div key={part} className={'sy-arrival-engine sy-arrival-' + part} data-arrival-track="">
              <img alt="" src={campaignAsset(platform.asset)} style={{ maskImage: 'url("' + campaignAsset(engineMask) + '")' }} />
            </div>
          ))}
        </div>
      )}
      <div className="sy-platform-additions" aria-hidden="true" dangerouslySetInnerHTML={stationAtmosphere} />
      {(arrival.ready || arrival.parked) && <PlatformLights parked={arrival.parked} />}
    </div>
  );
}

export function PlatformPlate({ hidden, playing }: { hidden: boolean; playing: boolean }) {
  return (
    <div className="sy-platform-slot" aria-hidden={hidden}>
      <div className="sy-platform-plate">
        <PlatformPainting playing={playing && !hidden} />
      </div>
    </div>
  );
}
