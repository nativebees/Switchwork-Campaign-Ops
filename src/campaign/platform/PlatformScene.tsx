import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image as ImageIcon, Maximize2, Pause, Play, RotateCcw } from 'lucide-react';
import { ArrivalContext, usePlatformArrival } from './platformArrival';
import { plateStyle } from './PlatformPlate';
import { ArtworkDialog } from './ArtworkDialog';
import './platform-scene.css';
import './train-arrival.css';

/**
 * The control room's hero artwork. The station platform is the animated plate.
 * The railway junction is the original still engraving, kept as a choice in
 * Workspace settings.
 */
export type Artwork = 'platform' | 'junction';

const ARTWORK_KEY = 'switchyard.artwork.v1';
const reducedMotion = '(prefers-reduced-motion: reduce)';

function savedArtwork(): Artwork {
  try {
    return localStorage.getItem(ARTWORK_KEY) === 'junction' ? 'junction' : 'platform';
  } catch {
    return 'platform';
  }
}

interface Scene {
  artwork: Artwork;
  setArtwork: (artwork: Artwork) => void;
  /** The operator's choice. Motion also stops for a hidden tab and for reduced motion. */
  playing: boolean;
  /** True only while the platform plate is actually moving. */
  motionActive: boolean;
  reduced: boolean;
  arrivalReady: boolean;
  toggleMotion: () => void;
  replayArrival: () => void;
  openArtwork: (opener: HTMLElement) => void;
}

const SceneContext = createContext<Scene | null>(null);

export function useScene(): Scene {
  const scene = useContext(SceneContext);
  if (!scene) throw new Error('useScene needs a PlatformScene above it.');
  return scene;
}

/** Owns the one scene clock for the workspace, so the arrival survives route changes and the artwork viewer. */
export function PlatformScene({ children }: { children: ReactNode }) {
  const [artwork, setArtworkState] = useState<Artwork>(savedArtwork);
  const [reduced, setReduced] = useState(() => window.matchMedia(reducedMotion).matches);
  const [playing, setPlaying] = useState(() => !window.matchMedia(reducedMotion).matches);
  const [tabVisible, setTabVisible] = useState(() => !document.hidden);
  const [artOpen, setArtOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const update = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  useEffect(() => {
    const query = window.matchMedia(reducedMotion);
    const update = () => {
      setReduced(query.matches);
      if (query.matches) setPlaying(false);
    };
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const motionActive = playing && tabVisible && !reduced && artwork === 'platform';
  const arrival = usePlatformArrival(motionActive, reduced);
  const replay = arrival.replay;

  const setArtwork = useCallback((next: Artwork) => {
    setArtworkState(next);
    try {
      localStorage.setItem(ARTWORK_KEY, next);
    } catch {
      /* the choice still applies for this visit */
    }
  }, []);
  const toggleMotion = useCallback(() => setPlaying((on) => !on), []);
  const replayArrival = useCallback(() => {
    replay();
    setPlaying(true);
  }, [replay]);
  const openArtwork = useCallback((from: HTMLElement) => {
    opener.current = from;
    setArtOpen(true);
  }, []);
  const closeArtwork = () => {
    setArtOpen(false);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  };

  const scene = useMemo<Scene>(
    () => ({
      artwork,
      setArtwork,
      playing,
      motionActive,
      reduced,
      arrivalReady: arrival.ready,
      toggleMotion,
      replayArrival,
      openArtwork,
    }),
    [artwork, setArtwork, playing, motionActive, reduced, arrival.ready, toggleMotion, replayArrival, openArtwork],
  );

  return (
    <ArrivalContext.Provider value={arrival}>
      <SceneContext.Provider value={scene}>
        <div className="sy-scene" style={plateStyle} data-artwork={artwork}>
          {children}
          {artOpen && (
            <ArtworkDialog
              animated={artwork === 'platform'}
              reduced={reduced}
              playing={playing}
              motionActive={motionActive}
              replayArrival={replayArrival}
              toggleMotion={toggleMotion}
              close={closeArtwork}
            />
          )}
        </div>
      </SceneContext.Provider>
    </ArrivalContext.Provider>
  );
}

/** Pause, replay and enlarge. These sit on the artwork they control. */
export function SceneControls() {
  const { artwork, playing, reduced, arrivalReady, toggleMotion, replayArrival, openArtwork } = useScene();
  const animated = artwork === 'platform';
  const motionLabel = reduced ? 'Reduced motion' : playing ? 'Pause motion' : 'Play motion';
  return (
    <div className="sy-scene-controls" role="group" aria-label="Control room artwork">
      {animated && (
        <button
          type="button"
          disabled={reduced}
          aria-label={motionLabel}
          title={reduced ? 'Your system asks for reduced motion, so the scene is still' : motionLabel}
          onClick={toggleMotion}
        >
          {playing && !reduced ? <Pause size={14} fill="currentColor" aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
        </button>
      )}
      {animated && !reduced && (
        <button type="button" disabled={!arrivalReady} aria-label="Replay arrival" title="Replay arrival" onClick={replayArrival}>
          <RotateCcw size={14} aria-hidden="true" />
        </button>
      )}
      <button type="button" aria-label="View artwork" title="View artwork" onClick={(event) => openArtwork(event.currentTarget)}>
        <Maximize2 size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

const choices: { id: Artwork; label: string }[] = [
  { id: 'platform', label: 'Station platform' },
  { id: 'junction', label: 'Railway junction' },
];

/** A row for Workspace settings. The choice is a preference, so it outlives a campaign reset. */
export function ArtworkSetting() {
  const { artwork, setArtwork } = useScene();
  return (
    <div className="sy-artwork-setting">
      <ImageIcon aria-hidden="true" />
      <span id="sy-artwork-setting-label">Control room artwork</span>
      <div className="sy-tabs" role="group" aria-labelledby="sy-artwork-setting-label">
        {choices.map(({ id, label }) => (
          <button type="button" key={id} aria-pressed={artwork === id} onClick={() => setArtwork(id)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
