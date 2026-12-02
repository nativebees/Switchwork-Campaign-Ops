import { useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  Download,
  FileText,
  Globe,
  Layers,
  Library,
  ListOrdered,
  Mail,
  Megaphone,
  MessageSquare,
  MonitorPlay,
  Plus,
  Radio,
  Rows3,
  Send,
  SlidersHorizontal,
  SquareCheck,
  Target,
  Users,
  Wallet,
} from 'lucide-react';
import { IconButton } from '../components/ui/primitives';
import { downloadText } from '../lib/download';
import { formatDate } from '../lib/format';
import {
  APPROVED_CLAIM,
  APPROVED_SOURCE,
  PRIMARY_ID,
  type Asset,
  type AssetKind,
  type Brief,
  type Campaign,
  type CampaignProps,
  type Region,
} from './types';
import {
  addTemplate,
  agencySow,
  approveAsset,
  buyerChannels,
  buyerChecklist,
  buyerCsv,
  buyerRows,
  canApproveAsset,
  canDispatch,
  dispatchAsset,
  kitMarkdown,
  moveAsset,
  plannedTotal,
  previewArt,
  saveAsset,
  saveKickoff,
  templates,
} from './studioRules';
import { campaignAsset } from './assetUrl';
import './studio.css';

const artUrl = campaignAsset('campaign/review-desk-key-art.jpg');
const assetIcons = {
  paid: Megaphone,
  landing: Globe,
  email: Mail,
  webinar: MonitorPlay,
  sales: Users,
  content: FileText,
  organic: MessageSquare,
};
const studioTabs = [
  { id: 'creative', text: 'Creative kit', icon: Layers },
  { id: 'brief', text: 'Kickoff brief', icon: ClipboardList },
  { id: 'media', text: 'Media plan', icon: Wallet },
] as const;
type StudioTab = (typeof studioTabs)[number]['id'];
type Notify = (message: string) => void;

function Box({
  title,
  icon,
  children,
  end,
  className = '',
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  end?: ReactNode;
  className?: string;
}) {
  return (
    <section className={'st-box ' + className}>
      <div className="st-heading">
        {icon}
        <h3>{title}</h3>
        {end}
      </div>
      {children}
    </section>
  );
}
function AssetIcon({ kind }: { kind: AssetKind }) {
  const Icon = assetIcons[kind];
  return (
    <span className={'st-icon ' + templates[kind].tone}>
      <Icon size={16} aria-hidden="true" />
    </span>
  );
}
function Field({
  label,
  value,
  onChange,
  multi = false,
  type = 'text',
  required = false,
  wide = false,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  multi?: boolean;
  type?: string;
  required?: boolean;
  wide?: boolean;
}) {
  return (
    <label className={wide ? 'st-wide' : ''}>
      <span>{label}</span>
      {multi ? (
        <textarea rows={3} required={required} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type={type} required={required} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

const germanHeadlines: Record<string, string> = {
  'Who reviews the AI draft?': 'Wer prüft den KI-Entwurf?',
  'Bring one workflow to The Review Desk.': 'Bringen Sie einen Workflow zum Review Desk mit.',
  'Your next review conversation': 'Ihr nächstes Review-Gespräch',
};
function Preview({
  campaign,
  asset,
  region,
  setRegion,
}: {
  campaign: Campaign;
  asset: Asset;
  region: Region;
  setRegion: (r: Region) => void;
}) {
  const market = campaign.markets.find((m) => m.region === region);
  const display = previewArt(asset.kind);
  const isGerman = region === 'DE';
  const headline = isGerman ? asset.regionalOverride || germanHeadlines[asset.headline] || asset.headline : asset.headline;
  const action = isGerman && asset.cta === 'Reserve a seat' ? 'Platz reservieren' : asset.cta;
  const hasReviewArt = campaign.id === PRIMARY_ID;
  return (
    <Box
      title="Channel preview"
      icon={<Radio size={16} />}
      end={
        <div className="st-locale" aria-label="Preview market">
          {campaign.markets.map((m) => (
            <button
              key={m.region}
              aria-label={'Preview ' + m.region}
              aria-pressed={region === m.region}
              onClick={() => setRegion(m.region)}
            >
              {m.region}
            </button>
          ))}
        </div>
      }
    >
      <div className="st-preview">
        <figure className={display.className}>
          {hasReviewArt && <img src={artUrl} alt="Cream proof sheets layered on a review board with a metal binder clip." />}
          <div className="st-proof">
            <span>{campaign.name}</span>
            <strong lang={isGerman ? 'de' : 'en'}>{headline}</strong>
            <span className="st-creative-cta">{action}</span>
          </div>
        </figure>
        <p className="st-preview-meta">
          <span className="st-secondary">
            {templates[asset.kind].label} · {display.label} · {market?.language || 'Global'}
          </span>
          <span className="st-mono">
            {asset.status} · r{asset.revision}
            {asset.status !== 'Approved' && asset.approvedRevision && ' · Last approved r' + asset.approvedRevision}
          </span>
        </p>
        {isGerman && market && (
          <p className={market.approved ? 'st-secondary' : 'st-warning'} style={{ marginTop: 10 }}>
            {market.approved ? 'Local CMS approved' : 'Local review pending'} · {market.reviewer}
          </p>
        )}
        <details className="st-copy">
          <summary>
            Preview copy <ChevronDown size={14} />
          </summary>
          <p>{asset.body || 'Copy pending'}</p>
        </details>
      </div>
    </Box>
  );
}
function Inspector({
  campaign,
  asset,
  region,
  commit,
  notify,
}: {
  campaign: Campaign;
  asset: Asset;
  region: Region;
  commit: CampaignProps['commit'];
  notify: Notify;
}) {
  const [draft, setDraft] = useState(asset);
  const [expanded, setExpanded] = useState(false);
  const update = (key: keyof Asset, value: string) => setDraft({ ...draft, [key]: value });
  const dirty = JSON.stringify(draft) !== JSON.stringify(asset);
  const allowApproval = canApproveAsset(campaign, asset);
  const receipt = campaign.receipts.find((r) => r.id === [campaign.id, 'asset', asset.id, region, asset.revision].join('/'));
  const ready = canDispatch(campaign, asset, region);
  const save = (event: FormEvent) => {
    event.preventDefault();
    const next = saveAsset(campaign, draft);
    commit(next);
    notify('Saved ' + asset.name + ' · revision ' + (next.assets.find((a) => a.id === asset.id)?.revision ?? asset.revision) + '.');
  };
  return (
    <Box title="Asset inspector" className="st-inspector" icon={<SlidersHorizontal size={16} />}>
      <form className="st-body st-fields" onSubmit={save}>
        <div className="st-wide">
          <div className="st-meta">
            <span className="st-icon">
              <CircleCheck size={15} />
            </span>
            <strong className="st-subhead">{asset.status}</strong>
          </div>
          <p className="st-secondary" style={{ marginTop: 6 }}>
            {asset.id} · Revision {asset.revision}
          </p>
        </div>
        <Field label="Asset name" value={draft.name} onChange={(v) => update('name', v)} required />
        <Field
          label={asset.kind === 'email' ? 'Email subject' : 'Headline'}
          value={draft.headline}
          onChange={(v) => update('headline', v)}
          multi
          required
        />
        <Field label="Call to action" value={draft.cta} onChange={(v) => update('cta', v)} />
        <Field label="Copy" value={draft.body} onChange={(v) => update('body', v)} multi />
        <button type="button" className="st-details-button st-wide" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <span>Owner, source &amp; local copy</span>
          <ChevronDown size={15} />
        </button>
        {expanded && (
          <>
            <Field label="Delivery owner" value={draft.owner} onChange={(v) => update('owner', v)} required />
            <Field label="Deadline" value={draft.due} type="date" onChange={(v) => update('due', v)} required />
            <Field label="Dependency" value={draft.dependency} onChange={(v) => update('dependency', v)} multi />
            <label>
              Evidence record
              <select value={draft.evidence} onChange={(e) => update('evidence', e.target.value)}>
                <option value="">Pending source</option>
                <option value={APPROVED_SOURCE}>{APPROVED_SOURCE} · Approved message</option>
              </select>
            </label>
            {campaign.markets.some((m) => m.region === 'DE') && (
              <Field
                label="German headline override"
                value={draft.regionalOverride}
                onChange={(v) => update('regionalOverride', v)}
                multi
              />
            )}
          </>
        )}
        <div className="st-actions st-wide">
          <button className="sy-button primary" type="submit" disabled={!dirty}>
            Save asset
          </button>
          {asset.status !== 'Approved' && (
            <button
              type="button"
              className="sy-button"
              disabled={dirty || !allowApproval}
              onClick={() => {
                commit(approveAsset(campaign, asset.id));
                notify('Approved ' + asset.name + '.');
              }}
            >
              Approve asset
            </button>
          )}
        </div>
        {asset.status !== 'Approved' && !allowApproval && (
          <p className="st-warning st-wide">
            Approval needs reviewed copy, a source, an owner and a deadline. Global claim review is in Launch review.
          </p>
        )}
      </form>
      <div className="st-dispatch st-body st-stack">
        <div>
          <h4 className="st-subhead">Demo adapter</h4>
          <p className="st-secondary">
            {templates[asset.kind].adapter} · {region}
          </p>
        </div>
        <button
          type="button"
          className="sy-button"
          disabled={!ready || dirty}
          onClick={() => {
            commit(dispatchAsset(campaign, asset, region));
            notify(receipt ? 'Existing dispatch receipt retrieved.' : 'Simulated dispatch receipt saved.');
          }}
        >
          <Send size={14} />
          {receipt ? 'View dispatch receipt' : 'Deploy to demo'}
        </button>
        {receipt ? (
          <p className="st-secondary" role="status">
            {receipt.channel} · r{receipt.revision} · {receipt.owner} · {receipt.at}
          </p>
        ) : (
          <p className="st-secondary">
            {ready
              ? 'Writes a simulated dispatch receipt to this campaign.'
              : 'Complete source, market and asset approval to simulate dispatch.'}
          </p>
        )}
      </div>
    </Box>
  );
}

function CreativeKit({ campaign, commit, notify }: { notify: Notify } & CampaignProps) {
  const [selected, setSelected] = useState(campaign.assets.find((a) => a.kind === 'webinar')?.id ?? campaign.assets[0]?.id);
  const [localRegion, setLocalRegion] = useState<Region>(campaign.markets[0]?.region ?? 'US');
  const region = campaign.markets.some((m) => m.region === localRegion) ? localRegion : (campaign.markets[0]?.region ?? 'US');
  const asset = campaign.assets.find((a) => a.id === selected) ?? campaign.assets[0];
  const add = (kind: AssetKind) => {
    const result = addTemplate(campaign, kind);
    commit(result.campaign);
    setSelected(result.id);
    notify('Added ' + templates[kind].name + ' to the delivery sequence.');
  };
  return (
    <div className="st-layout">
      <Box className="st-library-box" title="Template library" icon={<Library size={16} />}>
        <ul className="st-library">
          {(Object.entries(templates) as [AssetKind, (typeof templates)[AssetKind]][]).map(([kind, t]) => (
            <li key={kind}>
              <button type="button" aria-label={'Add ' + t.label + ' template'} onClick={() => add(kind)}>
                <AssetIcon kind={kind} />
                <span>{t.label}</span>
                <Plus size={14} className="st-plus" />
              </button>
            </li>
          ))}
        </ul>
      </Box>
      <div className="st-canvas">
        {asset && <Preview campaign={campaign} asset={asset} region={region} setRegion={setLocalRegion} />}
        <Box
          title="Delivery sequence"
          icon={<ListOrdered size={17} />}
          end={<span className="st-mono">{campaign.assets.length} assets</span>}
        >
          {!campaign.assets.length && <p className="st-body st-secondary">Add a channel template to build the first asset.</p>}
          <ol className="st-sequence">
            {campaign.assets.map((a, i) => (
              <li key={a.id} data-current={a.id === asset?.id}>
                <button type="button" onClick={() => setSelected(a.id)} className="st-item" aria-pressed={a.id === asset?.id}>
                  <AssetIcon kind={a.kind} />
                  <span>
                    <strong>{a.name}</strong>
                    <small>
                      {a.status} · r{a.revision}
                    </small>
                  </span>
                </button>
                <div className="st-step">
                  <IconButton
                    label={'Move ' + a.name + ' earlier'}
                    disabled={i === 0}
                    onClick={() => {
                      commit(moveAsset(campaign, a.id, -1));
                      notify(a.name + ' moved earlier.');
                    }}
                  >
                    <ArrowUp size={13} />
                  </IconButton>
                  <IconButton
                    label={'Move ' + a.name + ' later'}
                    disabled={i === campaign.assets.length - 1}
                    onClick={() => {
                      commit(moveAsset(campaign, a.id, 1));
                      notify(a.name + ' moved later.');
                    }}
                  >
                    <ArrowDown size={13} />
                  </IconButton>
                </div>
              </li>
            ))}
          </ol>
        </Box>
      </div>
      {asset && (
        <Inspector
          key={asset.id + '-' + asset.revision + '-' + asset.status}
          campaign={campaign}
          commit={commit}
          asset={asset}
          region={region}
          notify={notify}
        />
      )}
    </div>
  );
}

function Kickoff({ campaign, commit, notify }: CampaignProps & { notify: Notify }) {
  const [brief, setBrief] = useState(campaign.brief);
  const change = (key: keyof Brief, value: string) => setBrief({ ...brief, [key]: value });
  const fields: { label: string; key: Exclude<keyof Brief, 'spendCap'>; multi?: boolean }[] = [
    { label: 'Business problem and objective', key: 'objective', multi: true },
    { label: 'Target account audience', key: 'audience', multi: true },
    { label: 'Audience exclusions', key: 'exclusions', multi: true },
    { label: 'Proposition', key: 'proposition', multi: true },
    { label: 'Call to action', key: 'cta' },
    { label: 'Success metric', key: 'successMetric' },
    { label: 'Channel strategy', key: 'strategy', multi: true },
    { label: 'Channel owners', key: 'channelOwners', multi: true },
    { label: 'Dependencies', key: 'dependencies', multi: true },
    { label: 'Measurement owner', key: 'measurementOwner' },
  ];
  return (
    <div className="st-brief-layout">
      <Box title="Working brief" icon={<BookOpen size={17} />}>
        <form
          className="st-body st-fields"
          onSubmit={(e) => {
            e.preventDefault();
            const next = saveKickoff(campaign, brief);
            commit(next);
            notify('Kickoff brief saved. Affected assets are marked for review.');
          }}
        >
          <div className="st-form-intro">
            <div>
              <h3 className="st-text-title">{campaign.name}</h3>
              <p className="st-secondary">
                {campaign.code} · Revision {campaign.revision}
              </p>
            </div>
          </div>
          <div className="st-fields-pair">
            {fields.map((f) => (
              <Field
                key={f.key}
                label={f.label}
                multi={f.multi}
                value={brief[f.key]}
                onChange={(v) => change(f.key, v)}
                wide={f.key === 'strategy' || f.key === 'objective'}
              />
            ))}
          </div>
          <button className="sy-button primary" type="submit" disabled={JSON.stringify(brief) === JSON.stringify(campaign.brief)}>
            Save kickoff brief
          </button>
        </form>
      </Box>
      <div className="st-stack">
        <Box title="Claim evidence" icon={<SquareCheck size={16} />}>
          <div className="st-body st-stack">
            <div>
              <p className="st-secondary">Current campaign claim</p>
              <p>{campaign.claim || 'Awaiting source review'}</p>
            </div>
            <p className={campaign.claimApproved ? 'st-secondary' : 'st-warning'}>
              {campaign.claimApproved ? 'Approved by Product Marketing' : 'Awaiting Product Marketing review'}
            </p>
            <div>
              <p className="st-secondary">{APPROVED_SOURCE} · Approved message</p>
              <p>{APPROVED_CLAIM}</p>
            </div>
          </div>
        </Box>
        <Box title="Accountability" icon={<Target size={16} />}>
          <dl className="st-body st-data">
            <div>
              <dt>Global campaign owner</dt>
              <dd>{campaign.owner}</dd>
            </div>
            <div>
              <dt>Budget ceiling</dt>
              <dd>{money(campaign.brief.spendCap)} USD</dd>
            </div>
            <div>
              <dt>Requested launch</dt>
              <dd>{campaign.brief.requestedLaunch ? formatDate(campaign.brief.requestedLaunch) : 'Unscheduled'}</dd>
            </div>
          </dl>
        </Box>
      </div>
    </div>
  );
}
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
function MediaPlan({ campaign, notify }: { campaign: Campaign; notify: Notify }) {
  const [channel, setChannel] = useState<string>('Paid social');
  const [region, setRegion] = useState<Region>(campaign.markets[0]?.region ?? 'US');
  const rows = buyerRows(campaign);
  const row = rows.find((r) => r.channel === channel && r.market === region) ?? rows[0];
  const fee = campaign.id === PRIMARY_ID ? agencySow.fee : 0;
  return (
    <div className="st-stack">
      <Box
        title="Next-flight allocations"
        icon={<Wallet size={17} />}
        end={
          <button
            className="sy-button"
            onClick={() => {
              downloadText(campaign.id + '-trafficking-r' + campaign.revision + '.csv', buyerCsv(campaign), 'text/csv');
              notify('Downloaded the trafficking CSV for revision ' + campaign.revision + '.');
            }}
          >
            <Download size={14} />
            Buyer CSV
          </button>
        }
      >
        <dl className="st-body st-stats">
          <div>
            <dt>Total planned</dt>
            <dd>{money(plannedTotal(campaign))}</dd>
          </div>
          <div>
            <dt>Paid media</dt>
            <dd>{money(campaign.budget.social + campaign.budget.search)}</dd>
          </div>
          <div>
            <dt>Agency commitment</dt>
            <dd>{money(fee)}</dd>
          </div>
        </dl>
        <div className="st-table-scroll">
          <table className="st-table">
            <thead>
              <tr>
                <th>Cost line</th>
                <th>Planned USD</th>
                <th>Actual USD</th>
              </tr>
            </thead>
            <tbody>
              {buyerChannels.map((c) => (
                <tr key={c.key}>
                  <td>{c.label}</td>
                  <td>{money(campaign.budget[c.key])}</td>
                  <td aria-label="Unreported">—</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="st-secondary st-body">
          Actuals await next-flight reconciliation. {fee > 0 && 'Production includes the agency commitment.'}
        </p>
      </Box>
      <div className="st-plan-layout">
        <Box title="Buyer instructions" icon={<Rows3 size={16} />}>
          <div className="st-body st-stack">
            <div className="st-fields st-fields-pair">
              <label>
                Cost line
                <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                  {buyerChannels.map((c) => (
                    <option key={c.key}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label>
                Market
                <select value={region} onChange={(e) => setRegion(e.target.value as Region)}>
                  {campaign.markets.map((m) => (
                    <option key={m.region}>{m.region}</option>
                  ))}
                </select>
              </label>
            </div>
            {row ? (
              <dl className="st-data st-fields-pair">
                {[
                  ['Audience', row.audience],
                  ['Suppression', row.suppression],
                  ['Geo / language', row.market + ' · ' + row.language],
                  ['Objective', row.objective],
                  ['Placement', row.placement],
                  [
                    'Creative',
                    row.creative_id ? row.creative_id + ' · r' + row.creative_revision + ' · ' + row.creative_status : 'Unassigned',
                  ],
                  ['Flight (' + row.timezone + ')', row.flight_start_local + ' through ' + row.flight_end_local],
                  ['Shared cap / pacing', money(row.planned_global_channel_usd) + ' · ' + row.pacing],
                  ['Demo landing URL', row.landing_url],
                  ['Tracking', row.utm_query],
                ].map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{value || 'Awaiting input'}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="st-note">Add a market in intake to generate a trafficking handoff.</p>
            )}
          </div>
        </Box>
        <div className="st-stack">
          {fee > 0 && (
            <Box title="Agency statement of work" icon={<CalendarDays size={16} />}>
              <div className="st-body st-stack">
                <div>
                  <h4 className="st-text-title">{agencySow.name}</h4>
                  <p className="st-secondary">
                    {agencySow.status} · Due {formatDate(agencySow.due)}
                  </p>
                </div>
                <dl className="st-data">
                  <div>
                    <dt>Owner</dt>
                    <dd>{agencySow.owner}</dd>
                  </div>
                  <div>
                    <dt>Acceptance criterion</dt>
                    <dd>{agencySow.acceptance}</dd>
                  </div>
                </dl>
              </div>
            </Box>
          )}
          <Box title="Trafficking QA" icon={<SquareCheck size={16} />}>
            <ul className="st-body st-checks">
              {buyerChecklist(campaign).map((line) => (
                <li key={line}>
                  <SquareCheck size={14} />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </Box>
        </div>
      </div>
    </div>
  );
}

export function Studio({ campaign, commit }: CampaignProps) {
  const [tab, setTab] = useState<StudioTab>('creative');
  const [message, setMessage] = useState('');
  return (
    <div className="sy-studio">
      <div className="st-bar">
        <div className="st-tabs" aria-label="Studio sections">
          {studioTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === tab}
              onClick={() => {
                setTab(t.id);
                setMessage('');
              }}
            >
              <t.icon size={15} />
              {t.text}
            </button>
          ))}
        </div>
        <div className="st-tools">
          <button
            className="sy-button"
            onClick={() => {
              downloadText(campaign.id + '-kit-r' + campaign.revision + '.md', kitMarkdown(campaign), 'text/markdown');
              setMessage('Downloaded the campaign kit for revision ' + campaign.revision + '.');
            }}
          >
            <Download size={15} />
            Export kit
          </button>
        </div>
      </div>
      {message && (
        <p className="st-message" role="status">
          <Check size={14} style={{ display: 'inline', marginRight: 6 }} />
          {message}
        </p>
      )}
      {tab === 'creative' && <CreativeKit key={campaign.id} campaign={campaign} commit={commit} notify={setMessage} />}
      {tab === 'brief' && <Kickoff key={campaign.id + '-' + campaign.revision} campaign={campaign} commit={commit} notify={setMessage} />}
      {tab === 'media' && <MediaPlan key={campaign.id} campaign={campaign} notify={setMessage} />}
    </div>
  );
}
