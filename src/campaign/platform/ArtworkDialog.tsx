import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Pause, Play, RotateCcw, X } from 'lucide-react';
import { ArrivalContext, syncArrivalTracks } from './platformArrival';
import { campaignAsset } from '../assetUrl';
import { PlatformPainting, originalAlt, platform } from './PlatformPlate';

interface ArtworkProps {
  /** True for the station platform. False for the still junction engraving. */
  animated: boolean;
  playing: boolean;
  motionActive: boolean;
  reduced: boolean;
  toggleMotion: () => void;
  replayArrival: () => void;
  close: () => void;
}
export function ArtworkDialog({ animated, playing, motionActive, reduced, toggleMotion, replayArrival, close }: ArtworkProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const arrival = useContext(ArrivalContext);
  const arrivalPosition = arrival.position;
  const [actualSize, setActualSize] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const view = viewport.current;
    if (!view) return;
    // Keep the locomotive and platform visible when examining the original pixels.
    view.scrollLeft = actualSize && animated ? platform.width * platform.focusX - view.clientWidth / 2 : 0;
    view.scrollTop = actualSize && animated ? platform.height * platform.focusY - view.clientHeight / 2 : 0;
  }, [actualSize, animated]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    syncArrivalTracks(dialog, arrivalPosition());
    // Match the visible frame when an operator enlarges a paused scene.
    const hero = document.querySelector('.sy-platform-slot .sy-platform-paint');
    const detail = dialog.querySelector('.sy-platform-paint');
    if (hero && detail) {
      const sourceAnimations = hero.getAnimations({ subtree: true });
      const targetAnimations = detail.getAnimations({ subtree: true });
      // The two paintings have the same layers in paint order, including the three palms.
      targetAnimations.forEach((target, index) => {
        const source = sourceAnimations[index];
        if (
          source instanceof CSSAnimation &&
          target instanceof CSSAnimation &&
          source.animationName === target.animationName &&
          source.currentTime != null
        ) {
          target.currentTime = source.currentTime;
        }
      });
    }
    return () => dialog.close();
  }, [arrivalPosition]);

  return (
    <dialog
      ref={ref}
      className="sy-art-dialog"
      aria-labelledby="sy-artwork-title"
      onCancel={close}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <div className="sy-art-window">
        <header>
          <h2 id="sy-artwork-title">{animated ? platform.title : 'The railway junction'}</h2>
          {animated && (
            <button
              type="button"
              disabled={reduced}
              onClick={toggleMotion}
              title={reduced ? 'System reduced motion is enabled' : undefined}
            >
              {playing && !reduced ? <Pause size={14} /> : <Play size={14} />}
              <span>{reduced ? 'Reduced motion' : playing ? 'Pause motion' : 'Play motion'}</span>
            </button>
          )}
          {animated && !reduced && (
            <button type="button" onClick={replayArrival} disabled={!arrival.ready} aria-label="Replay arrival" title="Replay arrival">
              <RotateCcw size={14} aria-hidden="true" />
              <span className="sy-detail-replay-label">Replay arrival</span>
            </button>
          )}
          <button
            type="button"
            aria-label={actualSize ? 'Fit artwork in window' : 'View at actual size'}
            onClick={() => setActualSize(!actualSize)}
          >
            {actualSize ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{actualSize ? 'Fit in window' : 'Actual size'}</span>
          </button>
          <button type="button" aria-label="Close artwork" title="Close artwork" onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div
          ref={viewport}
          className="sy-art-viewport"
          role="region"
          aria-label="Artwork detail"
          tabIndex={actualSize ? 0 : undefined}
          data-actual-size={actualSize}
          data-animated={animated}
        >
          {animated ? (
            <PlatformPainting detail playing={motionActive} />
          ) : (
            <img src={campaignAsset('campaign/junction.webp')} alt={originalAlt} />
          )}
        </div>
      </div>
    </dialog>
  );
}
