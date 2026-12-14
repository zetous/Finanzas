// Almacenamiento: GitHub (repo privado de datos), solo local, o demo.
import { defaultConfig } from './model.js';
import { demoState } from './demo.js';

const LS = 'finanzas.';
const lsGet = (k, d) => { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); return true; } catch { return false; } };

export const settings = {
  get() { return lsGet('settings', { mode: 'demo', owner: '', repo: 'finanzas-datos', token: '', branch: 'main' }); },
  set(s) { lsSet('settings', s); },
};

// ---------- API de GitHub ----------
const b64e = s => { const bytes = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); };
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), c => c.charCodeAt(0)));

export class GitHub {
  constructor({ owner, repo, token, branch = 'main' }) { Object.assign(this, { owner, repo, token, branch }); }
  async req(path, opts = {}) {
    const res = await fetch(`https://api.github.com/repos/${this.owner}/${this.repo}${path}`, {
      ...opts,
      headers: { Authorization: `Bearer ${this.token}`, Accept: opts.accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
      cache: 'no-store',
    });
    return res;
  }
  async ping() { const r = await this.req(''); if (!r.ok) throw new Error(r.status === 404 ? 'No encuentro el repo (revisa nombre y permisos del token)' : `GitHub respondió ${r.status}`); return r.json(); }
  async get(path) {
    const r = await this.req(`/contents/${path}?ref=${this.branch}`);
    if (r.status === 404) return { sha: null, data: null };
    if (!r.ok) throw new Error(`Error ${r.status} leyendo ${path}`);
    const j = await r.json();
    if (Array.isArray(j)) return { sha: null, data: j };
    let text;
    if (j.encoding === 'base64' && j.content) text = b64d(j.content);
    else { const raw = await this.req(`/contents/${path}?ref=${this.branch}`, { accept: 'application/vnd.github.raw+json' }); text = await raw.text(); }
    return { sha: j.sha, data: JSON.parse(text) };
  }
  async put(path, data, sha, message) {
    const body = { message: message || `app: actualiza ${path}`, content: b64e(JSON.stringify(data, null, 1)), branch: this.branch };
    if (sha) body.sha = sha;
    const r = await this.req(`/contents/${path}`, { method: 'PUT', body: JSON.stringify(body) });
    if (r.status === 409 || r.status === 422) { const e = new Error('conflict'); e.conflict = true; throw e; }
    if (!r.ok) throw new Error(`Error ${r.status} guardando ${path}`);
    return (await r.json()).content.sha;
  }
  async list(dir) { const r = await this.get(dir); return Array.isArray(r.data) ? r.data : []; }
  async dispatch(workflow, inputs) {
    const r = await this.req(`/actions/workflows/${workflow}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: this.branch, inputs }) });
    if (!r.ok) throw new Error(`No pude lanzar ${workflow} (${r.status}). ¿El token tiene permiso de Actions?`);
  }
  async lastRuns(workflow) {
    const r = await this.req(`/actions/workflows/${workflow}/runs?per_page=1`);
    return r.ok ? (await r.json()).workflow_runs : [];
  }
}

// ---------- carga y guardado ----------
const PATHS = { config: 'data/config.json', user: 'data/user.json', historico: 'data/historico.json', estado: 'data/bank/estado.json', bancos: 'data/bancos.json' };

export class Store {
  constructor() { this.s = settings.get(); this.shas = {}; this.state = null; this.listeners = new Set(); this.saving = Promise.resolve(); }
  get mode() { return this.s.mode; }
  gh() { return new GitHub(this.s); }
  onChange(fn) { this.listeners.add(fn); }
  emit() { for (const fn of this.listeners) fn(this.state); }

  async load({ fresh = false } = {}) {
    if (this.s.mode === 'demo') { this.state = demoState(); return this.state; }
    if (this.s.mode === 'local') {
      this.state = {
        cfg: lsGet('local.config', null) || defaultConfig(),
        user: lsGet('local.user', { manual: [], overrides: {} }),
        historico: lsGet('local.historico', []), bank: [], inbox: [], estado: null, bancos: [],
      };
      return this.state;
    }
    // GitHub: primero la caché para arrancar al instante
    const cache = lsGet('cache', null);
    if (cache && !fresh && !this.state) { this.state = cache; this.shas = cache._shas || {}; this.stale = true; }
    const gh = this.gh();
    const [config, user, historico, estado, bancos, bankDir, inboxDir, pendingDir] = await Promise.all([
      gh.get(PATHS.config), gh.get(PATHS.user), gh.get(PATHS.historico).then(r => r.data ? r : gh.get('historico.json')), gh.get(PATHS.estado), gh.get(PATHS.bancos),
      gh.list('data/bank'), gh.list('data/inbox'), gh.list('data/inbox/pending'),
    ]);
    const yearFiles = d => d.filter(f => /^\d{4}\.json$/.test(f.name)).map(f => f.path);
    const [bankYears, inboxYears, pend] = await Promise.all([
      Promise.all(yearFiles(bankDir).map(p => gh.get(p).then(r => r.data?.movimientos || []))),
      Promise.all(yearFiles(inboxDir).map(p => gh.get(p).then(r => r.data?.movimientos || []))),
      Promise.all(pendingDir.filter(f => f.name.endsWith('.json')).slice(0, 60).map(f => gh.get(f.path).then(r => r.data))),
    ]);
    this.shas = { config: config.sha, user: user.sha };
    const cfg = { ...defaultConfig(), ...(config.data || {}) };
    this.state = {
      cfg, user: user.data || { manual: [], overrides: {} },
      historico: historico.data?.movimientos || [],
      bank: bankYears.flat(), inbox: [...inboxYears.flat(), ...pend.filter(Boolean)],
      estado: estado.data, bancos: bancos.data || [],
    };
    this.stale = false;
    lsSet('cache', { ...this.state, _shas: this.shas }) || lsSet('cache', null);
    if (!config.sha) this.saveConfig();
    return this.state;
  }

  saveConfig() { return this.#save('config'); }
  saveUser() { return this.#save('user'); }

  #save(which) {
    const st = this.state;
    if (this.s.mode === 'demo') { this.emit(); return Promise.resolve(); }
    if (this.s.mode === 'local') { lsSet(`local.${which}`, which === 'config' ? st.cfg : st.user); this.emit(); return Promise.resolve(); }
    lsSet('cache', { ...st, _shas: this.shas });
    this.emit();
    this.saving = this.saving.then(() => this.#push(which)).catch(e => { this.error = e.message; this.emit(); });
    return this.saving;
  }

  async #push(which, tries = 0) {
    const gh = this.gh();
    const path = PATHS[which];
    const data = which === 'config' ? this.state.cfg : this.state.user;
    try {
      this.shas[which] = await gh.put(path, data, this.shas[which]);
      this.error = null; lsSet('cache', { ...this.state, _shas: this.shas }); this.emit();
    } catch (e) {
      if (!e.conflict || tries > 2) throw e;
      // Otro dispositivo guardó antes: fusionamos y reintentamos
      const remote = await gh.get(path);
      this.shas[which] = remote.sha;
      if (which === 'user' && remote.data) this.state.user = mergeUser(remote.data, this.state.user);
      return this.#push(which, tries + 1);
    }
  }

  // helpers de edición
  upsertManual(tx) {
    const u = this.state.user; u.manual = u.manual || [];
    tx.upd = Date.now();
    const i = u.manual.findIndex(t => t.id === tx.id);
    if (i >= 0) u.manual[i] = tx; else u.manual.push(tx);
    return this.saveUser();
  }
  override(id, patch) {
    const u = this.state.user; u.overrides = u.overrides || {};
    u.overrides[id] = { ...(u.overrides[id] || {}), ...patch, upd: Date.now() };
    return this.saveUser();
  }
  upsertDebt(d) {
    const u = this.state.user; u.deudas = u.deudas || [];
    d.upd = Date.now();
    const i = u.deudas.findIndex(x => x.id === d.id);
    if (i >= 0) u.deudas[i] = { ...u.deudas[i], ...d }; else u.deudas.push(d);
    return this.saveUser();
  }
  debtState(id, patch) {
    const u = this.state.user; u.deudasEstado = u.deudasEstado || {};
    u.deudasEstado[id] = patch ? { ...patch, upd: Date.now() } : { cobrado: false, txId: null, upd: Date.now() };
    return this.saveUser();
  }
  deleteTx(tx) {
    const u = this.state.user;
    const m = (u.manual || []).find(t => t.id === tx.id);
    if (m) { m.deleted = true; m.upd = Date.now(); }
    else { u.overrides = u.overrides || {}; u.overrides[tx.id] = { deleted: true, upd: Date.now() }; }
    return this.saveUser();
  }
}

export function mergeUser(a, b) {
  const byId = new Map();
  for (const t of [...(a.manual || []), ...(b.manual || [])]) { const p = byId.get(t.id); if (!p || (t.upd || 0) >= (p.upd || 0)) byId.set(t.id, t); }
  const ov = { ...(a.overrides || {}) };
  for (const [k, v] of Object.entries(b.overrides || {})) if (!ov[k] || (v.upd || 0) >= (ov[k].upd || 0)) ov[k] = v;
  const debts = new Map();
  for (const d of [...(a.deudas || []), ...(b.deudas || [])]) { const p = debts.get(d.id); if (!p || (d.upd || 0) >= (p.upd || 0)) debts.set(d.id, d); }
  const est = { ...(a.deudasEstado || {}) };
  for (const [k, v] of Object.entries(b.deudasEstado || {})) if (!est[k] || (v.upd || 0) >= (est[k].upd || 0)) est[k] = v;
  return { manual: [...byId.values()], overrides: ov, deudas: [...debts.values()], deudasEstado: est };
}

export function exportLocalBackup(state) {
  return { exportado: new Date().toISOString(), config: state.cfg, user: state.user, historico: state.historico };
}
export function importLocal(kind, data) {
  if (kind === 'historico') lsSet('local.historico', data.movimientos || data);
  if (kind === 'backup') { lsSet('local.config', data.config); lsSet('local.user', data.user); if (data.historico) lsSet('local.historico', data.historico); }
}
