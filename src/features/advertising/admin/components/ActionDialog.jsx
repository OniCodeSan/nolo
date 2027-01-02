import { useEffect, useId, useRef, useState } from 'react';
import { H, Txt } from '../../../../components/ui.jsx';
import { SmallButton, controlStyle } from './AdminBits.jsx';

// Conferma delle azioni critiche. Mostra chi sta agendo (l'operatore arriva
// dalla sessione, non è modificabile), chiede la motivazione quando serve e,
// per le azioni più pesanti, una parola da digitare (es. "STOP").
// onConfirm({ reasonCode, note }) deve restituire una Promise: l'errore resta
// visibile nel dialogo senza chiuderlo.

export function ActionDialog({
  T, open, title, body, reasons, reasonRequired = false, noteRequired = false, noteLabel = 'Nota (facoltativa)', confirmLabel = 'Conferma',
  tone = 'dark', operator, typed, onConfirm, onClose, validate, testId = 'adm-dialog', children, hideNote = false,
}) {
  const [reasonCode, setReasonCode] = useState('');
  const [note, setNote] = useState('');
  const [word, setWord] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const first = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    setReasonCode(''); setNote(''); setWord(''); setError(null); setBusy(false);
    const prev = document.activeElement;
    setTimeout(() => first.current?.focus(), 0);
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;
  const needNote = noteRequired || reasonCode === 'other';
  const localError = (reasonRequired && !reasonCode) ? 'Scegli una motivazione.'
    : needNote && note.trim().length < 5 ? (reasonCode === 'other' ? 'Con "Altro" scrivi una nota di almeno 5 caratteri.' : 'Scrivi una motivazione di almeno 5 caratteri.')
    : typed && word.trim().toUpperCase() !== typed ? `Digita ${typed} per confermare.`
    : validate?.({ reasonCode, note }) || null;

  const submit = async (e) => {
    e.preventDefault();
    if (localError) { setError(localError); return; }
    setBusy(true); setError(null);
    try { await onConfirm({ reasonCode: reasonCode || null, note: note.trim() || null }); onClose(); }
    catch (err) { setError(err?.message || 'Operazione non riuscita.'); setBusy(false); }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(21,17,10,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }} onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <form role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid={testId} onSubmit={submit} style={{ width: 460, maxWidth: '100%', maxHeight: '100%', overflowY: 'auto', background: T.surface, borderRadius: 14, boxShadow: T.sh.deep, padding: 18, boxSizing: 'border-box', display: 'grid', gap: 12 }}>
        <H T={T} as="h2" size="h4" style={{ fontSize: 17 }}><span id={titleId}>{title}</span></H>
        {body && <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', lineHeight: 1.5 }}>{body}</Txt>}
        {reasons && (
          <label style={{ display: 'grid', gap: 4 }}>
            <Txt T={T} size={12} weight={600}>Motivazione{reasonRequired ? ' (obbligatoria)' : ''}</Txt>
            <select ref={first} value={reasonCode} onChange={(e) => setReasonCode(e.target.value)} style={controlStyle(T, { width: '100%', height: 38 })} data-testid="adm-dialog-reason">
              <option value="">Scegli…</option>
              {reasons.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </label>
        )}
        {children}
        {!hideNote && <label style={{ display: 'grid', gap: 4 }}>
          <Txt T={T} size={12} weight={600}>{needNote && !noteRequired ? 'Nota (obbligatoria con “Altro”)' : noteLabel}</Txt>
          <textarea ref={reasons || children ? undefined : first} value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} rows={3} data-testid="adm-dialog-note"
            style={{ ...controlStyle(T, { width: '100%', height: 'auto' }), padding: 8, resize: 'vertical', lineHeight: 1.4 }} />
          <Txt T={T} size={11} color={T.ink3} style={{ textAlign: 'right' }}>{note.length}/500 · la nota è visibile nel registro{reasons ? ' e al noleggiatore' : ''}</Txt>
        </label>}
        {typed && (
          <label style={{ display: 'grid', gap: 4 }}>
            <Txt T={T} size={12} weight={600}>Per confermare digita {typed}</Txt>
            <input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" data-testid="adm-dialog-typed" style={controlStyle(T, { width: '100%', height: 38 })} />
          </label>
        )}
        <Txt T={T} size={12} color={T.ink3} data-testid="adm-dialog-operator">Operatore: <strong style={{ color: T.ink1 }}>{operator?.email || '—'}</strong> · l’azione viene registrata</Txt>
        {error && <Txt T={T} size={13} color={T.alert} role="alert" data-testid="adm-dialog-error">{error}</Txt>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <SmallButton T={T} onClick={onClose} disabled={busy}>Annulla</SmallButton>
          <SmallButton T={T} type="submit" tone={tone} disabled={busy} testId="adm-dialog-confirm">{busy ? 'Attendere…' : confirmLabel}</SmallButton>
        </div>
      </form>
    </div>
  );
}
