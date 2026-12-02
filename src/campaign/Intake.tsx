import { useId, useRef, useState } from 'react';
import { Check, ClipboardCopy, FileInput, ListChecks, ScanText, SlidersHorizontal } from 'lucide-react';
import { ChangeList } from '../components/ChangeList';
import { copyText } from '../lib/download';
import type { ProgramChange } from '../types';
import { APPROVED_SOURCE, DEMO_NOW, type CampaignProps } from './types';
import {
  briefKeys,
  canonicalValues,
  claudePrompt,
  draftProposal,
  emptyBrief,
  fieldEvidence,
  fieldLabels,
  intakeContext,
  invalidFields,
  marketText,
  parseProposal,
  priorityScore,
  proposalValues,
  recordDecision,
  regionsFor,
  type BriefKey,
  type BriefValues,
  type IntakeDecision,
  type IntakeRevision,
  type Priority,
  type Proposal,
} from './intakeRules';
import './intake.css';

const decisionNames = { accepted: 'Accept brief', 'more-info': 'Request information', deferred: 'Defer brief' } as const;
const dateLabel = (value: string) =>
  new Date(value).toLocaleString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  });
const differences = (before: BriefValues, after: BriefValues): ProgramChange[] =>
  briefKeys
    .filter((key) => before[key] !== after[key])
    .map((key) => ({ type: 'meta', field: fieldLabels[key], before: before[key], after: after[key] }));

export function Intake({ campaign, commit, onClose, isNew }: CampaignProps & { onClose: () => void; isNew: boolean }) {
  const uid = useId();
  const feedbackRef = useRef<HTMLDivElement>(null);
  const last = campaign.intake?.history.at(-1);
  const initialContext = intakeContext(campaign, last?.request ?? campaign.rawRequest, isNew);
  // A paused intake keeps the operator's edits. A new review begins with the current canonical brief from the studio.
  const resume = last && last.decision !== 'accepted' ? last : undefined;
  const initialProposal = resume?.proposed ?? draftProposal(initialContext);
  const [request, setRequest] = useState(initialContext.request);
  const [proposal, setProposal] = useState(initialProposal);
  const [values, setValues] = useState(resume?.reviewed ?? proposalValues(initialProposal));
  const [provider, setProvider] = useState<IntakeRevision['provider']>(resume?.provider ?? 'Demo draft');
  const [step, setStep] = useState<'request' | 'review' | 'preview'>(isNew ? 'request' : 'review');
  const [confirmed, setConfirmed] = useState<BriefKey[]>(resume?.confirmed ?? []);
  const [showAll, setShowAll] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [pendingImport, setPendingImport] = useState<Proposal | null>(null);
  const [manualPrompt, setManualPrompt] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [decision, setDecision] = useState<IntakeDecision>('accepted');
  const [reason, setReason] = useState(resume?.reason ?? '');
  const [override, setOverride] = useState<Priority | ''>(last?.overrideReason ? last.priority : '');
  const [overrideReason, setOverrideReason] = useState(last?.overrideReason ?? '');
  const context = intakeContext(campaign, request, isNew);
  const assumptions = briefKeys.filter((key) => fieldEvidence(context, proposal, key).requiresConfirmation);
  const missing = invalidFields(values, assumptions, confirmed);
  const calculated = priorityScore(values, DEMO_NOW);
  const priority = override || calculated.priority;
  const before = isNew ? emptyBrief() : canonicalValues(campaign);
  const reviewKeys = briefKeys.filter((key) => assumptions.includes(key) || !proposal.fields[key]?.value || missing.includes(key));
  const rest = briefKeys.filter((key) => !reviewKeys.includes(key));
  const deadline = new Date(Date.parse(campaign.receivedAt) + 48 * 3600000).toISOString();
  function notifyError(text: string) {
    setError(text);
    setMessage('');
    requestAnimationFrame(() => feedbackRef.current?.focus());
  }
  function resetFeedback() {
    setError('');
    setMessage('');
  }
  function generateDraft() {
    if (!request.trim()) {
      notifyError('Enter a campaign request to create a draft.');
      return;
    }
    const next = draftProposal(context);
    setProposal(next);
    setValues(proposalValues(next));
    setProvider('Demo draft');
    setConfirmed([]);
    setStep('review');
    setPendingImport(null);
    setShowImport(false);
    resetFeedback();
  }
  function edit(key: BriefKey, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setPendingImport(null);
    resetFeedback();
    if (assumptions.includes(key)) setConfirmed((items) => items.filter((item) => item !== key));
  }
  async function copyPrompt() {
    if (!request.trim()) return notifyError('Enter the request before copying a prompt.');
    const prompt = claudePrompt(context);
    resetFeedback();
    if (await copyText(prompt)) setMessage('Prompt copied. Use it in your own Claude conversation, then import the JSON response.');
    else setManualPrompt(prompt);
  }
  function validateImport() {
    resetFeedback();
    setPendingImport(null);
    try {
      setPendingImport(parseProposal(importText, context));
    } catch (e) {
      notifyError((e as Error).message);
    }
  }
  function reviewImport() {
    if (!pendingImport) return;
    const base = step === 'request' ? draftProposal(context) : proposal;
    const next = { ...base, fields: { ...base.fields, ...pendingImport.fields }, assetIds: pendingImport.assetIds };
    const entries = Object.entries(pendingImport.fields).map(([key, field]) => [key, field.value]);
    setValues((current) => ({ ...(step === 'request' ? proposalValues(base) : current), ...Object.fromEntries(entries) }));
    setConfirmed((items) => items.filter((key) => !pendingImport.fields[key]));
    setProposal(next);
    setProvider('Claude import');
    setStep('review');
    setShowImport(false);
    setPendingImport(null);
    setMessage('Imported into the working draft. Review changes before accepting.');
  }
  function submit(previewOnly: boolean) {
    resetFeedback();
    try {
      const next = recordDecision(campaign, {
        request,
        reviewed: values,
        proposed: proposal,
        provider,
        confirmed,
        decision,
        reason: decision === 'accepted' ? '' : reason.trim(),
        priority,
        overrideReason: override && override !== calculated.priority ? overrideReason.trim() : '',
      });
      if (previewOnly) {
        setStep('preview');
        return;
      }
      commit(next);
      onClose();
    } catch (e) {
      notifyError((e as Error).message);
    }
  }
  function renderField(key: BriefKey) {
    const evidence = fieldEvidence(context, proposal, key);
    const changed = values[key] !== (proposal.fields[key]?.value ?? '');
    const label = fieldLabels[key];
    const control = `${uid}-${key}`;
    return (
      <div className="si-field" key={key}>
        <label id={`${control}-label`} htmlFor={control}>
          {label}
        </label>
        {key === 'regions' ? (
          <div className="si-markets" role="group" aria-labelledby={`${control}-label`}>
            {(['US', 'DE'] as const).map((region) => (
              <label key={region}>
                <input
                  type="checkbox"
                  checked={regionsFor(values.regions).includes(region)}
                  onChange={(e) => {
                    const selected = new Set(regionsFor(values.regions));
                    if (e.target.checked) selected.add(region);
                    else selected.delete(region);
                    edit('regions', [...selected].map((code) => marketText[code]).join(', '));
                  }}
                />
                {marketText[region]}
              </label>
            ))}
          </div>
        ) : key === 'proposition' ? (
          <input id={control} value={values[key]} onChange={(e) => edit(key, e.target.value)} />
        ) : (
          <input
            id={control}
            type={key === 'launch' ? 'date' : key === 'spendCap' ? 'number' : 'text'}
            min={key === 'spendCap' ? 0 : undefined}
            step={key === 'spendCap' ? '0.01' : undefined}
            value={values[key]}
            onChange={(e) => edit(key, e.target.value)}
            placeholder={key === 'dependencies' ? 'Confirm dependencies, or enter None' : undefined}
          />
        )}
        <span className="si-evidence">
          {changed
            ? 'Edited by campaign owner'
            : `${evidence.label}${key === 'proposition' && proposal.fields[key]?.source === APPROVED_SOURCE ? ` · ${APPROVED_SOURCE}` : ''}`}
        </span>
        {evidence.requiresConfirmation && (
          <label className="si-confirm">
            <input
              type="checkbox"
              checked={confirmed.includes(key)}
              onChange={(e) => setConfirmed((items) => (e.target.checked ? [...items, key] : items.filter((k) => k !== key)))}
            />
            Confirm {label.toLowerCase()}
          </label>
        )}
      </div>
    );
  }
  const importPreview = pendingImport
    ? Object.assign({}, values, Object.fromEntries(Object.entries(pendingImport.fields).map(([key, field]) => [key, field.value])))
    : null;
  return (
    <div className="sy-scope si-intake">
      <p className="si-meta">
        {campaign.code} <span>·</span> {campaign.owner} <span>·</span> Triage due {dateLabel(deadline)} UTC
      </p>
      {step === 'request' ? (
        <>
          <div className="si-field">
            <label htmlFor={`${uid}-request`}>Original request</label>
            <textarea
              id={`${uid}-request`}
              rows={5}
              value={request}
              placeholder="What is the campaign, who is it for, and when should it launch?"
              onChange={(e) => {
                setRequest(e.target.value);
                setPendingImport(null);
                resetFeedback();
              }}
            />
          </div>
          <div className="si-actions">
            <button type="button" className="sy-button primary" onClick={generateDraft}>
              <ScanText size={16} />
              Create demo draft
            </button>
          </div>
        </>
      ) : step === 'review' ? (
        <>
          <div className="si-head">
            <div>
              <span className="si-eyebrow">{provider}</span>
              <h3>Review the brief</h3>
            </div>
            <span className={`si-count${missing.length ? '' : ' ready'}`}>
              {missing.length ? `${missing.length} to resolve` : 'Ready to accept'}
            </span>
          </div>
          {reviewKeys.length > 0 && (
            <div className="si-surface">
              <p className="si-section-label">Owner review</p>
              <div className="si-fields">{reviewKeys.map(renderField)}</div>
            </div>
          )}
          {rest.length > 0 && (
            <details open={showAll || reviewKeys.length === 0} onToggle={(e) => setShowAll(e.currentTarget.open)} className="si-details">
              <summary>
                <ListChecks size={16} />
                Brief fields <span>{rest.length}</span>
              </summary>
              <div className="si-fields">{rest.map(renderField)}</div>
            </details>
          )}
          <details className="si-details">
            <summary>
              <ScanText size={16} />
              Original request
            </summary>
            <blockquote>{request}</blockquote>
          </details>
          <details className="si-details">
            <summary>
              <SlidersHorizontal size={16} />
              Triage priority <span>{priority}</span>
            </summary>
            <div className="si-priority">
              <p>
                Impact {calculated.impact}/2 · Deadline {calculated.deadline}/2 · Capacity {calculated.capacity}/2
              </p>
              <p className="si-evidence">
                A spend cap of $25,000 or more, a launch within two weeks, and coordination across both markets each add one point to the
                three-point baseline. Five points warrants high priority.
              </p>
              <label>
                Priority override
                <select value={override} onChange={(e) => setOverride(e.target.value as Priority | '')}>
                  <option value="">Use calculated priority</option>
                  {['High', 'Medium', 'Low'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {override && override !== calculated.priority && (
                <label>
                  Override reason
                  <input value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} />
                </label>
              )}
            </div>
          </details>
        </>
      ) : (
        <>
          <div className="si-head">
            <div>
              <span className="si-eyebrow">Preview before applying</span>
              <h3>{decisionNames[decision]}</h3>
            </div>
            <span className="si-count ready">Revision {campaign.revision + 1}</span>
          </div>
          <div className="si-surface">
            <p className="si-section-label">{decision === 'accepted' ? 'Changes to the campaign record' : 'Working draft to retain'}</p>
            <ChangeList changes={differences(before, values)} testId="campaign-proposal-diff" />
            {decision !== 'accepted' && <p>{reason}</p>}
            <p className="si-meta">
              {provider} · {priority} priority · {confirmed.length} owner confirmations
            </p>
          </div>
          <div className="si-actions">
            <button className="sy-button" onClick={() => setStep('review')}>
              Back to review
            </button>
            <button className="sy-button primary" onClick={() => submit(false)}>
              <Check size={16} />
              {decisionNames[decision]}
            </button>
          </div>
        </>
      )}
      {step !== 'preview' && (
        <section className="si-claude" aria-label="Manual Claude round trip">
          <div className="si-actions">
            <button className="sy-button" disabled={!request.trim()} onClick={() => void copyPrompt()}>
              <ClipboardCopy size={15} />
              Copy Claude prompt
            </button>
            <button
              className="sy-button"
              disabled={!request.trim()}
              aria-expanded={showImport}
              onClick={() => {
                setShowImport(!showImport);
                setPendingImport(null);
                resetFeedback();
              }}
            >
              <FileInput size={15} />
              Import proposal
            </button>
          </div>
          {manualPrompt && (
            <label className="si-field">
              Copy this prompt
              <textarea readOnly rows={4} value={manualPrompt} onFocus={(e) => e.target.select()} />
            </label>
          )}
          {showImport && (
            <div className="si-import">
              <label className="si-field">
                Claude response (JSON)
                <textarea
                  rows={4}
                  value={importText}
                  onChange={(e) => {
                    setImportText(e.target.value);
                    setPendingImport(null);
                    resetFeedback();
                  }}
                />
              </label>
              <button className="sy-button" onClick={validateImport}>
                Validate and preview
              </button>
              {pendingImport && importPreview && (
                <div className="si-surface">
                  <p className="si-section-label">Proposed changes</p>
                  <ChangeList changes={differences(values, importPreview)} />
                  <div className="si-actions">
                    <button className="sy-button" onClick={() => setPendingImport(null)}>
                      Discard
                    </button>
                    <button className="sy-button primary" onClick={reviewImport}>
                      Use in working draft
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}
      {step === 'review' && (
        <div className="si-decision">
          <label className="si-field">
            Triage decision
            <select
              value={decision}
              onChange={(e) => {
                setDecision(e.target.value as IntakeDecision);
                resetFeedback();
              }}
            >
              {Object.entries(decisionNames).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {decision !== 'accepted' && (
            <label className="si-field">
              Decision reason
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="What must happen before this can move forward?"
              />
            </label>
          )}
          <button className="sy-button primary" onClick={() => submit(true)}>
            Preview decision
          </button>
        </div>
      )}
      {(error || message) && (
        <div ref={feedbackRef} tabIndex={-1} role={error ? 'alert' : 'status'} className={error ? 'si-alert' : 'si-message'}>
          {error || message}
        </div>
      )}
      <p className="si-fineprint">48-hour triage SLA · Demo clock {dateLabel(DEMO_NOW)} UTC</p>
    </div>
  );
}
