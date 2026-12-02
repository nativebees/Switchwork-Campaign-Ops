import { useState } from 'react';
import {
  Activity,
  CalendarDays,
  CalendarClock,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  FolderKanban,
  GitBranch,
  Inbox,
  List,
  ListFilter,
  MapPin,
  MessageSquareText,
  RadioTower,
  Search,
  SlidersHorizontal,
  TicketCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Calendar } from './Calendar';
import { getReadiness } from './readiness';
import { displayDate, initials, routeHref, slaDate } from './model';
import { DEMO_NOW, PRIMARY_ID, type Campaign } from './types';

export type Destination = 'control' | 'studio' | 'launch' | 'performance';
type Decision = {
  campaign: Campaign;
  title: string;
  detail: string;
  area: string;
  owner: string;
  due: string;
  tone: string;
  icon: LucideIcon;
  view: 'intake' | 'launch' | 'performance';
};
function decisionsFor(campaigns: Campaign[]) {
  const rows: Decision[] = [];
  for (const c of campaigns) {
    if (c.stage === 'Intake' || c.stage === 'Needs information')
      rows.push({
        campaign: c,
        title: c.id === PRIMARY_ID ? 'Confirm the campaign brief' : 'Review the intake request',
        detail:
          c.id === PRIMARY_ID ? 'Confirm the account segment and success metric.' : 'Resolve open inputs and record an intake decision.',
        area: 'Intake',
        owner: c.owner,
        due: slaDate(c),
        tone: 'clay',
        icon: Inbox,
        view: 'intake',
      });
    if (c.id !== PRIMARY_ID || c.stage === 'Deferred') continue;
    const local = c.markets.find((m) => !m.approved);
    const market = c.markets.find((m) => m.held);
    if (
      !c.claimApproved ||
      local ||
      market ||
      c.assets.some((a) => a.status !== 'Approved') ||
      getReadiness(c).markets.some((m) => m.status !== 'Released')
    ) {
      rows.push({
        campaign: c,
        title: !c.claimApproved
          ? 'Review the global campaign claim'
          : local
            ? 'Approve the German landing page'
            : 'Review regional release',
        detail: !c.claimApproved
          ? 'An unsourced claim holds both market launches.'
          : local
            ? 'German Field Marketing needs to sign off on local copy.'
            : 'Check each market’s readiness and record the handoff.',
        area: 'Launch review',
        owner: !c.claimApproved ? 'Maya Chen' : local?.reviewer || market?.reviewer || c.owner,
        due: '2026-12-03T18:00:00Z',
        tone: 'gold',
        icon: GitBranch,
        view: 'launch',
      });
    }
    if (!['approved', 'rejected'].includes(c.optimization?.status || ''))
      rows.push({
        campaign: c,
        title: 'Review the next-flight budget test',
        detail: 'Pilot data supports testing a shift from paid social to search.',
        area: 'Optimization',
        owner: c.owner,
        due: '2026-12-04T18:00:00Z',
        tone: 'moss',
        icon: Activity,
        view: 'performance',
      });
  }
  return rows;
}
export function openDecisionCount(all: Campaign[]) {
  return decisionsFor(all).length;
}
const pad = (n: number) => String(n).padStart(2, '0');

export function Metrics({ campaigns }: { campaigns: Campaign[] }) {
  const primary = campaigns.find((c) => c.id === PRIMARY_ID);
  const summary = [
    {
      label: 'Open decisions',
      value: pad(openDecisionCount(campaigns)),
      icon: TicketCheck,
      tip: 'Intake, release and budget decisions awaiting action',
      tone: 'clay',
    },
    {
      label: 'Active campaigns',
      value: pad(campaigns.filter((c) => !['Deferred', 'Released'].includes(c.stage)).length),
      icon: FolderKanban,
      tip: 'Campaigns in intake, production or scheduling',
      tone: 'ink',
    },
    {
      label: 'Local approvals due',
      value: pad(campaigns.flatMap((c) => c.markets).filter((m) => !m.approved).length),
      icon: MapPin,
      tip: 'Market landing pages waiting for regional signoff',
      tone: 'gold',
    },
    {
      label: 'Next-flight budget',
      value: primary ? '$' + Number((Object.values(primary.budget).reduce((a, b) => a + b, 0) / 1000).toFixed(1)) + 'k' : '$0',
      icon: CircleDollarSign,
      tip: 'The Review Desk · planned budget in USD',
      tone: 'moss',
    },
  ];
  return (
    <div className="sy-metrics">
      {summary.map(({ label, value, icon: Icon, tip, tone }) => (
        <div className={'sy-metric ' + tone} key={label} title={tip}>
          <div>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
          <Icon size={19} strokeWidth={1.6} />
        </div>
      ))}
    </div>
  );
}

export function Control({
  campaigns,
  onIntake,
  tab,
  setTab,
}: {
  campaigns: Campaign[];
  onIntake: (c: Campaign) => void;
  tab: 'queue' | 'calendar';
  setTab: (v: 'queue' | 'calendar') => void;
}) {
  const [stage, setStage] = useState('All stages');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('All decisions');
  const rows = decisionsFor(campaigns);
  const visible = rows.filter((r) => scope === 'All decisions' || r.area === scope);
  const matches = campaigns.filter(
    (c) =>
      (stage === 'All stages' || c.stage === stage) && (c.name + ' ' + c.code + ' ' + c.owner).toLowerCase().includes(query.toLowerCase()),
  );
  function open(c: Campaign) {
    window.location.hash = routeHref('studio', c.id);
  }
  return (
    <>
      <Metrics campaigns={campaigns} />
      <section className="sy-queue-section" aria-label="Decision queue and calendar">
        <div className="sy-section-head">
          <div className="sy-heading-pair">
            <h2>{tab === 'queue' ? 'Decision queue' : 'Launch calendar'}</h2>
            {tab === 'queue' && <span className="sy-count">{rows.length}</span>}
          </div>
          <div className="sy-tabs" aria-label="Control room view">
            <button aria-pressed={tab === 'queue'} onClick={() => setTab('queue')}>
              <List size={15} />
              Queue
            </button>
            <button aria-pressed={tab === 'calendar'} onClick={() => setTab('calendar')}>
              <CalendarDays size={15} />
              Calendar
            </button>
          </div>
        </div>
        {tab === 'queue' ? (
          <div className="sy-queue sy-card">
            <div className="sy-table-rail">
              <span>
                <span className="sy-live-line" />
                Awaiting your decision
              </span>
              <label className="sy-rail-filter">
                <ListFilter size={15} />
                <select aria-label="Filter decisions" value={scope} onChange={(e) => setScope(e.target.value)}>
                  {['All decisions', 'Intake', 'Launch review', 'Optimization'].map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
                <ChevronDown size={12} />
              </label>
            </div>
            <div className="sy-decisions">
              {visible.map((row) => {
                const Icon = row.icon;
                const due = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' }).format(
                  new Date(row.due),
                );
                return (
                  <button
                    className="sy-decision-row"
                    title={
                      row.owner +
                      ' · Due ' +
                      new Intl.DateTimeFormat('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                        timeZone: 'America/Los_Angeles',
                        timeZoneName: 'short',
                      }).format(new Date(row.due))
                    }
                    key={row.campaign.id + row.view}
                    onClick={() =>
                      row.view === 'intake' ? onIntake(row.campaign) : (window.location.hash = routeHref(row.view, row.campaign.id))
                    }
                  >
                    <span className={'sy-symbol ' + row.tone}>
                      <Icon size={20} strokeWidth={1.65} />
                    </span>
                    <span className="sy-decision-copy">
                      <strong>{row.title}</strong>
                      <small>
                        {row.campaign.name}
                        <span aria-hidden="true"> · </span>
                        {row.detail}
                      </small>
                    </span>
                    <span className={'sy-tag ' + row.tone}>{row.area}</span>
                    <span className="sy-decision-due">
                      <CalendarClock size={13} />
                      <span>
                        {due}
                        <small>
                          {new Intl.DateTimeFormat('en-US', {
                            hour: 'numeric',
                            timeZone: 'America/Los_Angeles',
                            timeZoneName: 'short',
                          }).format(new Date(row.due))}
                        </small>
                      </span>
                    </span>
                    <ChevronRight size={15} className="sy-row-link" />
                  </button>
                );
              })}
              {!visible.length && (
                <p className="sy-empty">
                  <CheckCheck size={18} /> No open decisions in this view.
                </p>
              )}
            </div>
          </div>
        ) : (
          <Calendar campaigns={campaigns} onOpen={open} />
        )}
      </section>
      <section className="sy-register" aria-label="Campaign register">
        <div className="sy-section-head">
          <div className="sy-heading-pair">
            <h2>Campaign register</h2>
            <span className="sy-count quiet">{campaigns.length}</span>
          </div>
          <div className="sy-register-actions">
            <button
              className="sy-icon-btn"
              aria-label={searchOpen ? 'Close campaign search' : 'Search campaigns'}
              onClick={() => {
                setSearchOpen(!searchOpen);
                setQuery('');
              }}
            >
              {searchOpen ? <X size={16} /> : <Search size={16} />}
            </button>
            <label className="sy-select-shell">
              <SlidersHorizontal size={14} />
              <select aria-label="Filter campaigns by stage" value={stage} onChange={(e) => setStage(e.target.value)}>
                <option>All stages</option>
                {[...new Set(campaigns.map((c) => c.stage))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <ChevronDown size={12} />
            </label>
          </div>
        </div>
        {searchOpen && (
          <input
            className="sy-search-input"
            autoFocus
            aria-label="Search by campaign, code or owner"
            placeholder="Search by campaign, code or owner"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        <div className="sy-register-table sy-card">
          <table>
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Stage</th>
                <th>Markets</th>
                <th>Owner</th>
                <th>Launch</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {matches.map((c) => (
                <tr key={c.id}>
                  <td>
                    <a className="sy-campaign-name" href={routeHref('studio', c.id)}>
                      <span
                        className={'sy-register-glyph ' + (c.id === PRIMARY_ID ? 'clay' : c.markets[0]?.region === 'DE' ? 'moss' : 'slate')}
                      >
                        {c.id === PRIMARY_ID ? (
                          <RadioTower size={18} />
                        ) : c.type === 'Field roundtable' ? (
                          <MessageSquareText size={18} />
                        ) : (
                          <ClipboardList size={18} />
                        )}
                      </span>
                      <span>
                        <strong>{c.name}</strong>
                        <small>
                          {c.code} <i>·</i> {c.type}
                        </small>
                      </span>
                    </a>
                  </td>
                  <td>
                    <span
                      className={
                        'sy-stage ' + (c.stage === 'Intake' ? 'clay' : c.stage === 'Scheduled' || c.stage === 'Released' ? 'moss' : 'slate')
                      }
                    >
                      <i />
                      {c.stage}
                    </span>
                  </td>
                  <td>
                    <span className="sy-locales">
                      {c.markets.length ? c.markets.map((m) => <span key={m.region}>{m.region}</span>) : 'Pending'}
                    </span>
                  </td>
                  <td>
                    <span className="sy-owner" title={c.owner}>
                      <span className="sy-avatar-mini">{initials(c.owner)}</span>
                      {c.owner.split(' ')[0]} {c.owner.split(' ')[1]?.slice(0, 1)}.
                    </span>
                  </td>
                  <td className="sy-date">{displayDate(c.brief.requestedLaunch)}</td>
                  <td>
                    <button className="sy-text-action" aria-label={'Brief · Review intake for ' + c.name} onClick={() => onIntake(c)}>
                      Brief
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!matches.length && <p className="sy-empty">No campaigns match these filters.</p>}
        </div>
        <p className="sy-register-note">
          <CalendarClock size={13} />
          48-hour intake SLA <span>·</span> Fixed demo clock <span>·</span> {displayDate(DEMO_NOW)}, 09:00 PT
        </p>
      </section>
    </>
  );
}
