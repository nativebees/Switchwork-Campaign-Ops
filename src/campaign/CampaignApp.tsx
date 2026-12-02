import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  ExternalLink,
  FileArchive,
  FolderOpen,
  GitFork,
  LayoutDashboard,
  ListChecks,
  PanelLeft,
  PanelsTopLeft,
  Plus,
  RadioTower,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { downloadText } from '../lib/download';
import { campaignAsset } from './assetUrl';
import { Calendar as CalendarView } from './Calendar';
import { Control, openDecisionCount, type Destination } from './Control';
import { Intake } from './Intake';
import { Launch } from './Launch';
import { Studio } from './Studio';
import { Performance } from './Performance';
import { blankCampaign, displayDate, routeHref, seedCampaigns, STORAGE_KEY } from './model';
import { getReadiness } from './readiness';
import { PRIMARY_ID, type Campaign } from './types';
import { PlatformPlate, originalAlt } from './platform/PlatformPlate';
import { ArtworkSetting, SceneControls, useScene } from './platform/PlatformScene';
import './switchyard.css';

const nav: { view: Destination; label: string; icon: LucideIcon }[] = [
  { view: 'control', label: 'Control room', icon: LayoutDashboard },
  { view: 'studio', label: 'Campaign studio', icon: PanelsTopLeft },
  { view: 'launch', label: 'Launch review', icon: GitFork },
  { view: 'performance', label: 'Performance', icon: Activity },
];
const showPrivateHandoff = import.meta.env.MODE !== 'pages' && __SWITCHYARD_HAS_PRIVATE_REFERENCE__;

type Dialog = null | 'guide' | 'settings' | 'reset' | 'downloads' | 'calendar' | 'readiness';
function readStore(): Campaign[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return seedCampaigns();
  const record = JSON.parse(raw);
  if (
    record.version !== 1 ||
    !Array.isArray(record.campaigns) ||
    !record.campaigns.some((c: Campaign) => c.id === PRIMARY_ID) ||
    !record.campaigns.every(
      (c: Campaign) =>
        c.id &&
        c.name &&
        c.brief &&
        c.budget &&
        Array.isArray(c.markets) &&
        Array.isArray(c.assets) &&
        Array.isArray(c.audit) &&
        Array.isArray(c.receipts),
    )
  ) {
    throw new Error('Saved workspace could not be read.');
  }
  return record.campaigns;
}
function firstState() {
  try {
    return { campaigns: readStore(), storageOK: true };
  } catch {
    return { campaigns: seedCampaigns(), storageOK: false };
  }
}
function Mark() {
  return (
    <svg className="sy-mark" viewBox="0 0 38 38" fill="none" aria-hidden="true">
      <path
        d="M4 29.5h6l7-7 1.5-7L28 6M12 32h5l7-7 2-8 7-7M23 32h4l7-7"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
function Guide() {
  return (
    <div className="sy-dialog-content">
      <p>
        Follow The Review Desk from an enterprise field request to a decision on its next flight. The US and Germany share a kit and have
        independent release gates.
      </p>
      <ol className="sy-guide">
        <li>
          <strong>Confirm the brief</strong>
          <p>In the control room, review the proposed audience and success metric. Preview the decision and accept it.</p>
        </li>
        <li>
          <strong>Inspect the creative</strong>
          <p>Open Campaign studio. Select the webinar, email, or paid placement to see the copy, owner, source, and regional preview.</p>
        </li>
        <li>
          <strong>Make the regional call</strong>
          <p>
            In Launch review, compare the claim with its source and approve the replacement. Release the US, then route the German landing
            page for signoff.
          </p>
        </li>
        <li>
          <strong>Approve a measured test</strong>
          <p>
            In Performance, compare the pilot’s cost per accepted meeting. Preview the $2,000 transfer and export the leadership readout.
          </p>
        </li>
      </ol>
      <p className="sy-dialog-note">
        Independent portfolio prototype by Sean Gillespie. Campaigns and results are synthetic. Demo dispatches are recorded in this
        browser.
      </p>
    </div>
  );
}

export function CampaignApp({ hash }: { hash: string }) {
  const [, , route, requestedId] = hash.replace(/^#/, '').split('/');
  const view = nav.find((n) => n.view === route)?.view ?? 'control';
  const [store, setStore] = useState(firstState);
  const [lastId, setLastId] = useState(PRIMARY_ID);
  let id = requestedId || lastId;
  try {
    id = decodeURIComponent(id);
  } catch {
    /* retain a malformed hash for fallback */
  }
  const campaign = store.campaigns.find((c) => c.id === id) ?? store.campaigns[0];
  const [dialog, setDialog] = useState<Dialog>(null);
  const [intake, setIntake] = useState<{ c: Campaign; isNew: boolean } | null>(null);
  const [calendarTab, setCalendarTab] = useState<'queue' | 'calendar'>('queue');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [railSmall, setRailSmall] = useState(false);
  const [notice, setNotice] = useState('');
  const main = useRef<HTMLElement>(null);
  const previousHash = useRef(hash);
  const active = nav.find((n) => n.view === view)!;
  const scene = useScene();
  const numDecisions = openDecisionCount(store.campaigns);
  useEffect(() => {
    setLastId(campaign.id);
    setMobileMenu(false);
    setDialog(null);
    document.title = active.label + ' · Switchyard';
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) icon.href = campaignAsset('campaign/mark.svg');
    if (previousHash.current !== hash) {
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
      previousHash.current = hash;
    }
  }, [hash, active.label, campaign.id]);
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === STORAGE_KEY || e.key === null) setStore(firstState());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(t);
  }, [notice]);
  function persist(campaigns: Campaign[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, campaigns }));
      setStore({ campaigns, storageOK: true });
    } catch {
      setStore({ campaigns, storageOK: false });
    }
  }
  function commit(next: Campaign) {
    let all = store.campaigns;
    try {
      if (store.storageOK && localStorage.getItem(STORAGE_KEY)) {
        const latest = readStore();
        const previous = all.find((c) => c.id === next.id);
        const saved = latest.find((c) => c.id === next.id);
        if (JSON.stringify(previous) !== JSON.stringify(saved)) {
          setStore({ campaigns: latest, storageOK: true });
          setNotice('Another tab updated this campaign. Review the latest revision and retry.');
          return;
        }
        all = latest;
      }
    } catch {
      /* continue in memory when local storage cannot be read */
    }
    const exists = all.some((c) => c.id === next.id);
    persist(exists ? all.map((c) => (c.id === next.id ? next : c)) : [...all, next]);
    if (!exists) setLastId(next.id);
    setNotice(exists ? 'Campaign record updated.' : 'Campaign added to the register.');
  }
  function newRequest() {
    const number = Math.max(26, ...store.campaigns.map((c) => Number(c.code.replace('CAM-', '')) || 0)) + 1;
    const uuid = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36);
    setIntake({ c: blankCampaign('request-' + uuid, 'CAM-' + String(number).padStart(3, '0')), isNew: true });
  }
  function openDialog(value: Dialog) {
    setMobileMenu(false);
    setDialog(value);
  }
  function snapshot() {
    downloadText(campaign.id + '-r' + campaign.revision + '.json', JSON.stringify(campaign, null, 2), 'application/json');
    setNotice('Campaign snapshot downloaded.');
  }
  function reset() {
    persist(seedCampaigns());
    setIntake(null);
    setLastId(PRIMARY_ID);
    setCalendarTab('queue');
    setDialog(null);
    window.location.hash = routeHref('control');
    setNotice('Switchyard restored to its starting campaign records.');
  }
  const date = 'Tue, Dec 01, 2026';
  const nextLaunch = displayDate(campaign.brief.requestedLaunch);
  return (
    <div className={'sy-app sy-scope' + (railSmall ? ' sy-collapsed' : '')}>
      <a
        className="sy-skip"
        href="#sy-main"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to workspace
      </a>
      {mobileMenu && <button className="sy-scrim" aria-label="Close navigation" onClick={() => setMobileMenu(false)} />}
      <aside className={'sy-sidebar' + (mobileMenu ? ' open' : '')}>
        <div className="sy-brand">
          <a href={routeHref('control')} aria-label="Switchyard control room">
            <Mark />
            <span>Switchyard</span>
          </a>
          <button className="sy-mobile-close" aria-label="Close workspace menu" onClick={() => setMobileMenu(false)}>
            <X size={19} />
          </button>
        </div>
        <div className="sy-side-body">
          <div className="sy-nav-group">
            <span className="sy-nav-label">Workspace</span>
            <nav aria-label="Campaign workspace">
              {nav.map((n) => (
                <a
                  key={n.view}
                  title={n.label}
                  aria-current={n.view === view ? 'page' : undefined}
                  className={'sy-nav-item' + (n.view === view ? ' active' : '')}
                  href={routeHref(n.view, n.view === 'control' ? undefined : campaign.id)}
                >
                  <n.icon size={18} strokeWidth={1.7} />
                  <span>{n.label}</span>
                  {n.view === 'control' && <b>{numDecisions}</b>}
                </a>
              ))}
            </nav>
          </div>
          <div className="sy-nav-group sy-resources">
            <span className="sy-nav-label">Resources</span>
            <button className="sy-nav-item" title="Workspace guide" onClick={() => openDialog('guide')}>
              <BookOpen size={18} />
              <span>Workspace guide</span>
            </button>
            {showPrivateHandoff && (
              <button className="sy-nav-item" title="Prototype downloads" onClick={() => openDialog('downloads')}>
                <Download size={18} />
                <span>Downloads</span>
              </button>
            )}
          </div>
        </div>
        <div className="sy-side-bottom">
          <div className="sy-demo-indicator">
            <div>
              <span className={'sy-dot' + (store.storageOK ? '' : ' warn')} />
              <b>Local demo</b>
            </div>
            <p>{store.storageOK ? 'Saves in this browser' : 'Temporary session'}</p>
          </div>
          <button className="sy-account" title="Workspace settings" onClick={() => openDialog('settings')}>
            <span className="sy-avatar" aria-hidden="true">
              SG
            </span>
            <span>
              <strong>Sean Gillespie</strong>
              <small>Campaign operations</small>
            </span>
            <Settings2 size={16} aria-hidden="true" />
            <span className="sr-only">Workspace settings</span>
          </button>
        </div>
      </aside>
      <div className="sy-workspace">
        <header className="sy-topbar">
          <div className="sy-crumbs">
            <button
              aria-label="Toggle workspace navigation"
              className="sy-nav-toggle"
              onClick={() => {
                if (window.matchMedia('(max-width: 760px)').matches) setMobileMenu(!mobileMenu);
                else setRailSmall(!railSmall);
              }}
            >
              <PanelLeft size={17} />
            </button>
            <span className="sy-top-rule" />
            <span>Workspace</span>
            <span className="sy-crumb-slash">/</span>
            <strong>{active.label}</strong>
          </div>
          <div className="sy-top-right">
            <button className="sy-clock" onClick={() => openDialog('calendar')} title="View launch calendar at the fixed demo clock">
              <CalendarDays size={15} />
              {date}
            </button>
            <span className="sy-top-rule" />
            <button aria-label="Open workspace guide" className="sy-help" onClick={() => openDialog('guide')}>
              <CircleHelp size={18} />
            </button>
          </div>
        </header>
        <main ref={main} id="sy-main" className="sy-main" tabIndex={-1}>
          {view === 'control' ? (
            <>
              <div className="sy-hero">
                <div className="sy-hero-art">
                  <PlatformPlate hidden={scene.artwork === 'junction'} playing={scene.motionActive} />
                  <img aria-hidden={scene.artwork === 'platform'} src={campaignAsset('campaign/junction.webp')} alt={originalAlt} />
                </div>
                <div className="sy-hero-copy">
                  <div className="sy-eyebrow">
                    <span />
                    Campaign operations
                  </div>
                  <h1>Control room</h1>
                  <p>
                    {numDecisions === 1 ? 'One decision needs' : numDecisions + ' decisions need'} your attention before the next flight.
                  </p>
                  <button className="sy-button primary sy-new-button" onClick={newRequest}>
                    <Plus size={16} />
                    New request
                  </button>
                </div>
                <SceneControls />
              </div>
              <Control
                campaigns={store.campaigns}
                onIntake={(c) => setIntake({ c, isNew: false })}
                tab={calendarTab}
                setTab={setCalendarTab}
              />
            </>
          ) : (
            <>
              <div className="sy-work-header">
                <div>
                  <div className="sy-eyebrow">
                    <span />
                    Campaign operations
                  </div>
                  <h1>{active.label}</h1>
                </div>
                <label className="sy-select-shell">
                  <FolderOpen size={15} />
                  <select
                    aria-label="Select campaign"
                    value={campaign.id}
                    onChange={(e) => (window.location.hash = routeHref(view, e.target.value))}
                  >
                    {store.campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={13} />
                </label>
              </div>
              <div className="sy-context">
                <div className="sy-context-title">
                  <span className="sy-symbol clay">
                    <RadioTower size={20} />
                  </span>
                  <div>
                    <strong>{campaign.name}</strong>
                    <small>
                      {campaign.code} <i>·</i> Revision {campaign.revision} <i>·</i>{' '}
                      {campaign.markets.map((m) => m.region).join(' + ') || 'Markets pending'}
                    </small>
                  </div>
                </div>
                <div className="sy-context-actions">
                  <span>
                    <CalendarDays size={14} /> {nextLaunch}
                  </span>
                  <button className="sy-button" onClick={() => setIntake({ c: campaign, isNew: false })}>
                    <SlidersHorizontal size={14} />
                    Review brief
                  </button>
                </div>
              </div>
              {view === 'studio' && <Studio key={campaign.id} campaign={campaign} commit={commit} />}
              {view === 'launch' && <Launch key={campaign.id} campaign={campaign} commit={commit} />}
              {view === 'performance' && <Performance key={campaign.id} campaign={campaign} commit={commit} />}
            </>
          )}
          <footer className="sy-footer">
            <span>
              Switchyard <i>/</i> Campaign operations
            </span>
            <span>
              Independent prototype <i>·</i> Synthetic data
            </span>
          </footer>
        </main>
      </div>
      <div className="sy-toast" role="status">
        {notice && (
          <span>
            <Check size={15} />
            {notice}
          </span>
        )}
      </div>
      <Modal
        open={!!intake}
        title={intake?.isNew ? 'New campaign request' : 'Review campaign brief'}
        eyebrow={intake?.isNew ? 'Campaign intake' : intake?.c.code + ' · Campaign intake'}
        width="lg"
        onClose={() => setIntake(null)}
      >
        {intake && <Intake key={intake.c.id} campaign={intake.c} commit={commit} onClose={() => setIntake(null)} isNew={intake.isNew} />}
      </Modal>
      <Modal open={dialog === 'guide'} title="Workspace guide" eyebrow="Switchyard" onClose={() => setDialog(null)}>
        <Guide />
      </Modal>
      <Modal open={dialog === 'calendar'} title="Launch calendar" eyebrow="December operations" onClose={() => setDialog(null)} width="lg">
        <CalendarView
          campaigns={store.campaigns}
          onOpen={(c) => {
            setDialog(null);
            window.location.hash = routeHref('studio', c.id);
          }}
        />
      </Modal>
      {showPrivateHandoff && (
        <Modal open={dialog === 'downloads'} title="Prototype downloads" eyebrow="Local handoff" onClose={() => setDialog(null)}>
          <div className="sy-dialog-content">
            <p>Take Switchyard into the interview or open its source in Cursor.</p>
            <a className="sy-download-row" href={campaignAsset('handoff/Switchyard-preview.html')} download="Switchyard-preview.html">
              <PanelsTopLeft />
              <span>
                <strong>Standalone prototype</strong>
                <small>HTML · Runs offline in your browser</small>
              </span>
              <Download size={17} />
            </a>
            <a className="sy-download-row" href={campaignAsset('handoff/Switchyard-source.zip')} download="Switchyard-source.zip">
              <FileArchive />
              <span>
                <strong>Cursor source package</strong>
                <small>ZIP · React source, local connector, tests and demo guide</small>
              </span>
              <Download size={17} />
            </a>
          </div>
        </Modal>
      )}
      <Modal open={dialog === 'settings'} title="Workspace settings" eyebrow="Switchyard" onClose={() => setDialog(null)}>
        <div className="sy-dialog-content">
          <p>
            <strong>Sean Gillespie</strong>
            <br />
            Campaign operations · Independent portfolio prototype
          </p>
          <p className="sy-dialog-note">
            <Clock3 size={15} /> The demo clock is fixed at December 1, 2026, 09:00 Pacific. Intake decisions have a 48-hour SLA.
          </p>
          <div className="sy-settings-list">
            <button onClick={() => setDialog('readiness')}>
              <ListChecks />
              Readiness summary
              <ChevronRight />
            </button>
            <button onClick={snapshot}>
              <Download />
              Export campaign snapshot
              <small>
                {campaign.code} · r{campaign.revision}
              </small>
            </button>
            {showPrivateHandoff && (
              <>
                <button onClick={() => setDialog('downloads')}>
                  <FileArchive />
                  Prototype downloads
                  <ChevronRight />
                </button>
                <a href={campaignAsset('fieldwork-preview.html')} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  Open original seller preview
                </a>
              </>
            )}
            <ArtworkSetting />
            <a href="#/studio">
              <PanelsTopLeft />
              Open seller studio
            </a>
            <button onClick={() => setDialog('reset')}>
              <RefreshCw />
              Reset campaign demo
            </button>
          </div>
        </div>
      </Modal>
      <Modal
        open={dialog === 'readiness'}
        title="Readiness summary"
        eyebrow={campaign.name + ' · Revision ' + campaign.revision}
        onClose={() => setDialog(null)}
      >
        <div className="sy-dialog-content">
          {getReadiness(campaign).markets.map((m) => (
            <p key={m.region}>
              <strong>
                {m.region} · {m.status}
              </strong>
              <br />
              {m.blocker ? m.blocker + '. ' : ''}
              {m.nextAction}
            </p>
          ))}
          <button className="sy-button" onClick={snapshot}>
            <Download size={15} />
            Export campaign snapshot
          </button>
        </div>
      </Modal>
      <Modal open={dialog === 'reset'} variant="dialog" width="sm" title="Reset campaign demo?" onClose={() => setDialog(null)}>
        <div className="sy-dialog-content">
          <p>Restore the three starting campaign records. This clears Switchyard’s local edits, approvals and demo receipts.</p>
          <div className="sy-dialog-buttons">
            <button className="sy-button" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button className="sy-button primary" onClick={reset}>
              Reset Switchyard
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
