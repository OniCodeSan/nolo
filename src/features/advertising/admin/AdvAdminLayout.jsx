import { createContext, useContext } from 'react';
import { NavLink, Outlet, useOutletContext } from 'react-router-dom';
import { Icon } from '../../../components/icons.jsx';
import { Badge, H, Txt } from '../../../components/ui.jsx';
import { ErrorState, LoadingState, Notice } from '../components/CampaignBits.jsx';
import { useLoad } from '../hooks/useAdvData.js';
import { SECTIONS, canAccess, sectionPath } from './adminModel.js';
import { getAccess, isAdvAdminAvailable, isAdvAdminSimulated } from './adminService.js';
import { RoleBadge, ReservedNotice } from './components/AdminBits.jsx';

// Contenitore della sezione "MoviQ Advertising" dentro AdminLayout (che resta
// invariato e ha già verificato profiles.is_admin). Qui si legge il ruolo
// pubblicitario dal server (Super Admin o amministratore) e si mostra solo
// ciò che il ruolo può vedere; il server applica comunque gli stessi limiti.

const Ctx = createContext(null);
export const useAdvAdmin = () => useContext(Ctx);

export function AdvAdminLayout({ T: TProp }) {
  const outer = useOutletContext() || {};
  const T = TProp || outer.T;
  const isDesktop = outer.isDesktop ?? true;
  const access = useLoad(() => (isAdvAdminAvailable() ? getAccess() : null), []);

  if (!isAdvAdminAvailable()) {
    return <div style={{ padding: 24 }}><Notice T={T} tone="info" icon="settings" title="MoviQ Advertising non è ancora collegato">La sezione sarà disponibile quando il server fornirà i dati della pubblicità.</Notice></div>;
  }
  if (access.loading) return <div style={{ padding: 24 }}><LoadingState T={T} label="Verifico il ruolo…" /></div>;
  if (access.error) {
    if (access.error.code === 'FORBIDDEN') return <div style={{ padding: 24 }}><Notice T={T} tone="alert" title="Accesso non consentito">{access.error.message}</Notice></div>;
    return <div style={{ padding: 24 }}><ErrorState T={T} error={access.error} onRetry={access.reload} /></div>;
  }
  const { role, operator } = access.data || {};
  if (!role) return <div style={{ padding: 24 }}><Notice T={T} tone="alert" title="Nessun ruolo pubblicitario">Il tuo account amministratore non ha un ruolo nella sezione pubblicità.</Notice></div>;

  const visible = SECTIONS.filter(s => canAccess(s.id, role));
  const hidden = SECTIONS.length - visible.length;
  const simulated = isAdvAdminSimulated();
  const link = (s) => ({ isActive }) => ({
    display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px', borderRadius: 8, textDecoration: 'none',
    background: isActive ? T.accent : 'transparent', color: T.ink1, fontFamily: T.fontBody, fontSize: 13, fontWeight: isActive ? 700 : 500,
  });

  return (
    <Ctx.Provider value={{ T, isDesktop, role, operator, simulated }}>
      <div data-testid="adm-shell" data-role={role} style={{ display: 'flex', minHeight: '100%', minWidth: 0 }}>
        {isDesktop && (
          <div style={{ width: 200, flex: 'none', borderRight: `1px solid ${T.line}`, background: T.surface }}>
          <nav aria-label="MoviQ Advertising" style={{ padding: '18px 10px', boxSizing: 'border-box', position: 'sticky', top: 0 }}>
            <div style={{ padding: '0 8px 12px', borderBottom: `1px solid ${T.line}`, marginBottom: 10 }}>
              <H T={T} size="h4" style={{ fontSize: 15 }}>MoviQ Advertising</H>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
                <RoleBadge T={T} role={role} />
                {simulated && <Badge T={T} tone="alert">Dati simulati</Badge>}
              </div>
              <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 6, overflowWrap: 'anywhere' }} data-testid="adm-operator">{operator?.email}</Txt>
            </div>
            <div style={{ display: 'grid', gap: 2 }}>
              {visible.map(s => (
                <NavLink key={s.id} to={sectionPath(s.id)} end={!s.path} style={link(s)} data-section={s.id}>
                  <Icon name={s.icon} size={15} color={T.ink1} T={T} />{s.label}
                </NavLink>
              ))}
            </div>
            {hidden > 0 && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', padding: '12px 8px 0', lineHeight: 1.4 }}>{hidden} sezioni economiche sono riservate al Super Admin.</Txt>}
          </nav>
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          {!isDesktop && (
            <div style={{ padding: '10px 12px 0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                <H T={T} size="h4" style={{ fontSize: 15 }}>MoviQ Advertising</H>
                <RoleBadge T={T} role={role} />
                {simulated && <Badge T={T} tone="alert">Dati simulati</Badge>}
              </div>
              <nav aria-label="MoviQ Advertising" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>
                {visible.map(s => (
                  <NavLink key={s.id} to={sectionPath(s.id)} end={!s.path} data-section={s.id} style={({ isActive }) => ({
                    padding: '7px 11px', borderRadius: 999, whiteSpace: 'nowrap', textDecoration: 'none', fontFamily: T.fontBody, fontSize: 12, fontWeight: 600,
                    background: isActive ? T.ink1 : T.surface, color: isActive ? '#fff' : T.ink1, border: `1px solid ${isActive ? T.ink1 : T.line}`,
                  })}>{s.label}</NavLink>
                ))}
              </nav>
            </div>
          )}
          <Outlet />
        </div>
      </div>
    </Ctx.Provider>
  );
}

// Protezione per sezione: senza permesso non si monta la pagina (nessuna chiamata).
export function Gate({ section, children }) {
  const { T, isDesktop, role } = useAdvAdmin();
  if (!canAccess(section, role)) return <ReservedNotice T={T} isDesktop={isDesktop} />;
  return children;
}
