import { useState } from 'react';
import {
  BookOpenCheck,
  CalendarClock,
  Check,
  CircleCheck,
  ClipboardCheck,
  Clock3,
  ListChecks,
  MapPin,
  Pause,
  Route,
  SlidersHorizontal,
} from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { APPROVED_CLAIM, APPROVED_SOURCE, DEMO_NOW } from './types';
import type { Campaign, CampaignProps, Market, Region } from './types';
import {
  approveClaim,
  approveLocal,
  flightLabels,
  getReadiness,
  hasCollision,
  REGION_LABEL,
  REGIONAL_EVENT,
  releaseMarket,
  routeReview,
  saveLocalSettings,
  setHold,
  suggestedFlight,
} from './readiness';
import './launch.css';

type Dialog = { kind: 'claim' | 'note' } | { kind: 'local' | 'settings' | 'hold' | 'receipt'; region: Region };
type Status = ReturnType<typeof getReadiness>['markets'][number]['status'];
const STATUS_ICON = { Blocked: Clock3, Ready: CircleCheck, Released: Check, Held: Pause };

function StatusLabel({ status }: { status: Status }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className={'sl-state ' + status.toLowerCase()}>
      <Icon size={14} aria-hidden="true" />
      {status}
    </span>
  );
}

function LocalSettingsForm({ market, campaign, save }: { market: Market; campaign: Campaign; save: (next: Campaign) => void }) {
  const [language, setLanguage] = useState(market.language);
  const [reviewer, setReviewer] = useState(market.reviewer);
  const [cmsAsset, setCmsAsset] = useState(market.cmsAsset);
  const [flight, setFlight] = useState(market.flightUTC.slice(0, 16));
  const validTime = flight && Number.isFinite(Date.parse(flight + 'Z'));
  const proposed = { ...market, flightUTC: validTime ? new Date(flight + 'Z').toISOString() : '' };
  const conflict = hasCollision(proposed);
  return (
    <form
      className="sl-dialog"
      onSubmit={(event) => {
        event.preventDefault();
        if (!language.trim() || !reviewer.trim() || !cmsAsset.trim() || !validTime) return;
        save(saveLocalSettings(campaign, market.region, { language, reviewer, cmsAsset, flightUTC: proposed.flightUTC }));
      }}
    >
      <div className="sl-fields">
        <label>
          Local language
          <input value={language} onChange={(e) => setLanguage(e.target.value)} required />
        </label>
        <label>
          Regional reviewer
          <input value={reviewer} onChange={(e) => setReviewer(e.target.value)} required />
        </label>
      </div>
      <label>
        CMS asset
        <input value={cmsAsset} onChange={(e) => setCmsAsset(e.target.value)} required />
      </label>
      <label>
        Flight time in UTC
        <input type="datetime-local" value={flight} onChange={(e) => setFlight(e.target.value)} required />
      </label>
      <p className="sl-minor">
        {market.timezone} · {flightLabels(proposed).local}
      </p>
      {conflict && (
        <div className="sl-proof" role="status">
          <strong>Regional calendar overlap</strong>
          <p>
            {REGIONAL_EVENT.name} reserves December 10 in {REGION_LABEL[market.region]}.
          </p>
          <button type="button" className="sl-quiet" onClick={() => setFlight(suggestedFlight(proposed).slice(0, 16))}>
            Use next available day
          </button>
        </div>
      )}
      <div className="sl-footer">
        <button className="sy-button primary" type="submit">
          Save regional settings
        </button>
      </div>
    </form>
  );
}

function ReviewLocal({ campaign, market, complete }: { campaign: Campaign; market: Market; complete: () => void }) {
  const landing = campaign.assets.find((asset) => asset.kind === 'landing');
  const local = market.region === 'DE';
  const headline = local
    ? landing?.regionalOverride || (landing?.headline === 'Who reviews the AI draft?' ? 'Wer prüft den KI-Entwurf?' : landing?.headline)
    : landing?.headline;
  const cta = landing?.cta || campaign.brief.cta;
  return (
    <div className="sl-dialog">
      <p>
        {market.reviewer} owns the {REGION_LABEL[market.region]} signoff for the landing page below.
      </p>
      <div className="sl-proof">
        <span className="sl-minor">
          {market.language} · {market.cmsAsset}
          {landing && ` · Asset v${landing.revision}`}
        </span>
        <strong>{headline || campaign.name}</strong>
        <span>{local && cta === 'Reserve a seat' ? 'Platz reservieren' : cta}</span>
      </div>
      <p>Confirm that the local headline, call to action and destination have been reviewed.</p>
      <div className="sl-footer">
        <button className="sy-button primary" onClick={complete}>
          <ClipboardCheck size={16} aria-hidden="true" />
          Approve local landing page
        </button>
      </div>
    </div>
  );
}

function NoteForm({ hold, onSave }: { hold?: boolean; onSave: (text: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <form
      className="sl-dialog"
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) onSave(value.trim());
      }}
    >
      <label>
        {hold ? 'Reason for hold' : 'Kickoff note'}
        <textarea value={value} onChange={(event) => setValue(event.target.value)} required />
      </label>
      <div className="sl-footer">
        <button className="sy-button primary" disabled={!value.trim()}>
          {hold ? 'Confirm hold' : 'Save kickoff note'}
        </button>
      </div>
    </form>
  );
}

export function Launch({ campaign, commit }: CampaignProps) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [message, setMessage] = useState('');
  const summary = getReadiness(campaign);
  const target = dialog && 'region' in dialog ? campaign.markets.find((m) => m.region === dialog.region) : undefined;
  const approved = campaign.claimApproved && campaign.claim === APPROVED_CLAIM;
  const title =
    dialog?.kind === 'claim'
      ? 'Shared claim review'
      : dialog?.kind === 'local'
        ? 'Review local landing page'
        : dialog?.kind === 'settings'
          ? 'Regional settings & schedule'
          : dialog?.kind === 'hold'
            ? 'Hold regional flight'
            : dialog?.kind === 'receipt'
              ? 'Demo release receipt'
              : 'Add kickoff note';

  const apply = (next: Campaign, feedback: string) => {
    if (next !== campaign) commit(next);
    setMessage(feedback);
    setDialog(null);
  };
  const release = (region: Region) => {
    const result = releaseMarket(campaign, region);
    if (result.receipt) {
      if (result.campaign !== campaign) commit(result.campaign);
      setMessage(`${region} demo release recorded.`);
      setDialog({ kind: 'receipt', region });
    }
  };
  const receipt = target && campaign.receipts.find((item) => item.id === `${campaign.id}-${target.region}-r${target.releasedRevision}`);
  const count = summary.markets.filter((m) => m.status === 'Ready' || m.status === 'Released').length;
  return (
    <div className="sy-launch">
      {message && (
        <p className="sl-message" role="status">
          {message}
        </p>
      )}
      <section className="sl-shared" aria-label="Global release gates">
        <div>
          <span className="sl-kicker">Global release gate</span>
          <h2>{approved ? 'Shared claim approved' : 'Clear the shared campaign claim'}</h2>
          <p className="sl-detail">
            {approved
              ? `Product Marketing approved the kit against ${APPROVED_SOURCE}.`
              : 'Product Marketing must verify one claim before either market can release.'}
          </p>
        </div>
        <button className={'sy-button' + (approved ? '' : ' primary')} onClick={() => setDialog({ kind: 'claim' })}>
          <BookOpenCheck size={16} aria-hidden="true" />
          {approved ? 'View source' : 'Review claim'}
        </button>
      </section>

      <section aria-labelledby="sl-market-title">
        <div className="sl-market-heading">
          <h2 id="sl-market-title">Regional departures</h2>
          <span>
            {count} of {summary.markets.length} markets cleared
          </span>
        </div>
        <div className="sl-market-grid">
          {summary.markets.map((row) => {
            const market = campaign.markets.find((item) => item.region === row.region)!;
            const labels = flightLabels(market);
            return (
              <article key={market.region} className="sl-market" aria-label={REGION_LABEL[market.region] + ' launch review'}>
                <div className="sl-card-top">
                  <div>
                    <span className="sl-kicker">
                      {market.region} / {market.language}
                    </span>
                    <h3>{REGION_LABEL[market.region]}</h3>
                  </div>
                  <StatusLabel status={row.status} />
                </div>
                <div className="sl-card-body">
                  <dl className="sl-meta">
                    <div>
                      <dt>Regional owner</dt>
                      <dd>{row.owner}</dd>
                    </div>
                    <div>
                      <dt>Local flight</dt>
                      <dd>
                        {labels.local}
                        <br />
                        <span className="sl-muted">{labels.utc}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>Landing page</dt>
                      <dd>
                        {market.cmsAsset || 'Awaiting CMS asset'}
                        <br />
                        <span className="sl-muted">
                          {market.approved ? 'Locally approved' : market.routed ? 'Assigned for review' : 'Approval pending'}
                        </span>
                      </dd>
                    </div>
                  </dl>
                  <div className={'sl-next ' + row.status.toLowerCase()}>
                    <strong>{row.blocker || (row.status === 'Released' ? 'Release recorded' : 'All gates cleared')}</strong>
                    {row.nextAction}
                  </div>
                  {!market.approved && (
                    <div className="sl-ops">
                      {market.routed ? (
                        <button className="sy-button" onClick={() => setDialog({ kind: 'local', region: market.region })}>
                          <ClipboardCheck size={15} aria-hidden="true" />
                          Complete local review
                        </button>
                      ) : (
                        <button
                          className="sy-button"
                          onClick={() => apply(routeReview(campaign, market.region), `Review routed to ${row.owner}.`)}
                        >
                          <Route size={15} aria-hidden="true" />
                          Route to reviewer
                        </button>
                      )}
                    </div>
                  )}
                  {approved && campaign.assets.some((asset) => asset.status !== 'Approved') && (
                    <a href={'#/campaign/studio/' + encodeURIComponent(campaign.id)} className="sl-quiet">
                      Review kit assets
                    </a>
                  )}
                  {hasCollision(market) && (
                    <button className="sl-quiet" onClick={() => setDialog({ kind: 'settings', region: market.region })}>
                      Find another flight time
                    </button>
                  )}
                </div>
                <div className="sl-card-actions">
                  {row.status === 'Released' ? (
                    <button className="sy-button" onClick={() => setDialog({ kind: 'receipt', region: market.region })}>
                      <Check size={15} aria-hidden="true" />
                      View receipt
                    </button>
                  ) : (
                    <button
                      className={'sy-button' + (row.status === 'Ready' ? ' primary' : '')}
                      disabled={row.status !== 'Ready'}
                      onClick={() => release(market.region)}
                    >
                      Release {market.region} to demo
                    </button>
                  )}
                  <div className="sl-ops">
                    {row.status !== 'Released' && (
                      <button
                        className="sl-quiet"
                        onClick={() =>
                          market.held
                            ? apply(setHold(campaign, market.region, false, ''), 'Regional hold lifted.')
                            : setDialog({ kind: 'hold', region: market.region })
                        }
                      >
                        {market.held ? 'Lift hold' : 'Hold'}
                      </button>
                    )}
                    <button
                      className="sl-quiet"
                      aria-label={`Edit ${market.region} settings and reschedule`}
                      onClick={() => setDialog({ kind: 'settings', region: market.region })}
                    >
                      <SlidersHorizontal size={14} aria-hidden="true" />
                      Settings
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {!summary.markets.length && <p>Confirm the target markets in intake to schedule a release.</p>}
      </section>

      <section className="sl-log" aria-labelledby="sl-record-title">
        <div className="sl-log-head">
          <h2 id="sl-record-title">Campaign record</h2>
          <button className="sl-quiet" onClick={() => setDialog({ kind: 'note' })}>
            Add kickoff note
          </button>
        </div>
        {campaign.audit.length > 0 ? (
          <ol className="sl-log-list">
            {[...campaign.audit].reverse().map((entry, index) => (
              <li key={index}>
                <time dateTime={entry.at}>
                  {new Intl.DateTimeFormat('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hourCycle: 'h23',
                    timeZone: 'UTC',
                  }).format(new Date(entry.at))}{' '}
                  UTC
                </time>
                <span>
                  {entry.text}
                  <br />
                  <span className="sl-muted">{entry.owner}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="sl-muted">The first kickoff note or review will appear here.</p>
        )}
      </section>
      <Modal
        open={!!dialog}
        title={title}
        eyebrow={target ? `${campaign.name} / ${REGION_LABEL[target.region]}` : campaign.name}
        variant="dialog"
        onClose={() => setDialog(null)}
      >
        {dialog?.kind === 'claim' && (
          <div className="sl-dialog">
            <p>
              {approved
                ? 'Approved message used across both markets.'
                : 'Review the replacement before applying it to the shared kit and matching channel copy.'}
            </p>
            {!approved && (
              <div className="sl-diff">
                <div>
                  <span>Current · Unsourced</span>
                  <p>{campaign.claim || 'No approved claim'}</p>
                </div>
                <div>
                  <span>Proposed · Approved message</span>
                  <p>{APPROVED_CLAIM}</p>
                </div>
              </div>
            )}
            <div className="sl-proof">
              <strong>{APPROVED_SOURCE} · Approved message library</strong>
              <span>Synthetic source owned by Product Marketing.</span>
              {approved && <p>{APPROVED_CLAIM}</p>}
            </div>
            <p className="sl-minor">
              Global tagging defaults use utm_campaign={campaign.id} plus the source, medium and versioned creative ID from the trafficking
              sheet.
            </p>
            {!approved && (
              <div className="sl-footer">
                <button
                  className="sy-button primary"
                  onClick={() => apply(approveClaim(campaign), 'Shared claim approved. Regional readiness updated.')}
                >
                  <ListChecks size={15} aria-hidden="true" />
                  Apply approved claim
                </button>
              </div>
            )}
          </div>
        )}
        {dialog?.kind === 'settings' && target && (
          <LocalSettingsForm
            market={target}
            campaign={campaign}
            save={(next) => apply(next, 'Regional settings saved to the campaign calendar.')}
          />
        )}
        {dialog?.kind === 'local' && target && (
          <ReviewLocal
            campaign={campaign}
            market={target}
            complete={() => apply(approveLocal(campaign, target.region), `${target.region} local review complete.`)}
          />
        )}
        {dialog?.kind === 'hold' && target && (
          <NoteForm
            hold
            onSave={(reason) => apply(setHold(campaign, target.region, true, reason), `${target.region} flight placed on hold.`)}
          />
        )}
        {dialog?.kind === 'note' && (
          <NoteForm
            onSave={(note) =>
              apply(
                { ...campaign, audit: [...campaign.audit, { at: DEMO_NOW, owner: campaign.owner, text: 'Kickoff note · ' + note }] },
                'Kickoff note saved.',
              )
            }
          />
        )}
        {dialog?.kind === 'receipt' && receipt && target && (
          <div className="sl-dialog">
            <p>Simulated dispatch recorded for {REGION_LABEL[target.region]}.</p>
            <div className="sl-proof">
              <strong>
                {receipt.channel} · Revision {receipt.revision}
              </strong>
              <span>{receipt.id}</span>
            </div>
            <p>
              <MapPin size={16} aria-hidden="true" style={{ display: 'inline' }} /> {receipt.owner} · {target.cmsAsset}
            </p>
            <p>
              <CalendarClock size={16} aria-hidden="true" style={{ display: 'inline' }} /> {flightLabels(target).local} /{' '}
              {flightLabels(target).utc}
            </p>
            <p className="sl-minor">Recorded at {receipt.at}. Demo receipts are saved in this browser.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
