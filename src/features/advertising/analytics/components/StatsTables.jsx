import { Link, useNavigate } from 'react-router-dom';
import { CarRender, Icon } from '../../../../components/icons.jsx';
import { Badge, Txt } from '../../../../components/ui.jsx';
import { Button, StatusBadge, advPath } from '../../components/CampaignBits.jsx';
import { DataTable } from '../../reports/DataTable.jsx';
import { FORMAT_INFO, formatDay, formatEuro, formatCount, formatCtr } from '../../services/campaignModel.js';
import { fmt, PAYMENT_STATUS } from '../analyticsModel.js';
import { statsPath } from './StatsBits.jsx';

const period = (r) => (r.start ? `${formatDay(r.start, { year: false })} – ${formatDay(r.end)}` : '—');

// ─── Rendimento campagne ─────────────────────────────────────────────────

export function CampaignPerformance({ T, rows, isDesktop }) {
  const columns = [
    { key: 'name', label: 'Campagna', render: r => <Link to={statsPath.campaign(r.id)} style={{ color: T.ink1, fontWeight: 600, textDecoration: 'none' }}>{r.name}</Link>, csv: { type: 'text' } },
    { key: 'format', label: 'Formato', render: r => FORMAT_INFO[r.format]?.short || '—', csv: { value: r => FORMAT_INFO[r.format]?.short || '' } },
    { key: 'status', label: 'Stato', render: r => <StatusBadge T={T} status={r.status} short />, csv: { value: r => r.status } },
    { key: 'start', label: 'Periodo', render: period, csv: { value: r => (r.start ? `${r.start} – ${r.end}` : '') } },
    { key: 'totalCents', label: 'Budget acquistato', align: 'right', render: r => fmt.euro(r.totalCents), csv: { type: 'cents' } },
    { key: 'spendCents', label: 'Valore erogato', align: 'right', render: r => fmt.euro(r.spendCents), csv: { type: 'cents' } },
    { key: 'impressions', label: 'Impression', align: 'right', render: r => formatCount(r.impressions), csv: { type: 'int' } },
    { key: 'clicks', label: 'Clic', align: 'right', render: r => formatCount(r.clicks), csv: { type: 'int' } },
    { key: 'ctr', label: 'CTR', align: 'right', render: r => formatCtr(r.ctr), csv: { type: 'percent' } },
    { key: 'contacts', label: 'Azioni di contatto', align: 'right', render: r => formatCount(r.contacts), csv: { type: 'int' } },
    { key: 'cpaCents', label: 'Costo per contatto', align: 'right', render: r => fmt.euro(r.cpaCents), csv: { type: 'cents' } },
  ];
  const card = (r) => (
    <Link to={statsPath.campaign(r.id)} data-testid="adv-perf-card" style={{ display: 'block', textDecoration: 'none', color: T.ink1, background: T.surface, border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
        <Txt T={T} size={14} weight={700} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</Txt>
        <StatusBadge T={T} status={r.status} short />
      </div>
      <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>{FORMAT_INFO[r.format]?.short} · {period(r)} · {fmt.euro(r.totalCents)}</Txt>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, marginTop: 10 }}>
        {[['Impression', formatCount(r.impressions)], ['Clic', formatCount(r.clicks)], ['CTR', formatCtr(r.ctr)], ['Contatti', formatCount(r.contacts)]].map(([l, v]) => (
          <div key={l}><Txt T={T} size={10} color={T.ink3} style={{ display: 'block' }}>{l}</Txt><Txt T={T} size={13} weight={700}>{v}</Txt></div>
        ))}
      </div>
    </Link>
  );
  return (
    <DataTable T={T} testId="adv-perf" rows={rows} columns={columns} initialSort={{ key: 'impressions', dir: 'desc' }}
      searchKeys={['name', 'area']} searchPlaceholder="Cerca una campagna" pageSize={8} csvName="rendimento-campagne"
      rowHref={r => statsPath.campaign(r.id)} rowLabel={r => `Statistiche di ${r.name}`} isDesktop={isDesktop} mobileCard={card}
      emptyText="Nessuna campagna corrisponde ai filtri." />
  );
}

// ─── Classifica veicoli ─────────────────────────────────────────────────

export function CarThumb({ T, car, size = 56 }) {
  const img = car?.images?.[0]?.url;
  return (
    <span style={{ width: size, height: size * 0.72, flex: 'none', borderRadius: 10, overflow: 'hidden', background: T.surfaceAlt, border: `1px solid ${T.line}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      {img ? <img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <CarRender T={T} variant={car?.variant} tone={car?.tone} />}
    </span>
  );
}

export function VehicleRanking({ T, rows, isDesktop: wide, compact }) {
  const isDesktop = wide && !compact;
  const navigate = useNavigate();
  if (!rows.length) return <Txt T={T} size={13} color={T.ink2}>Nessun veicolo sponsorizzato nel periodo selezionato.</Txt>;
  const stat = (label, value) => (
    <div style={{ minWidth: 0 }}>
      <Txt T={T} size={10} color={T.ink3} style={{ display: 'block', whiteSpace: 'nowrap' }}>{label}</Txt>
      <Txt T={T} size={13} weight={700}>{value}</Txt>
    </div>
  );
  return (
    <ol data-testid="adv-vehicles" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
      {rows.map((v, i) => {
        const name = [v.car.brand, v.car.model].filter(Boolean).join(' ') || 'Auto';
        return (
          <li key={v.carId} data-car={v.carId} style={{ display: 'grid', gridTemplateColumns: isDesktop ? '28px auto minmax(140px, 1.2fr) repeat(6, minmax(0, 1fr)) auto' : '24px auto minmax(0, 1fr)', gap: isDesktop ? 12 : 10, alignItems: 'center', background: T.surface, border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}>
            <Txt T={T} size={15} weight={700} color={i === 0 ? T.accentDeep : T.ink3} aria-label={`Posizione ${i + 1}`}>{i + 1}</Txt>
            <CarThumb T={T} car={v.car} size={isDesktop ? 60 : 52} />
            <div style={{ minWidth: 0 }}>
              <Txt T={T} size={14} weight={700} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</Txt>
              {v.car.plateHint && <Txt T={T} size={11} color={T.ink3}>{v.car.plateHint}</Txt>}
            </div>
            {isDesktop ? (
              <>
                {stat('Visualizzazioni', formatCount(v.impressions))}
                {stat('Clic', formatCount(v.clicks))}
                {stat('Visite alla scheda', formatCount(v.vehicleViews))}
                {stat('WhatsApp', formatCount(v.whatsapp))}
                {stat('Telefono', formatCount(v.phone))}
                {stat('CTR', formatCtr(v.ctr))}
              </>
            ) : (
              <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                {stat('Visualizzazioni', formatCount(v.impressions))}
                {stat('Clic', formatCount(v.clicks))}
                {stat('CTR', formatCtr(v.ctr))}
                {stat('Visite scheda', formatCount(v.vehicleViews))}
                {stat('WhatsApp', formatCount(v.whatsapp))}
                {stat('Telefono', formatCount(v.phone))}
              </div>
            )}
            <div style={{ gridColumn: isDesktop ? undefined : '1 / -1' }}>
              <Button T={T} variant="outline" size="sm" icon="plus" full={!isDesktop} onClick={() => navigate(`${advPath.create}?auto=${encodeURIComponent(v.carId)}`)}>Sponsorizza di nuovo</Button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ─── Suggerimenti ───────────────────────────────────────────────────────

export function Suggestions({ T, items, onAction }) {
  if (!items.length) return null;
  const bg = { accent: T.accentSoft, success: T.greenSoft, info: T.surfaceAlt };
  return (
    <div data-testid="adv-suggestions" style={{ display: 'grid', gap: 10 }}>
      {items.map(s => (
        <div key={s.id} data-kind={s.kind} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 12, background: bg[s.tone] || T.surfaceAlt, flexWrap: 'wrap' }}>
          <span style={{ flex: 'none', marginTop: 1 }}><Icon name={s.kind === 'ending' ? 'calendar' : s.kind === 'cover' || s.kind === 'logo' ? 'home' : 'sparkle'} size={16} T={T} /></span>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <Txt T={T} size={13} weight={700} style={{ display: 'block' }}>{s.title}</Txt>
            <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2, lineHeight: 1.45 }}>{s.body}</Txt>
          </div>
          {s.action && <Button T={T} variant="outline" size="sm" onClick={() => onAction(s)}>{s.action.label}</Button>}
        </div>
      ))}
    </div>
  );
}

// ─── Pagamenti ──────────────────────────────────────────────────────────

const dateTime = (ts) => (ts ? new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(ts)) : '—');

export function PaymentsTable({ T, rows, isDesktop }) {
  const refunded = (p) => p.refunds.reduce((s, r) => s + r.amountCents, 0);
  const columns = [
    { key: 'paidAt', label: 'Data pagamento', render: p => dateTime(p.paidAt), csv: { value: p => p.paidAt || '' } },
    { key: 'campaignName', label: 'Campagna', render: p => (p.campaignId ? <Link to={advPath.view(p.campaignId)} style={{ color: T.ink1, fontWeight: 600, textDecoration: 'none' }}>{p.campaignName || 'Campagna'}</Link> : p.campaignName || '—'), csv: { type: 'text' } },
    { key: 'amountCents', label: 'Importo', align: 'right', render: p => formatEuro(p.amountCents), csv: { type: 'cents' } },
    { key: 'status', label: 'Stato', render: p => <Badge T={T} tone={PAYMENT_STATUS[p.status].tone}>{PAYMENT_STATUS[p.status].label}</Badge>, csv: { value: p => PAYMENT_STATUS[p.status].label } },
    { key: 'reference', label: 'Riferimento', render: p => <Txt T={T} size={12} mono>{p.reference || '—'}</Txt>, csv: { type: 'text' } },
    { key: 'invoiceUrl', label: 'Documento fiscale', sortable: false, render: p => (p.invoiceUrl ? <a href={p.invoiceUrl} target="_blank" rel="noopener noreferrer" style={{ color: T.ink1 }}>Scarica</a> : <Txt T={T} size={12} color={T.ink3}>Non ancora disponibile</Txt>), csv: { value: p => p.invoiceUrl || '' } },
    { key: 'refunds', label: 'Rimborsi', align: 'right', sortValue: refunded, render: p => (p.refunds.length ? formatEuro(refunded(p)) : '—'), csv: { type: 'cents', value: p => (p.refunds.length ? refunded(p) : null) } },
  ];
  const card = (p) => (
    <div data-testid="adv-payment-card" style={{ background: T.surface, border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <Txt T={T} size={14} weight={700}>{formatEuro(p.amountCents)}</Txt>
        <Badge T={T} tone={PAYMENT_STATUS[p.status].tone}>{PAYMENT_STATUS[p.status].label}</Badge>
      </div>
      <Txt T={T} size={13}>{p.campaignName || 'Campagna'}</Txt>
      <Txt T={T} size={12} color={T.ink2}>{dateTime(p.paidAt)} · <span style={{ fontFamily: T.fontMono }}>{p.reference || '—'}</span></Txt>
      <Txt T={T} size={12} color={T.ink3}>{p.invoiceUrl ? 'Documento fiscale disponibile' : 'Documento fiscale non ancora disponibile'}{p.refunds.length ? ` · Rimborsato ${formatEuro(refunded(p))}` : ''}</Txt>
    </div>
  );
  return (
    <DataTable T={T} testId="adv-payments" rows={rows} columns={columns} initialSort={{ key: 'paidAt', dir: 'desc' }}
      searchKeys={['campaignName', 'reference']} searchPlaceholder="Cerca campagna o riferimento" pageSize={10}
      csvName="pagamenti-pubblicita" isDesktop={isDesktop} mobileCard={card} emptyText="Nessun pagamento registrato." />
  );
}
