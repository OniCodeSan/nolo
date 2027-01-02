// Gateway dell'anteprima ADV-08 (solo sviluppo, mai nella build dell'app).
//
// Il browser dell'anteprima parla SOLO con http://127.0.0.1:5182:
//   /__sb/*    → Supabase locale moviq-dev. Le letture (GET/HEAD e poche RPC di
//                sola lettura) passano; ogni scrittura è simulata in memoria,
//                con dati fittizi, e non raggiunge mai il database.
//   /__demo/*  → risposte locali al posto dei servizi esterni (foto, indirizzi,
//                mappa) e comandi dell'anteprima (sessione dimostrativa, reset,
//                approvazione simulata della verifica, registro richieste).
//
// Le sessioni dimostrative sono token firmati in locale con il segreto JWT del
// Supabase di sviluppo: nessun login reale, nessuna scrittura sulle tabelle
// auth. Il segreto resta nel processo del server e non viene mai inviato.

import { createHmac, randomUUID } from 'node:crypto';

const UP = 'http://127.0.0.1:56321';
const READ_RPC = new Set(['host_stats', 'market_stats', 'count_unread_notifications', 'adv_access', 'storefront_index', 'list_blog_articles', 'get_blog_article', 'cars_near', 'search_cars']);
const SILENT_RPC = new Set(['track_event', 'ping_session', 'log_car_view', 'adv_track', 'adv_serve', 'adv_deliver', 'increment_blog_view', 'mark_all_notifications_read']);
const OVERLAY_TABLES = new Set(['hosts', 'hosts_public', 'cars', 'cars_public', 'profiles']);
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const nowIso = () => new Date().toISOString();
const slugify = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Indirizzi fittizi per il completamento (nessun indirizzo di persone reali).
const ADDRESSES = [
  { formatted: 'Via Toledo 120, 80134 Napoli NA', lat: 40.8427, lon: 14.2487, city: 'Napoli' },
  { formatted: 'Piazza Garibaldi 10, 80142 Napoli NA', lat: 40.8532, lon: 14.2722, city: 'Napoli' },
  { formatted: 'Via Caracciolo 20, 80122 Napoli NA', lat: 40.8322, lon: 14.2341, city: 'Napoli' },
  { formatted: 'Corso Buenos Aires 30, 20124 Milano MI', lat: 45.4786, lon: 9.2090, city: 'Milano' },
  { formatted: 'Viale Monza 100, 20127 Milano MI', lat: 45.4990, lon: 9.2220, city: 'Milano' },
  { formatted: 'Via Nazionale 50, 00184 Roma RM', lat: 41.9009, lon: 12.4930, city: 'Roma' },
  { formatted: 'Via Appia Nuova 200, 00183 Roma RM', lat: 41.8788, lon: 12.5170, city: 'Roma' },
];

export function createGateway({ anon, jwtSecret, users }) {
  let state;
  const reset = () => {
    state = { sessions: new Map(), hosts: new Map(), cars: new Map(), patches: new Map(), deleted: new Set(), stores: new Map(), images: new Map(), seq: 1, log: [] };
  };
  reset();

  // ─── Sessioni dimostrative ─────────────────────────────────────────────
  function mint(who, { email, fresh = false } = {}) {
    const user = users[who];
    if (!user) throw new Error(`utente dimostrativo sconosciuto: ${who}`);
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + 8 * 3600;
    const sid = randomUUID();
    const shownEmail = email || user.email;
    const payload = {
      aud: 'authenticated', exp, iat, iss: `${UP}/auth/v1`, sub: user.id, email: user.email, phone: '',
      app_metadata: user.app_metadata, user_metadata: {}, role: 'authenticated', aal: 'aal1',
      amr: [{ method: 'password', timestamp: iat }], session_id: sid, is_anonymous: false,
    };
    const head = b64({ alg: 'HS256', typ: 'JWT' });
    const body = b64(payload);
    const sig = createHmac('sha256', jwtSecret).update(`${head}.${body}`).digest('base64url');
    const u = { ...clone(user), email: shownEmail };
    state.sessions.set(sid, { who, fresh, hostId: null, user: u, refresh: `demo-${randomUUID()}` });
    const s = state.sessions.get(sid);
    return { access_token: `${head}.${body}.${sig}`, token_type: 'bearer', expires_in: exp - iat, expires_at: exp, refresh_token: s.refresh, user: u };
  }
  const sessionOf = (req) => {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) return null;
    try {
      const p = JSON.parse(Buffer.from(m[1].split('.')[1], 'base64url').toString());
      return p.session_id ? { claims: p, ...(state.sessions.get(p.session_id) || {}), sid: p.session_id } : null;
    } catch { return null; }
  };

  // ─── Utilità PostgREST ────────────────────────────────────────────────
  const filtersOf = (params) => {
    const out = [];
    for (const [k, v] of params) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
      const eq = /^eq\.(.*)$/.exec(v);
      const inn = /^in\.\((.*)\)$/.exec(v);
      if (eq) out.push({ k, test: (x) => String(x) === eq[1] });
      else if (inn) { const set = inn[1].split(',').map(s => s.replace(/^"|"$/g, '')); out.push({ k, test: (x) => set.includes(String(x)) }); }
      else if (/^neq\./.test(v)) out.push({ k, test: (x) => String(x) !== v.slice(4) });
      else if (/^is\.null$/.test(v)) out.push({ k, test: (x) => x == null });
    }
    return out;
  };
  const matches = (row, filters) => filters.every(f => f.test(row[f.k]));
  const wantsObject = (req) => /vnd\.pgrst\.object/.test(req.headers.accept || '');
  const send = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
    res.end(body === undefined ? '' : JSON.stringify(body));
  };
  const pgError = (res, status, message, code = 'P0001') => send(res, status, { code, message, details: null, hint: null });
  const rowsReply = (req, res, rows, status = 200) => {
    if (wantsObject(req)) {
      if (rows.length !== 1) return send(res, 406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: `The result contains ${rows.length} rows`, hint: null });
      return send(res, status, rows[0]);
    }
    return send(res, status, rows);
  };
  const log = (entry) => { state.log.push({ at: nowIso(), ...entry }); if (state.log.length > 2000) state.log.shift(); };

  async function upstream(req, path, body) {
    const headers = {};
    for (const k of ['authorization', 'apikey', 'accept', 'content-type', 'prefer', 'range', 'accept-profile', 'content-profile', 'x-client-info']) if (req.headers[k]) headers[k] = req.headers[k];
    const sess = sessionOf(req);
    // Le sessioni dimostrative non esistono su GoTrue: per le letture REST il
    // token firmato in locale è valido; per le richieste anonime basta la chiave.
    if (!headers.apikey) headers.apikey = anon;
    const r = await fetch(UP + path, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
    const buf = Buffer.from(await r.arrayBuffer());
    const out = {};
    for (const k of ['content-type', 'content-range', 'preference-applied', 'cache-control']) { const v = r.headers.get(k); if (v) out[k] = v; }
    log({ method: req.method, path: path.split('?')[0], forwarded: true, status: r.status, demo: !!sess?.who });
    return { status: r.status, headers: out, buf };
  }

  // Dati simulati sovrapposti alle letture reali.
  const fakeRowsFor = (table) => {
    if (table === 'hosts' || table === 'hosts_public') return [...state.hosts.values()];
    if (table === 'cars') return [...state.cars.values()];
    if (table === 'cars_public') return [...state.cars.values()].filter(c => c.status === 'active').map(({ license_plate, internal_notes, ...c }) => c);
    return [];
  };
  function overlay(table, req, rows, params) {
    const sess = sessionOf(req);
    const filters = filtersOf(params);
    let list = Array.isArray(rows) ? rows : rows ? [rows] : [];
    // Nuovo noleggiatore dimostrativo: l'utente risulta senza attività finché
    // non ne crea una (fittizia) dalla schermata "Diventa noleggiatore".
    if (table === 'hosts' && sess?.fresh && params.has('owner_user_id')) list = [];
    list = list.filter(r => !state.deleted.has(`${table.replace('_public', '')}:${r.id}`));
    list = list.map(r => { const p = state.patches.get(`${table.replace('_public', '')}:${r.id}`); return p ? { ...r, ...p } : r; });
    if (table === 'profiles' && sess?.user) list = list.map(r => (r.id === sess.claims.sub ? { ...r, email: sess.user.email } : r));
    const own = fakeRowsFor(table).filter(r => {
      if (table === 'hosts' && params.has('owner_user_id')) return sess?.hostId === r.id && matches({ ...r, owner_user_id: sess.claims.sub }, filters);
      return matches(r, filters);
    });
    const ids = new Set(list.map(r => r.id));
    list = [...own.filter(r => !ids.has(r.id)), ...list];
    if (table === 'cars' && /updated_at\.desc/.test(params.get('order') || '')) list.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
    return list;
  }

  async function getRow(req, table, id) {
    const fake = table === 'hosts' ? state.hosts.get(id) : table === 'cars' ? state.cars.get(id) : null;
    if (fake) return fake;
    const r = await upstream({ ...req, method: 'GET', headers: { ...req.headers, accept: 'application/json' } }, `/rest/v1/${table}?id=eq.${encodeURIComponent(id)}&select=*`);
    const rows = JSON.parse(r.buf.toString() || '[]');
    const p = state.patches.get(`${table}:${id}`);
    return rows[0] ? { ...rows[0], ...p } : null;
  }
  const hostOf = async (req, id) => getRow(req, 'hosts', id);

  // ─── RPC ──────────────────────────────────────────────────────────────
  async function rpc(req, res, name, args, raw) {
    const sess = sessionOf(req);
    if (READ_RPC.has(name)) { const r = await upstream(req, `/rest/v1/rpc/${name}`, raw); res.writeHead(r.status, r.headers); return res.end(r.buf); }
    if (SILENT_RPC.has(name)) { log({ method: 'POST', path: `/rest/v1/rpc/${name}`, simulated: true }); return send(res, 200, null); }
    log({ method: 'POST', path: `/rest/v1/rpc/${name}`, simulated: true });
    const store = async (h) => {
      if (state.stores.has(h)) return state.stores.get(h);
      if (state.hosts.has(h)) return null;
      const r = await upstream(req, '/rest/v1/rpc/my_storefront', JSON.stringify({ h }));
      return r.status === 200 ? JSON.parse(r.buf.toString() || 'null') : null;
    };
    switch (name) {
      case 'generate_car_id': {
        const base = slugify(`${args.p_brand || 'auto'}-${args.p_model || ''}`).slice(0, 24) || 'auto';
        return send(res, 200, `${base}-demo-${state.seq++}`);
      }
      case 'submit_kyc': {
        const h = await hostOf(req, args.p_host_id);
        if (!h) return pgError(res, 400, 'FORBIDDEN');
        const next = { ...h, kyc_status: 'submitted', kyc_submitted_at: nowIso() };
        if (state.hosts.has(h.id)) state.hosts.set(h.id, next); else state.patches.set(`hosts:${h.id}`, { ...state.patches.get(`hosts:${h.id}`), kyc_status: 'submitted', kyc_submitted_at: next.kyc_submitted_at });
        return send(res, 200, next);
      }
      case 'my_storefront': return send(res, 200, await store(args.h));
      case 'save_storefront_draft': {
        const cur = (await store(args.h)) || { draft: null, published: null, revision: 0, publishedAt: null, updatedAt: null };
        if (cur.revision !== args.r) return pgError(res, 400, 'CONFLICT');
        const next = { ...cur, draft: args.v, revision: cur.revision + 1, updatedAt: nowIso() };
        state.stores.set(args.h, next);
        return send(res, 200, next);
      }
      case 'publish_storefront': {
        const cur = await store(args.h);
        if (!cur || cur.revision !== args.r || !cur.draft) return pgError(res, 400, 'CONFLICT');
        const v = clone(cur.draft);
        if (v?.contacts && v.contacts.showEmail !== true) delete v.contacts.email;
        const next = { ...cur, published: v, publishedAt: nowIso(), updatedAt: nowIso(), revision: cur.revision + 1 };
        state.stores.set(args.h, next);
        return send(res, 200, next);
      }
      case 'storefront_slug_available': {
        for (const [h, s] of state.stores) if (h !== args.h && (s.published?.slug === args.s || s.draft?.slug === args.s)) return send(res, 200, false);
        const r = await upstream({ ...req, headers: { ...req.headers, authorization: undefined } }, '/rest/v1/rpc/storefront_by_slug', JSON.stringify({ s: args.s }));
        const found = r.status === 200 ? JSON.parse(r.buf.toString() || 'null') : null;
        return send(res, 200, !found || found.hostId === args.h);
      }
      case 'storefront_by_slug': {
        for (const [h, s] of state.stores) if (s.published && (s.published.slug === args.s || h === args.s)) return send(res, 200, { hostId: h, published: s.published, canonicalSlug: s.published.slug });
        const r = await upstream(req, '/rest/v1/rpc/storefront_by_slug', raw); res.writeHead(r.status, r.headers); return res.end(r.buf);
      }
      default:
        return send(res, 200, null);
    }
  }

  // ─── Scritture REST simulate ──────────────────────────────────────────
  async function write(req, res, table, params, body) {
    const sess = sessionOf(req);
    log({ method: req.method, path: `/rest/v1/${table}`, simulated: true });
    const filters = filtersOf(params);
    const idFilter = params.get('id')?.replace(/^eq\./, '');
    if (req.method === 'POST') {
      const rows = (Array.isArray(body) ? body : [body]).map(r => ({ ...r }));
      const out = [];
      for (const r of rows) {
        if (table === 'hosts') {
          const row = { rating: 0, reviews_count: 0, verified: false, kyc_status: 'pending', created_at: nowIso(), ...r, id: r.id || `demo-${state.seq++}` };
          state.hosts.set(row.id, row);
          if (sess?.sid && state.sessions.has(sess.sid)) state.sessions.get(sess.sid).hostId = row.id;
          out.push(row);
        } else if (table === 'cars') {
          const host = await hostOf(req, r.host_id);
          if (!host || (host.kyc_status || 'pending') !== 'approved') return pgError(res, 403, 'new row violates row-level security policy for table "cars"', '42501');
          const row = { images: [], accessories: [], updated_at: nowIso(), ...r };
          state.cars.set(row.id, row);
          out.push(row);
        } else {
          out.push(r);
        }
      }
      return rowsReply(req, res, out, 201);
    }
    if (req.method === 'PATCH') {
      if (!idFilter) return rowsReply(req, res, []);
      if (table === 'cars') {
        const car = await getRow(req, 'cars', idFilter);
        const host = car && await hostOf(req, car.host_id);
        if (!host || host.kyc_status !== 'approved') return pgError(res, 403, 'new row violates row-level security policy for table "cars"', '42501');
      }
      const base = await getRow(req, table, idFilter);
      if (!base) return rowsReply(req, res, []);
      const next = { ...base, ...body, updated_at: nowIso() };
      if (table === 'hosts' && state.hosts.has(idFilter)) state.hosts.set(idFilter, next);
      else if (table === 'cars' && state.cars.has(idFilter)) state.cars.set(idFilter, next);
      else state.patches.set(`${table}:${idFilter}`, { ...state.patches.get(`${table}:${idFilter}`), ...body, updated_at: next.updated_at });
      return rowsReply(req, res, [next]);
    }
    if (req.method === 'DELETE') {
      if (idFilter) { state.deleted.add(`${table}:${idFilter}`); state.cars.delete(idFilter); }
      return send(res, 204);
    }
    return send(res, 200, matches({}, filters) ? [] : []);
  }

  // ─── Auth ─────────────────────────────────────────────────────────────
  async function auth(req, res, path, params, body) {
    const sess = sessionOf(req);
    if (path === '/auth/v1/token') {
      const grant = params.get('grant_type');
      if (grant === 'password') {
        // Anteprima: qualsiasi email apre la sessione del "nuovo noleggiatore"
        // dimostrativo. Nessuna password viene verificata o conservata.
        log({ method: 'POST', path, simulated: true });
        return send(res, 200, mint('host', { email: String(body?.email || 'nuovo@esempio.it').trim().toLowerCase(), fresh: true }));
      }
      if (grant === 'refresh_token') {
        for (const [sid, s] of state.sessions) if (s.refresh === body?.refresh_token) { state.sessions.delete(sid); const n = mint(s.who, { email: s.user.email, fresh: s.fresh }); const ns = [...state.sessions.values()].at(-1); ns.hostId = s.hostId; return send(res, 200, n); }
        return send(res, 400, { error: 'invalid_grant', error_description: 'Sessione dell’anteprima scaduta. Riapri l’indice.' });
      }
    }
    if (path === '/auth/v1/user' && sess?.user) return send(res, 200, sess.user);
    if (path === '/auth/v1/logout') { if (sess?.sid) state.sessions.delete(sess.sid); return send(res, 204); }
    if (req.method === 'GET' && !sess?.user) { const r = await upstream(req, path + (params.toString() ? `?${params}` : ''), null); res.writeHead(r.status, r.headers); return res.end(r.buf); }
    log({ method: req.method, path, simulated: true });
    return send(res, 400, { error: 'not_available', error_description: 'Funzione non disponibile nell’anteprima.' });
  }

  // ─── Instradamento /__sb ──────────────────────────────────────────────
  async function handleSupabase(req, res) {
    const url = new URL(req.url, 'http://x');
    const path = url.pathname;
    const params = url.searchParams;
    const raw = await readBody(req);
    let body = null;
    try { body = raw.length && /json/.test(req.headers['content-type'] || '') ? JSON.parse(raw.toString()) : null; } catch { body = null; }

    if (path.startsWith('/auth/v1/')) return auth(req, res, path, params, body);
    if (path.startsWith('/functions/v1/')) {
      log({ method: req.method, path, simulated: true });
      if (path === '/functions/v1/auth-login') return send(res, 200, { ok: true, simulated: true });
      return send(res, 200, { error: 'Funzione non disponibile nell’anteprima.' });
    }
    if (path.startsWith('/storage/v1/')) {
      if (req.method === 'GET' || req.method === 'HEAD') { const r = await upstream(req, path + url.search, null); res.writeHead(r.status, r.headers); return res.end(r.buf); }
      log({ method: req.method, path: '/storage/v1/…', simulated: true });
      return send(res, 200, { Key: path.replace('/storage/v1/object/', ''), Id: randomUUID() });
    }
    const rpcMatch = /^\/rest\/v1\/rpc\/([a-z0-9_]+)$/.exec(path);
    if (rpcMatch) return rpc(req, res, rpcMatch[1], body || {}, raw);
    const tableMatch = /^\/rest\/v1\/([a-z0-9_]+)$/.exec(path);
    if (tableMatch && !['GET', 'HEAD'].includes(req.method)) return write(req, res, tableMatch[1], params, body);
    const table = tableMatch?.[1];
    // Lettura: righe interamente fittizie senza passare dal database.
    if (table && ['hosts', 'hosts_public'].includes(table) && params.get('id')?.startsWith('eq.') && state.hosts.has(params.get('id').slice(3))) {
      return rowsReply(req, res, overlay(table, req, [], params));
    }
    const r = await upstream(req, path + url.search, null);
    if (table && OVERLAY_TABLES.has(table) && req.method === 'GET' && r.status < 300 && /json/.test(r.headers['content-type'] || '')) {
      let parsed; try { parsed = JSON.parse(r.buf.toString() || 'null'); } catch { parsed = null; }
      const list = overlay(table, req, parsed, params);
      if (wantsObject(req)) return rowsReply(req, res, list);
      return send(res, 200, list, r.headers['content-range'] ? { 'content-range': r.headers['content-range'] } : {});
    }
    if (table && OVERLAY_TABLES.has(table) && req.method === 'GET' && r.status === 406 && wantsObject(req)) {
      const list = overlay(table, req, [], params);
      return rowsReply(req, res, list);
    }
    res.writeHead(r.status, r.headers);
    return res.end(r.buf);
  }

  // ─── Servizi esterni sostituiti ───────────────────────────────────────
  function handleDemo(req, res) {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (p === '/session') {
      const who = url.searchParams.get('as') === 'nuovo' ? 'nuovo' : 'autoluca';
      const s = who === 'nuovo' ? mint('host', { email: 'nuovo@esempio.it', fresh: true }) : mint('host');
      return send(res, 200, s);
    }
    if (p === '/reset') { reset(); return send(res, 200, { ok: true }); }
    if (p === '/log') return send(res, 200, state.log);
    if (p === '/state') return send(res, 200, { hosts: [...state.hosts.values()], cars: [...state.cars.values()], stores: Object.fromEntries(state.stores), patches: Object.fromEntries(state.patches) });
    if (p === '/approve') {
      // Simula l'esito positivo della revisione MoviQ sul noleggiatore fittizio.
      for (const [id, h] of state.hosts) if (h.kyc_status === 'submitted' || url.searchParams.get('host') === id) state.hosts.set(id, { ...h, kyc_status: 'approved', verified: true });
      return send(res, 200, { ok: true });
    }
    if (p.startsWith('/cld/api/')) return readBody(req).then(buf => {
      const file = multipartFile(buf, req.headers['content-type'] || '');
      const id = `anteprima/auto-${state.seq++}`;
      state.images.set(id, file || { type: 'image/svg+xml', data: Buffer.from(placeholderSvg()) });
      const cloud = p.split('/')[3];
      send(res, 200, { public_id: id, secure_url: `/__demo/cld/res/${cloud}/image/upload/${id}`, width: 1600, height: 1067, format: (file?.type || 'image/jpeg').split('/')[1], bytes: file?.data.length || 0 });
    });
    if (p.startsWith('/cld/res/')) {
      const id = decodeURIComponent(p.replace(/^\/cld\/res\/[^/]+\/image\/upload\/(?:[a-z]_[^/]+\/)*/, ''));
      const img = state.images.get(id);
      res.writeHead(img ? 200 : 404, { 'content-type': img?.type || 'text/plain', 'cache-control': 'no-store' });
      return res.end(img ? img.data : 'immagine non trovata');
    }
    if (p === '/geo/autocomplete' || p === '/geo/search') {
      const q = slugify(url.searchParams.get('text') || '');
      const words = q.split('-').filter(w => w.length > 1);
      const found = ADDRESSES.filter(a => words.every(w => slugify(a.formatted).includes(w)));
      return send(res, 200, { results: found.slice(0, 6) });
    }
    if (p === '/geo/reverse') {
      const lat = Number(url.searchParams.get('lat')), lon = Number(url.searchParams.get('lon'));
      const best = [...ADDRESSES].sort((a, b) => Math.hypot(a.lat - lat, a.lon - lon) - Math.hypot(b.lat - lat, b.lon - lon))[0];
      return send(res, 200, { results: [{ formatted: best.formatted, lat, lon, city: best.city }] });
    }
    if (p === '/osm/search') {
      const q = slugify(url.searchParams.get('q') || '');
      const a = ADDRESSES.find(x => q.split('-').some(w => w.length > 3 && slugify(x.formatted).includes(w)));
      return send(res, 200, a ? [{ lat: String(a.lat), lon: String(a.lon), display_name: a.formatted }] : []);
    }
    if (p === '/osm/reverse') return send(res, 200, { address: { city: 'Napoli' } });
    const tile = /^\/tiles\/(\d+)\/(\d+)\/(\d+)\.svg$/.exec(p);
    if (tile) { res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'max-age=3600' }); return res.end(tileSvg(+tile[1], +tile[2], +tile[3])); }
    return send(res, 404, { error: 'non trovato' });
  }

  return {
    async handle(req, res, next) {
      try {
        if (req.url.startsWith('/__sb/')) { req.url = req.url.slice(5); return await handleSupabase(req, res); }
        if (req.url.startsWith('/__demo/')) { req.url = req.url.slice(7); return await handleDemo(req, res); }
        return next();
      } catch (err) {
        send(res, 500, { message: `Anteprima: ${err.message}` });
      }
    },
    reset,
  };
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', () => resolve(Buffer.alloc(0)));
  });
}

// Estrae il primo file da un corpo multipart/form-data.
function multipartFile(buf, type) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/.exec(type);
  if (!m) return null;
  const boundary = Buffer.from(`--${m[1] || m[2]}`);
  let start = buf.indexOf(boundary);
  while (start !== -1) {
    const end = buf.indexOf(boundary, start + boundary.length);
    if (end === -1) break;
    const part = buf.subarray(start + boundary.length + 2, end - 2);
    const sep = part.indexOf('\r\n\r\n');
    const head = part.subarray(0, sep).toString();
    if (/filename=/.test(head)) {
      const ct = /content-type:\s*([^\r\n]+)/i.exec(head)?.[1] || 'application/octet-stream';
      return { type: ct.trim(), data: Buffer.from(part.subarray(sep + 4)) };
    }
    start = end;
  }
  return null;
}

function placeholderSvg() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1067"><rect width="100%" height="100%" fill="#F2EDDD"/></svg>';
}

// Tassello di mappa dimostrativo: strade continue calcolate sulle coordinate
// globali, così i tasselli si raccordano. Nessun dato cartografico reale.
function tileSvg(z, x, y) {
  const size = 256;
  const ox = x * size, oy = y * size;
  const step = Math.max(60, 240 - (z - 10) * 18);
  const lines = [];
  const rnd = (n) => { const s = Math.sin(n * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
  for (let i = Math.floor(ox / step) - 1; i <= Math.ceil((ox + size) / step) + 1; i++) {
    const gx = i * step + rnd(i) * step * 0.4 - ox;
    lines.push(`<line x1="${gx.toFixed(1)}" y1="0" x2="${(gx + rnd(i + 7) * 40 - 20).toFixed(1)}" y2="${size}" stroke="#fff" stroke-width="${i % 4 === 0 ? 7 : 3.5}"/>`);
  }
  for (let j = Math.floor(oy / step) - 1; j <= Math.ceil((oy + size) / step) + 1; j++) {
    const gy = j * step + rnd(j + 99) * step * 0.4 - oy;
    lines.push(`<line x1="0" y1="${gy.toFixed(1)}" x2="${size}" y2="${(gy + rnd(j + 3) * 40 - 20).toFixed(1)}" stroke="#fff" stroke-width="${j % 5 === 0 ? 7 : 3.5}"/>`);
  }
  const park = rnd(x * 31 + y * 17) > 0.72 ? `<rect x="${(rnd(x) * 150).toFixed(0)}" y="${(rnd(y) * 150).toFixed(0)}" width="80" height="60" rx="8" fill="#DDE8D3"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="#EEE8DA"/>${park}${lines.join('')}</svg>`;
}
