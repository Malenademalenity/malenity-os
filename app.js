/* Malenity OS · aplicación
   Una sola página: lee y guarda en Supabase (o en modo prueba, en este navegador). */
(function () {
'use strict';

const TZ = 'America/Argentina/Buenos_Aires';
const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js';
const BLOQUES = ['Mañana', 'Tarde', 'Noche', 'En la semana'];
const MAX_ROCAS = 5, MAX_ROJOS = 3;

/* =================== Utilidades =================== */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoyISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const fechaUTC = (iso) => new Date(iso + 'T12:00:00Z');
const sumarDias = (iso, n) => { const d = fechaUTC(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diaSemana = (iso) => fechaUTC(iso).getUTCDay(); // 0 domingo
const lunesDe = (iso) => sumarDias(iso, -((diaSemana(iso) + 6) % 7));
const fmt = (iso, o) => iso ? new Intl.DateTimeFormat('es-AR', Object.assign({ timeZone: 'UTC' }, o)).format(fechaUTC(iso)) : '';
const fmtCorta = (iso) => fmt(iso, { weekday: 'short', day: 'numeric', month: 'short' });
const fmtDia = (iso) => fmt(iso, { day: 'numeric', month: 'short' });
const fmtLarga = (iso) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long' });
const fmtFechaAnio = (iso) => fmt(iso, { day: 'numeric', month: 'short', year: 'numeric' });
const fmtHora = (ts) => new Intl.DateTimeFormat('es-AR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
const fmtSemana = (lun) => fmtDia(lun) + ' al ' + fmtDia(sumarDias(lun, 6));
const trimestreDe = (iso) => iso.slice(0, 4) + '-T' + (Math.floor((+iso.slice(5, 7) - 1) / 3) + 1);
function rangoTrimestre(q) {
  const m = /^(\d{4})-T([1-4])$/.exec(q || ''); if (!m) return [null, null];
  const y = +m[1], t = +m[2], mi = (t - 1) * 3 + 1;
  const ini = `${y}-${String(mi).padStart(2, '0')}-01`;
  const fin = sumarDias(t === 4 ? `${y + 1}-01-01` : `${y}-${String(mi + 3).padStart(2, '0')}-01`, -1);
  return [ini, fin];
}
const trimestreSiguiente = (q) => { const [, fin] = rangoTrimestre(q); return trimestreDe(sumarDias(fin, 1)); };
function fmtNum(v, unidad) {
  if (v == null || v === '') return '—';
  const n = Number(v);
  const s = new Intl.NumberFormat('es-AR', { maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
  return unidad === 'USD' ? 'USD ' + s : s;
}
const inicial = (n) => (n || '?').trim().charAt(0).toUpperCase();

const ICON = {
  hoy: '<path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/><circle cx="12" cy="12" r="4"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  rocas: '<path d="M3 20h18L15 8l-4 6-3-3z"/>',
  scorecard: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  tareas: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  ideas: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  vision: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  equipo: '<circle cx="9" cy="8" r="3.5"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M22 21c0-3-1.8-5.6-4.5-6.6"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  registro: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  ventas: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/>',
  postventa: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  asistente: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>',
  enviar: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  flecha: '<path d="M7 17 17 7M8 7h9v9"/>',
  mas: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  lapiz: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
};
const icono = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ''}</svg>`;

const VISTAS = {
  hoy: { t: 'Hoy' },
  asistente: { t: 'Asistente' },
  reset: { t: 'Reset semanal', admin: true },
  rocas: { t: 'Rocas' },
  scorecard: { t: 'Números' },
  ventas: { t: 'Ventas', admin: true },
  postventa: { t: 'Postventa' },
  tareas: { t: 'Tareas' },
  ideas: { t: 'Ideas' },
  vision: { t: 'Visión' },
  equipo: { t: 'Equipo' },
  ajustes: { t: 'Ajustes', admin: true },
  registro: { t: 'Registro', admin: true },
};

/* =================== Estado =================== */
let api = null;
const S = {
  db: null, yoId: null, yo: null, vista: 'hoy', visionAbierta: false, hoja: false,
  ui: { tareas: { estado: 'pendientes', persona: '', area: '', roca: '' }, ideas: { estado: 'espera', area: '' }, rocas: { trimestre: '' }, reset: { paso: 1, semana: null } },
};
const esAdmin = () => !!S.yo && S.yo.rol === 'admin';
const esPostventa = () => !!S.yo && S.yo.rol === 'postventa';
// Qué pestañas ve cada rol. La base de datos también lo hace cumplir.
function puedeVer(k) {
  const v = VISTAS[k]; if (!v || !S.yo) return false;
  if (esPostventa()) return k === 'postventa';
  if (k === 'postventa') return esAdmin();
  return !v.admin || esAdmin();
}
const vePlata = () => !!S.yo && (S.yo.rol === 'admin' || S.yo.ve_plata);
const persona = (id) => S.db.personas.find(p => p.id === id);
const area = (id) => S.db.areas.find(a => a.id === id);
const roca = (id) => S.db.rocas.find(r => r.id === id);
const metrica = (id) => S.db.metricas.find(m => m.id === id);
const porOrden = (a, b) => (a.orden || 0) - (b.orden || 0);
const personasActivas = () => S.db.personas.filter(p => p.estado !== 'inactiva').sort(porOrden);
const areasActivas = () => S.db.areas.filter(a => a.activa !== false).sort(porOrden);
const rocasActivas = () => S.db.rocas.filter(r => r.estado === 'activa').sort(porOrden);
const puedeMarcar = (r) => esAdmin() || (S.yo && r.responsable_id === S.yo.id);
const puedeCargar = (m) => esAdmin() || (S.yo && m.responsable_id === S.yo.id);
const valorDe = (mId, sem) => S.db.valores.find(v => v.metrica_id === mId && v.semana === sem);
const marcaDe = (rId, sem) => S.db.roca_semanas.find(s => s.roca_id === rId && s.semana === sem);
const rojosDe = (rId) => S.db.roca_semanas.filter(s => s.roca_id === rId && s.color === 'rojo').length;
function semanaReset() { const h = hoyISO(); return diaSemana(h) === 0 ? lunesDe(h) : sumarDias(lunesDe(h), -7); }

/* =================== Datos (Supabase) =================== */
function crearSupabase(cfg) {
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const TABLAS = ['personas', 'areas', 'vision', 'ideas', 'rocas', 'roca_semanas', 'metricas', 'valores', 'fondos', 'tareas'];
  return {
    modo: 'supabase', sb,
    async sesion() { const { data } = await sb.auth.getSession(); return data.session ? data.session.user : null; },
    async vincular() { return ok(await sb.rpc('vincular_usuario')); },
    async salir() { await sb.auth.signOut(); },
    async cargar() {
      const res = await Promise.all(TABLAS.map(t => sb.from(t).select('*').limit(10000)));
      const out = {}; TABLAS.forEach((t, i) => out[t] = ok(res[i]) || []);
      // Fase 2: solo la admin (o quien ve la plata) recibe filas; al resto la base le devuelve vacío.
      const [rep, cfg, cer] = await Promise.all([
        sb.from('reportes_diarios').select('*').order('fecha', { ascending: false }).limit(7),
        sb.from('config_analista').select('*'),
        sb.from('cerebro').select('*'),
      ]);
      const ven = await sb.from('ventas').select('order_id,order_number,estado,prueba,creada_en,aprobada_en,total,moneda,pais,producto,es_post_compra,utm_campaign,utm_id,tienda,actualizado_en').order('actualizado_en', { ascending: false }).limit(1500);
      out.ventas = ven.error ? null : ven.data;
      const [pvc, pvv, pvp, pvk] = await Promise.all([
        sb.from('postventa_contactos').select('*').order('creado_en', { ascending: true }).limit(20000),
        sb.from('postventa_ventas').select('*').order('creado_en', { ascending: false }).limit(20000),
        sb.from('postventa_pagos').select('*').limit(20000),
        sb.from('postventa_config').select('*'),
      ]);
      out.postventa_contactos = pvc.error ? null : pvc.data;
      out.postventa_ventas = pvv.error ? [] : pvv.data;
      out.postventa_pagos = pvp.error ? [] : pvp.data;
      out.postventa_config = pvk.error ? [] : pvk.data;
      out.reportes_diarios = rep.error ? [] : rep.data; out.config_analista = cfg.error ? [] : cfg.data; out.cerebro = cer.error ? [] : cer.data;
      return out;
    },
    async insertar(t, f) { return ok(await sb.from(t).insert(f).select().single()); },
    async actualizar(t, id, c) { return ok(await sb.from(t).update(c).eq('id', id).select().maybeSingle()); },
    async guardarFila(t, fila) { return ok(await sb.from(t).upsert(fila).select().single()); },
    async insertarVarios(t, filas, conflicto) { return ok(await sb.from(t).upsert(filas, { onConflict: conflicto, ignoreDuplicates: true }).select()); },
    async rpc(nombre, args) { return ok(await sb.rpc(nombre, args || {})); },
    async borrar(t, id) { ok(await sb.from(t).delete().eq('id', id)); },
    async guardarSemana(t, f) {
      const k = t === 'valores' ? 'metrica_id' : 'roca_id';
      return { fila: ok(await sb.from(t).upsert(f, { onConflict: k + ',semana' }).select().single()) };
    },
    async borrarSemana(t, f) {
      const k = t === 'valores' ? 'metrica_id' : 'roca_id';
      ok(await sb.from(t).delete().eq(k, f[k]).eq('semana', f.semana));
    },
    async registro() { return ok(await sb.from('registro').select('*').order('cuando', { ascending: false }).limit(200)); },
  };
}

async function refrescar() {
  const db = await api.cargar();
  if (!db) { S.yo = null; return; }
  S.db = db;
  S.yo = db.personas.find(p => p.id === S.yoId) || null;
}

async function hacer(fn, okMsg) {
  try { const r = await fn(); await refrescar(); render(); if (okMsg) toast(okMsg); return r; }
  catch (e) { console.error(e); toast('No se pudo guardar: ' + (e.message || e)); return null; }
}

/* =================== UI: piezas =================== */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('ver'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('ver'), 3200); }

const chipArea = (id) => { const a = area(id); return a ? `<span class="chip"><span class="punto" style="background:${esc(a.color)}"></span>${esc(a.nombre)}</span>` : ''; };
const chipPersona = (id) => { const p = persona(id); return p ? `<span class="chip">👤 ${esc(p.nombre)}</span>` : '<span class="chip warn">Sin responsable</span>'; };
const chipRoca = (id) => { const r = roca(id); return r ? `<span class="chip roca" title="Roca">⛰ ${esc(r.titulo)}</span>` : ''; };

function tareaHTML(t, o = {}) {
  const atrasada = !t.hecha && t.fecha && t.fecha < hoyISO();
  return `<div class="tarea ${t.hecha ? 'hecha' : ''}">
    <button class="check ${t.hecha ? 'si' : ''}" data-act="tildar" data-id="${t.id}" aria-label="${t.hecha ? 'Marcar como pendiente' : 'Marcar como hecha'}">${t.hecha ? icono('check') : ''}</button>
    <div class="tarea-cuerpo">
      <div class="tarea-titulo">${esc(t.titulo)}</div>
      ${t.origen === 'automatica' ? `<div class="tarea-detalle"><b>Regla:</b> ${esc(t.regla || '')}${t.disparador ? ` · <b>Número:</b> ${esc(t.disparador)}` : ''}</div>` : ''}
      ${t.detalle && o.detalle !== false ? `<div class="tarea-detalle">${esc(t.detalle)}</div>` : ''}
      <div class="tarea-meta">
        ${t.origen === 'automatica' ? '<span class="chip auto">⚡ Automática</span>' : ''}
        ${t.fecha && o.fecha !== false ? `<span class="chip ${atrasada ? 'bad' : ''}">${atrasada ? 'Atrasada · ' : ''}${esc(fmtCorta(t.fecha))}</span>` : ''}
        ${t.bloque && o.bloque !== false ? `<span class="chip">${esc(t.bloque)}</span>` : ''}
        ${o.area !== false ? chipArea(t.area_id) : ''}
        ${chipRoca(t.roca_id)}
        ${o.persona ? chipPersona(t.responsable_id) : ''}
      </div>
    </div>
    ${esAdmin() ? `<button class="editar" data-act="editarTarea" data-id="${t.id}" aria-label="Editar tarea">${icono('lapiz').replace('<svg', '<svg width="18" height="18"')}</button>` : ''}
  </div>`;
}
const listaTareas = (ts, o) => ts.length ? `<div class="card">${ts.map(t => tareaHTML(t, o)).join('')}</div>` : `<div class="vacio">${esc((o && o.vacio) || 'Nada por acá.')}</div>`;
const ordenTareas = (a, b) => (a.fecha || '9999') < (b.fecha || '9999') ? -1 : (a.fecha || '9999') > (b.fecha || '9999') ? 1 : BLOQUES.indexOf(a.bloque) - BLOQUES.indexOf(b.bloque);

function semanasRoca(r) {
  const [qi, qf] = rangoTrimestre(r.trimestre);
  const ini = r.inicio || qi, fin = r.deadline || qf;
  if (!ini || !fin) return [];
  let s = [5, 6, 0].includes(diaSemana(ini)) ? sumarDias(lunesDe(ini), 7) : lunesDe(ini);
  const out = []; while (s <= fin && out.length < 30) { out.push(s); s = sumarDias(s, 7); }
  return out;
}
function semaforoHTML(r) {
  const actual = lunesDe(hoyISO());
  const sems = semanasRoca(r);
  const extra = S.db.roca_semanas.filter(x => x.roca_id === r.id && !sems.includes(x.semana)).map(x => x.semana);
  return `<div class="semaforo">${[...extra.sort(), ...sems].map((s, i) => {
    const m = marcaDe(r.id, s);
    const tit = `Semana del ${fmtSemana(s)}${m ? ': ' + m.color + (m.nota ? ' — ' + m.nota : '') : ''}`;
    const tag = puedeMarcar(r) ? 'button' : 'span';
    return `<${tag} class="dot ${m ? m.color : ''} ${s === actual ? 'actual' : ''}" title="${esc(tit)}" ${tag === 'button' ? `data-act="marcarRoca" data-id="${r.id}" data-semana="${s}"` : ''}>${i + 1}</${tag}>`;
  }).join('')}</div>`;
}
function rojosHTML(r) {
  const n = rojosDe(r.id);
  const cls = n >= MAX_ROJOS ? 'bad' : n > 0 ? 'warn' : 'ok';
  const txt = n >= MAX_ROJOS ? `${n} rojos · el próximo la devuelve a Ideas` : `${n} de ${MAX_ROJOS} rojos tolerados`;
  return `<span class="chip ${cls}">${txt}</span>`;
}

/* =================== Vistas =================== */
function textoConNegritas(t) {
  return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}
function reporteHTML() {
  if (!vePlata() || !(S.db.reportes_diarios || []).length) return '';
  const h = hoyISO();
  const r = S.db.reportes_diarios.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0];
  if (!r || r.fecha < sumarDias(h, -2)) return '';
  const esHoy = r.fecha === h;
  const abierto = S.ui.reporteAbierto;
  return `<div class="card reporte" style="margin-top:8px;border-color:var(--gold)">
    <div class="fila entre"><div class="grupo-titulo" style="margin:0">Consejo del día${esHoy ? '' : ' · ' + esc(fmtCorta(r.fecha))}</div>
    ${r.estado === 'ok' ? '' : `<span class="chip ${r.estado === 'error' ? 'bad' : 'warn'}">${r.estado === 'error' ? 'Sin datos de Meta' : 'Sin IA: solo números'}</span>`}</div>
    ${r.texto ? `<div class="consejo" style="margin-top:8px;font-size:15px">${textoConNegritas(r.texto)}</div>` : ''}
    ${r.texto ? `<button class="link" style="margin-top:10px" data-act="toggleReporte">${abierto ? 'Ocultar los números' : 'Ver los números'}</button>` : ''}
    ${abierto || !r.texto ? `<div class="tarea-detalle" style="margin-top:8px;font-size:13px">${esc(r.resumen || '')}</div>` : ''}
  </div>`;
}

/* ---------- Frase del día (autores de negocios; traducciones al español) ---------- */
const FRASES = [
  ['No subís al nivel de tus metas: caés al nivel de tus sistemas.', 'James Clear', 'Hábitos atómicos'],
  ['Cada acción que hacés es un voto por la persona que querés llegar a ser.', 'James Clear', 'Hábitos atómicos'],
  ['Lo bueno es enemigo de lo excelente.', 'Jim Collins', 'Empresas que sobresalen'],
  ['¿Cuál es la única cosa que puedo hacer que haga todo lo demás más fácil o innecesario?', 'Gary Keller', 'Solo una cosa'],
  ['Si no priorizás tu vida, otro lo va a hacer por vos.', 'Greg McKeown', 'Esencialismo'],
  ['La clave no es priorizar lo que está en tu agenda, sino agendar tus prioridades.', 'Stephen Covey', ''],
  ['La gente no compra lo que hacés; compra por qué lo hacés.', 'Simon Sinek', 'Empieza con el porqué'],
  ['Hacé ofertas tan buenas que la gente se sienta tonta diciendo que no.', 'Alex Hormozi', '$100M Offers'],
  ['Estar ocupado es una forma de pereza: pensar poco y actuar sin elegir.', 'Tim Ferriss', 'La semana laboral de 4 horas'],
  ['Si no te da vergüenza la primera versión de tu producto, lanzaste demasiado tarde.', 'Reid Hoffman', ''],
  ['La única forma de ganar es aprender más rápido que los demás.', 'Eric Ries', 'El método Lean Startup'],
  ['Precio es lo que pagás. Valor es lo que recibís.', 'Warren Buffett', ''],
  ['Alguien está sentado a la sombra hoy porque otra persona plantó un árbol hace mucho tiempo.', 'Warren Buffett', ''],
  ['Somos tercos con la visión y flexibles con los detalles.', 'Jeff Bezos', ''],
  ['Dolor + reflexión = progreso.', 'Ray Dalio', 'Principios'],
  ['Los cobardes nunca empezaron y los débiles quedaron en el camino. Quedamos nosotros.', 'Phil Knight', 'Nunca te pares'],
  ['Todo tiene solución.', 'Marie Forleo', 'Everything Is Figureoutable'],
  ['No te dejes intimidar por lo que no sabés.', 'Sara Blakely', ''],
  ['Mantenete hambrienta, mantenete alocada.', 'Steve Jobs', 'Discurso en Stanford, 2005'],
  ['La disciplina es el puente entre las metas y los logros.', 'Jim Rohn', ''],
  ['No hay nada tan inútil como hacer con eficiencia algo que no debería hacerse.', 'Peter Drucker', ''],
  ['Tener claro lo que importa te da claridad sobre lo que no.', 'Cal Newport', 'Enfócate'],
];
function fraseDelDia() {
  const h = hoyISO(); const inicio = h.slice(0, 4) + '-01-01';
  const dia = Math.round((fechaUTC(h) - fechaUTC(inicio)) / 864e5);
  return FRASES[(dia + (S.ui.fraseOffset || 0)) % FRASES.length];
}
const TILES = ['t-peach', 't-lime', 't-lav', 't-cream', 't-mint'];
const tileDeArea = (id) => TILES[Math.max(0, areasActivas().findIndex(a => a.id === id)) % TILES.length];
function avanceRoca(r) {
  const ts = S.db.tareas.filter(t => t.roca_id === r.id);
  return ts.length ? Math.round(ts.filter(t => t.hecha).length / ts.length * 100) : 0;
}
function calendarioHTML(mias) {
  const h = hoyISO();
  const mes = S.ui.calMes || h.slice(0, 7);
  const primero = mes + '-01';
  const inicio = lunesDe(primero);
  const conTareas = new Set(mias.filter(t => !t.hecha && t.fecha).map(t => t.fecha));
  const dias = []; for (let i = 0; i < 42; i++) dias.push(sumarDias(inicio, i));
  const ultimaFila = dias.slice(35).every(d => d.slice(0, 7) !== mes) ? 35 : 42;
  const sel = S.ui.calDia;
  const delDia = sel ? mias.filter(t => t.fecha === sel).sort(ordenTareas) : [];
  return `<div class="card">
    <div class="cal-cab"><button data-act="calMes" data-d="-1" aria-label="Mes anterior">‹</button><b>${esc(fmt(primero, { month: 'long', year: 'numeric' }).replace(' de ', ' '))}</b><button data-act="calMes" data-d="1" aria-label="Mes siguiente">›</button></div>
    <div class="cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => `<div class="dia-nom">${d}</div>`).join('')}
    ${dias.slice(0, ultimaFila).map(d => `<button class="${d.slice(0, 7) !== mes ? 'fuera' : ''} ${d === h ? 'hoy' : ''} ${d === sel ? 'sel' : ''} ${conTareas.has(d) ? 'con' : ''}" data-act="calDia" data-f="${d}" aria-label="${esc(fmtLarga(d))}">${+d.slice(8)}</button>`).join('')}</div>
    ${sel ? `<div class="grupo-titulo" style="margin-top:14px">${esc(fmtLarga(sel))}</div>
      ${delDia.length ? delDia.map(t => `<div class="fila" style="padding:5px 0;flex-wrap:nowrap"><span class="chip ${t.hecha ? 'ok' : t.fecha < h ? 'bad' : ''}">${t.hecha ? 'Hecha' : esc(t.bloque || 'Sin bloque')}</span><span class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.titulo)}</span></div>`).join('') : '<div class="small muted">Nada para ese día.</div>'}
      ${esAdmin() ? `<button class="btn chico" style="margin-top:8px" data-act="nuevaTarea" data-fecha="${sel}">+ Tarea para ese día</button>` : ''}` : ''}
  </div>`;
}

function vistaHoy() {
  const h = hoyISO(), yo = S.yo;
  const mias = S.db.tareas.filter(t => t.responsable_id === yo.id);
  const atrasadas = mias.filter(t => !t.hecha && t.fecha && t.fecha < h).sort(ordenTareas);
  const deHoy = mias.filter(t => t.fecha === h).sort(ordenTareas);
  const finSemana = sumarDias(h, 7);
  const proximas = mias.filter(t => !t.hecha && t.fecha && t.fecha > h && t.fecha <= finSemana).sort(ordenTareas);
  const sinFecha = mias.filter(t => !t.hecha && !t.fecha);
  const hechasHoy = deHoy.filter(t => t.hecha).length;
  const misRocas = new Set(mias.filter(t => !t.hecha && t.roca_id).map(t => t.roca_id));
  rocasActivas().filter(r => r.responsable_id === yo.id).forEach(r => misRocas.add(r.id));
  const rocasHoy = [...misRocas].map(roca).filter(r => r && r.estado === 'activa');
  const dow = diaSemana(h);
  const semR = semanaReset();
  const resetPendiente = esAdmin() && (dow === 0 || dow === 1) && rocasActivas().some(r => !marcaDe(r.id, semR));
  const v = S.db.vision[0] || {};
  const [fTexto, fAutor, fObra] = fraseDelDia();

  const porBloque = BLOQUES.concat(['']).map(b => {
    const ts = deHoy.filter(t => (t.bloque || '') === b);
    return ts.length ? `<div class="grupo-titulo">${esc(b || 'Sin bloque')}</div>${listaTareas(ts, { bloque: false, fecha: false })}` : '';
  }).join('');

  return `
  <div class="cabecera"><div><h1>¡Hola de nuevo, ${esc(yo.nombre.split(' ')[0])}! 👋</h1><p class="muted">${esc(fmtLarga(h))}${deHoy.length ? ` · ${hechasHoy} de ${deHoy.length} tareas de hoy hechas` : ''}</p></div>
  ${esAdmin() ? '<button class="btn pri" data-act="nuevaTarea" data-fecha="hoy">+ Tarea</button>' : ''}</div>
  <div class="hoy-grid">
    <div class="hoy-main">
      ${reporteHTML()}
      ${resetPendiente ? `<div class="aviso" style="margin-top:14px"><span><b>Toca el reset semanal.</b> Cargá los números y marcá las rocas de la semana del ${esc(fmtSemana(semR))}.</span><button class="btn chico pri" data-ir="reset">Empezar</button></div>` : ''}
      ${atrasadas.length ? `<div class="seccion"><h2 style="color:var(--bad)">Atrasadas (${atrasadas.length})</h2></div>${listaTareas(atrasadas)}` : ''}
      <div class="seccion"><h2>Hoy</h2></div>
      ${deHoy.length ? porBloque : '<div class="vacio">No tenés tareas para hoy. Un paso chico también cuenta.</div>'}
      ${rocasHoy.length ? `<div class="seccion"><h2>Tus rocas del trimestre</h2><button class="link" data-ir="rocas">Ver todas</button></div>
        <div class="card rocas-lista">${rocasHoy.map(r => { const p = avanceRoca(r); const rojos = rojosDe(r.id); return `<div class="item">
          <div class="tile ${tileDeArea(r.area_id)}">${icono('rocas')}</div>
          <div class="info"><b>${esc(r.titulo)}</b><span class="small muted">${esc((area(r.area_id) || {}).nombre || '')} · ${rojos ? `<span style="color:var(--bad)">${rojos} de ${MAX_ROJOS} rojos</span>` : 'sin rojos'}</span></div>
          <div class="anillo" style="--p:${p}" title="${p}% de sus tareas hechas"><span>${p}%</span></div></div>`; }).join('')}</div>` : ''}
      ${sinFecha.length ? `<div class="seccion"><h2>Pendientes sin fecha</h2></div>${listaTareas(sinFecha)}` : ''}
    </div>
    <aside class="hoy-lateral">
      <div class="frase"><div class="tag">Frase del día</div><q>${esc(fTexto)}</q><div class="autor">— ${esc(fAutor)}${fObra ? ', <i>' + esc(fObra) + '</i>' : ''}</div>
        <button class="btn chico pri" data-act="otraFrase">Otra frase</button></div>
      ${calendarioHTML(mias)}
      <div class="card"><div class="fila entre"><h3>Próximos 7 días</h3>${esAdmin() ? '<button class="btn chico pri" data-act="nuevaTarea" aria-label="Nueva tarea">+</button>' : ''}</div>
        ${proximas.length ? `<div class="rocas-lista">${proximas.slice(0, 6).map(t => `<div class="item"><div class="tile ${tileDeArea(t.area_id)}">${icono(t.origen === 'automatica' ? 'scorecard' : 'tareas')}</div>
          <div class="info"><b>${esc(t.titulo)}</b><span class="small muted">${esc(fmtCorta(t.fecha))}${t.bloque ? ' · ' + esc(t.bloque) : ''}</span></div></div>`).join('')}</div>${proximas.length > 6 ? `<button class="link" data-ir="tareas">Ver ${proximas.length - 6} más</button>` : ''}` : '<p class="small muted" style="margin:10px 0 0">Nada programado. Planificalo en el reset.</p>'}
      </div>
      ${v.mindset ? `<p class="muted small" style="text-align:center;margin:0;font-style:italic">“${esc(v.mindset)}”</p>` : ''}
    </aside>
  </div>`;
}

function vistaRocas() {
  const qs = new Set(S.db.rocas.map(r => r.trimestre)); const qAct = trimestreDe(hoyISO());
  qs.add(qAct); qs.add(trimestreSiguiente(qAct));
  let q = S.ui.rocas.trimestre;
  if (!q) { const conActivas = [...new Set(rocasActivas().map(r => r.trimestre))].sort().filter(x => x >= qAct); q = conActivas[0] || qAct; S.ui.rocas.trimestre = q; }
  const delQ = S.db.rocas.filter(r => r.trimestre === q).sort(porOrden);
  const activas = delQ.filter(r => r.estado === 'activa'), otras = delQ.filter(r => r.estado !== 'activa');
  const [qi, qf] = rangoTrimestre(q);
  const ESTADOS = { cumplida: ['ok', 'Cumplida'], devuelta: ['bad', 'Volvió a Ideas'], cancelada: ['', 'Cancelada'] };
  const card = (r) => {
    const ts = S.db.tareas.filter(t => t.roca_id === r.id); const hechas = ts.filter(t => t.hecha).length;
    return `<div class="card roca">
      <div class="fila entre"><div class="fila">${chipArea(r.area_id)}${chipPersona(r.responsable_id)}${r.estado !== 'activa' ? `<span class="chip ${ESTADOS[r.estado][0]}">${ESTADOS[r.estado][1]}</span>` : ''}</div>
      ${esAdmin() ? `<button class="link" data-act="editarRoca" data-id="${r.id}">Editar</button>` : ''}</div>
      <h3 style="margin-top:10px">${esc(r.titulo)}</h3>
      <div class="medida"><b>Se cumple si:</b> ${esc(r.se_cumple_si)}</div>
      <div class="small muted"><b>Deadline:</b> ${esc(fmtFechaAnio(r.deadline || qf))}${r.por_que ? ` · <b>Por qué:</b> ${esc(r.por_que)}` : ''}</div>
      ${semaforoHTML(r)}
      <div class="fila entre" style="margin-top:6px">${rojosHTML(r)}<span class="small muted">${ts.length ? `${hechas} de ${ts.length} tareas hechas` : 'Sin tareas todavía'}</span></div>
      ${r.estado === 'activa' && (puedeMarcar(r) || esAdmin()) ? `<div class="fila" style="margin-top:12px">
        ${puedeMarcar(r) ? `<button class="btn chico" data-act="marcarRoca" data-id="${r.id}" data-semana="${semanaReset()}">Marcar semana</button>` : ''}
        ${esAdmin() ? `<button class="btn chico" data-act="nuevaTarea" data-roca="${r.id}">+ Tarea para esta roca</button>` : ''}</div>` : ''}
    </div>`;
  };
  return `
  <div class="cabecera"><div><h1>Rocas</h1><p class="muted small">Prioridades de 90 días. Un dueño, una medida y el semáforo de cada semana. Al 4.º rojo, la roca vuelve a Ideas.</p></div>
  ${esAdmin() ? '<button class="btn pri" data-act="nuevaRoca">+ Roca</button>' : ''}</div>
  <div class="filtros"><select data-filtro="rocas.trimestre" aria-label="Trimestre">${[...qs].sort().map(x => `<option value="${x}" ${x === q ? 'selected' : ''}>${x.replace('-T', ' · trimestre ')}</option>`).join('')}</select>
  <span class="chip ${activas.length > MAX_ROCAS ? 'bad' : activas.length >= 3 ? 'ok' : 'warn'}" style="align-self:center">${activas.length} activas · entre 3 y ${MAX_ROCAS}</span>
  <span class="small muted" style="align-self:center">${esc(fmtDia(qi))} al ${esc(fmtFechaAnio(qf))}</span></div>
  ${activas.length > MAX_ROCAS ? `<div class="aviso bad" style="margin-bottom:12px">Hay ${activas.length} rocas activas en este trimestre. Con más de ${MAX_ROCAS} cuesta cumplirlas: considerá pasar alguna a Ideas.</div>` : ''}
  ${activas.length ? `<div class="grid g2">${activas.map(card).join('')}</div>` : '<div class="vacio">No hay rocas activas en este trimestre.</div>'}
  ${otras.length ? `<div class="seccion"><h2>Cumplidas, devueltas y canceladas</h2></div><div class="grid g2">${otras.map(card).join('')}</div>` : ''}`;
}

function calcularFondo(f) {
  const vals = S.db.valores.filter(v => v.metrica_id === f.metrica_id);
  const h = hoyISO();
  if (f.calculo === 'suma_anio') return vals.filter(v => v.semana.slice(0, 4) === String(f.anio || h.slice(0, 4))).reduce((s, v) => s + Number(v.valor), 0);
  if (f.calculo === 'suma_mes') return vals.filter(v => v.semana.slice(0, 7) === h.slice(0, 7)).reduce((s, v) => s + Number(v.valor), 0);
  const ult = vals.sort((a, b) => a.semana < b.semana ? 1 : -1)[0]; return ult ? Number(ult.valor) : 0;
}
const CALCULOS = { suma_anio: 'Suma del año', suma_mes: 'Suma del mes', ultimo: 'Último valor' };
function fondosHTML() {
  if (!vePlata() || !S.db.fondos.length) return '';
  return `<div class="seccion"><h2>Fondos</h2>${esAdmin() ? '<button class="btn chico" data-act="nuevoFondo">+ Fondo</button>' : ''}</div>
  <div class="grid g2">${S.db.fondos.slice().sort(porOrden).map(f => {
    const v = calcularFondo(f); const pct = f.meta ? Math.min(100, Math.round(v / f.meta * 100)) : null;
    const m = metrica(f.metrica_id);
    return `<div class="card fondo"><div class="fila entre"><h3>${esc(f.nombre)}</h3>${esAdmin() ? `<button class="link" data-act="editarFondo" data-id="${f.id}">Editar</button>` : ''}</div>
      <div><span class="num">${esc(fmtNum(v, f.unidad))}</span>${f.meta ? ` <span class="muted">de ${esc(fmtNum(f.meta, f.unidad))} · ${pct}%</span>` : ' <span class="muted">· sin meta</span>'}</div>
      ${f.meta ? `<div class="barra ${pct >= 100 ? 'ok' : ''}"><i style="width:${pct}%"></i></div>` : ''}
      <div class="tiny muted">${esc(f.para_que || '')}${m ? ` · ${CALCULOS[f.calculo]} de “${esc(m.nombre)}”${f.calculo === 'suma_anio' ? ' ' + (f.anio || '') : ''}` : ''}</div></div>`;
  }).join('')}</div>`;
}
function colorValor(m, v) {
  if (v == null) return 'vacia';
  if (m.meta == null || m.meta === '') return '';
  return (m.sentido === 'menor' ? Number(v) <= Number(m.meta) : Number(v) >= Number(m.meta)) ? 'verde' : 'rojo';
}
function vistaScorecard() {
  const actual = lunesDe(hoyISO());
  const sems = Array.from({ length: 8 }, (_, i) => sumarDias(actual, -7 * (7 - i)));
  const ms = S.db.metricas.filter(m => m.activa !== false).sort(porOrden);
  return `
  <div class="cabecera"><div><h1>Números</h1><p class="muted small">El scorecard de la semana. Verde si llega a la meta, rojo si no. Tocá una celda para cargar o corregir.</p></div>
  ${esAdmin() ? '<button class="btn pri" data-act="nuevaMetrica">+ Número</button>' : ''}</div>
  ${ms.length ? `<div class="tabla-wrap"><table class="score"><thead><tr><th class="nom">Número</th><th>Meta</th>${sems.map(s => `<th title="Semana del ${esc(fmtSemana(s))}">${esc(fmtDia(s))}</th>`).join('')}</tr></thead><tbody>
  ${ms.map(m => `<tr><td class="nom">${esAdmin() ? `<button class="link" style="text-align:left;color:var(--ink);text-decoration:none;font-size:14px;font-weight:500" data-act="editarMetrica" data-id="${m.id}">${esc(m.nombre)}</button>` : `<b style="font-weight:500">${esc(m.nombre)}</b>`}
      <div class="tarea-meta">${chipPersona(m.responsable_id)}${m.fuente === 'meta_ads' ? '<span class="chip auto">⚡ Meta Ads</span>' : ''}</div></td>
      <td>${esc(m.meta == null ? 'sin meta' : (m.sentido === 'menor' ? '≤ ' : '≥ ') + fmtNum(m.meta, m.unidad))}</td>
      ${sems.map(s => { const v = valorDe(m.id, s); const c = colorValor(m, v && v.valor); const txt = v ? fmtNum(v.valor, m.unidad === 'USD' ? '' : m.unidad).replace(/^—$/, '') : '·';
        return `<td>${puedeCargar(m) ? `<button class="celda ${c}" data-act="cargarValor" data-id="${m.id}" data-semana="${s}">${esc(txt)}${v && v.corregido ? '*' : ''}</button>` : `<span class="celda ${c}">${esc(txt)}</span>`}</td>`; }).join('')}</tr>`).join('')}
  </tbody></table></div><p class="tiny muted" style="margin-top:6px">Cada columna es una semana (de lunes a domingo). * = número de Meta corregido a mano. Los montos están en USD.</p>`
  : '<div class="vacio">No tenés números asignados para ver.</div>'}
  ${fondosHTML()}`;
}

function vistaTareas() {
  const f = S.ui.tareas;
  let ts = S.db.tareas.slice();
  if (f.persona) ts = ts.filter(t => t.responsable_id === f.persona);
  if (f.area) ts = ts.filter(t => t.area_id === f.area);
  if (f.roca) ts = ts.filter(t => t.roca_id === f.roca);
  const sinTildes = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (f.texto) { const q = sinTildes(f.texto); ts = ts.filter(t => sinTildes(t.titulo + ' ' + (t.detalle || '')).includes(q)); }
  if (f.estado === 'pendientes') ts = ts.filter(t => !t.hecha);
  if (f.estado === 'hechas') ts = ts.filter(t => t.hecha);
  ts.sort(ordenTareas);
  const grupos = areasActivas().map(a => ({ a, ts: ts.filter(t => t.area_id === a.id) })).concat([{ a: null, ts: ts.filter(t => !area(t.area_id)) }]).filter(g => g.ts.length);
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`;
  return `
  <div class="cabecera"><div><h1>Tareas</h1><p class="muted small">${esAdmin() ? 'Todas las tareas, ordenadas por negocio.' : 'Tus tareas, ordenadas por negocio.'}</p></div>
  ${esAdmin() ? '<button class="btn pri" data-act="nuevaTarea">+ Tarea</button>' : ''}</div>
  ${f.texto ? `<div class="aviso info" style="margin-bottom:12px"><span>Buscando <b>“${esc(f.texto)}”</b>: ${ts.length} ${ts.length === 1 ? 'tarea' : 'tareas'}</span><button class="btn chico" data-act="limpiarBusqueda">Limpiar</button></div>` : ''}
  <div class="filtros">
    <select data-filtro="tareas.estado" aria-label="Estado">${opt('pendientes', 'Pendientes', f.estado)}${opt('hechas', 'Hechas', f.estado)}${opt('todas', 'Todas', f.estado)}</select>
    ${esAdmin() ? `<select data-filtro="tareas.persona" aria-label="Persona">${opt('', 'Todas las personas', f.persona)}${personasActivas().map(p => opt(p.id, p.nombre, f.persona)).join('')}</select>` : ''}
    <select data-filtro="tareas.area" aria-label="Área">${opt('', 'Todos los negocios', f.area)}${areasActivas().map(a => opt(a.id, a.nombre, f.area)).join('')}</select>
    <select data-filtro="tareas.roca" aria-label="Roca">${opt('', 'Todas las rocas', f.roca)}${rocasActivas().map(r => opt(r.id, r.titulo, f.roca)).join('')}</select>
  </div>
  ${grupos.length ? grupos.map(g => `<div class="grupo-titulo">${esc(g.a ? g.a.nombre : 'Sin área')} · ${g.ts.length}</div>${listaTareas(g.ts, { area: false, persona: esAdmin() })}`).join('') : '<div class="vacio">No hay tareas con estos filtros.</div>'}`;
}

function ideaHTML(i) {
  const autor = persona(i.creada_por);
  return `<div class="card"><div class="fila entre"><div class="fila">${i.tipo === 'problema' ? '<span class="chip bad">Problema</span>' : ''}${chipArea(i.area_id)}${i.para_cuando ? `<span class="chip">Para ${esc(i.para_cuando)}</span>` : ''}${i.veces_devuelta ? `<span class="chip warn">Volvió ${i.veces_devuelta} ${i.veces_devuelta === 1 ? 'vez' : 'veces'} de las rocas</span>` : ''}</div>
    ${esAdmin() ? `<button class="link" data-act="editarIdea" data-id="${i.id}">Editar</button>` : ''}</div>
    <h3 style="margin-top:8px">${esc(i.titulo)}</h3>
    ${i.detalle ? `<div class="tarea-detalle" style="font-size:14px">${esc(i.detalle)}</div>` : ''}
    <div class="fila entre" style="margin-top:10px"><span class="tiny muted">${autor ? 'Sumada por ' + esc(autor.nombre) : ''}</span>
    ${esAdmin() ? `<div class="fila">${i.estado === 'espera' ? `<button class="btn chico" data-act="descartarIdea" data-id="${i.id}">Descartar</button><button class="btn chico pri" data-act="ideaARoca" data-id="${i.id}">Pasar a roca</button>` : `<button class="btn chico" data-act="reactivarIdea" data-id="${i.id}">Volver a Ideas</button>`}</div>` : ''}</div></div>`;
}
function vistaIdeas() {
  const f = S.ui.ideas;
  let is = S.db.ideas.filter(i => f.estado === 'espera' ? i.estado === 'espera' : f.estado === 'en_roca' ? i.estado === 'en_roca' : ['descartada', 'resuelta'].includes(i.estado));
  if (f.area) is = is.filter(i => i.area_id === f.area);
  is.sort((a, b) => (a.creada_en < b.creada_en ? 1 : -1));
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`;
  return `
  <div class="cabecera"><div><h1>Ideas y problemas</h1><p class="muted small">Todo lo que no entra en el trimestre espera acá, con el mayor detalle posible.</p></div>
  <button class="btn pri" data-act="nuevaIdea">+ Idea o problema</button></div>
  <div class="filtros"><select data-filtro="ideas.estado" aria-label="Estado">${opt('espera', 'En espera', f.estado)}${opt('en_roca', 'Ya son rocas', f.estado)}${opt('cerradas', 'Descartadas', f.estado)}</select>
  <select data-filtro="ideas.area" aria-label="Área">${opt('', 'Todos los negocios', f.area)}${areasActivas().map(a => opt(a.id, a.nombre, f.area)).join('')}</select></div>
  ${is.length ? `<div class="grid g2">${is.map(ideaHTML).join('')}</div>` : '<div class="vacio">No hay ideas acá.</div>'}`;
}

function vistaVision() {
  const v = S.db.vision[0] || {};
  const bloque = (t, x) => `<div class="card"><div class="grupo-titulo" style="margin-top:0">${t}</div><p style="font-family:var(--display);font-size:20px;margin:6px 0 0;color:var(--ink)">${esc(x || '—')}</p></div>`;
  return `
  <div class="cabecera"><div><h1>Visión</h1><p class="muted small">Hacia dónde va Malenity World.</p></div>${esAdmin() ? '<button class="btn" data-act="editarVision">Editar visión</button>' : ''}</div>
  <div class="grid">${bloque('Meta general', v.meta_mensual)}<div class="grid g2">${bloque('A 1 año', v.meta_1_anio)}${bloque('A 3 años', v.meta_3_anios)}</div>${bloque('Mindset', v.mindset)}</div>
  <div class="seccion"><h2>Los negocios y para qué es la plata</h2>${esAdmin() ? '<button class="btn chico" data-ir="ajustes">Editar áreas</button>' : ''}</div>
  <div class="grid g2">${areasActivas().map(a => `<div class="card"><div class="fila"><span class="chip"><span class="punto" style="background:${esc(a.color)}"></span>Área</span></div><h3 style="margin-top:8px">${esc(a.nombre)}</h3>
    ${a.que_vende ? `<div class="small" style="margin-top:4px"><b>Qué vende:</b> ${esc(a.que_vende)}</div>` : ''}${a.para_que ? `<div class="small"><b>Para qué es la plata:</b> ${esc(a.para_que)}</div>` : ''}</div>`).join('')}</div>`;
}

function vistaEquipo() {
  const h = hoyISO();
  const ps = S.db.personas.slice().sort(porOrden);
  const ESTADO = { activa: ['ok', 'Activa'], a_contratar: ['warn', 'A contratar'], inactiva: ['', 'Inactiva'] };
  return `
  <div class="cabecera"><div><h1>Equipo</h1><p class="muted small">Quién es responsable de qué. Cada roca, número y tarea tiene un solo dueño.</p></div>${esAdmin() ? '<button class="btn pri" data-act="nuevaPersona">+ Persona</button>' : ''}</div>
  ${esAdmin() ? `<div class="aviso info" style="margin-bottom:14px"><span><b>Cómo invito a alguien:</b> 1) Tocá “+ Persona” (o “Editar” en un puesto “a contratar”) y poné su mail. 2) Mandale el link de Malenity OS. 3) Que toque “Crear cuenta” con ese mismo mail (o “Entrar con Google”). Entra directo a su pantalla “Hoy”.</span></div>` : ''}
  <div class="grid g2">${ps.map(p => {
    const rocas = S.db.rocas.filter(r => r.responsable_id === p.id && r.estado === 'activa').length;
    const nums = S.db.metricas.filter(m => m.responsable_id === p.id && m.activa !== false).length;
    const pend = S.db.tareas.filter(t => t.responsable_id === p.id && !t.hecha).length;
    const atr = S.db.tareas.filter(t => t.responsable_id === p.id && !t.hecha && t.fecha && t.fecha < h).length;
    const cuenta = p.usuario_id ? '<span class="chip ok">Ya entró</span>' : p.email ? '<span class="chip warn">Invitada · todavía no entró</span>' : '<span class="chip">Sin mail · no puede entrar</span>';
    return `<div class="card persona"><div class="fila entre"><div class="fila"><div class="avatar">${esc(inicial(p.nombre))}</div><div><h3>${esc(p.nombre)}</h3><div class="small muted">${esc(p.puesto || '')}</div></div></div>
      ${esAdmin() ? `<button class="link" data-act="editarPersona" data-id="${p.id}">Editar</button>` : ''}</div>
      <div class="tarea-meta" style="margin-top:10px"><span class="chip ${ESTADO[p.estado][0]}">${ESTADO[p.estado][1]}</span><span class="chip">${p.rol === 'admin' ? 'Administradora' : p.rol === 'postventa' ? 'Solo Postventa' : 'Equipo'}</span>${p.rol !== 'admin' && p.ve_plata ? '<span class="chip">Ve la plata</span>' : ''}${esAdmin() ? cuenta : ''}</div>
      ${p.responsabilidades ? `<ul>${p.responsabilidades.split(/[,;\n]/).map(x => x.trim()).filter(Boolean).map(x => `<li>${esc(x.charAt(0).toUpperCase() + x.slice(1))}</li>`).join('')}</ul>` : ''}
      <div class="small muted" style="margin-top:10px">${rocas} ${rocas === 1 ? 'roca' : 'rocas'} · ${nums} ${nums === 1 ? 'número' : 'números'}${esAdmin() || p.id === S.yo.id ? ` · ${pend} tareas pendientes${atr ? ` (<span style="color:var(--bad)">${atr} atrasadas</span>)` : ''}` : ''}</div>
      ${esAdmin() && p.email ? `<div class="tiny muted" style="margin-top:4px">${esc(p.email)}</div>` : ''}</div>`;
  }).join('')}</div>`;
}

function vistaAjustes() {
  const tema = leer('malenity-os-tema') || 'auto';
  const fila = (txt, sub, act, id) => `<div class="reset-fila"><div class="info"><b style="font-weight:500">${esc(txt)}</b>${sub ? `<div class="small muted">${sub}</div>` : ''}</div><button class="btn chico" data-act="${act}" data-id="${id}">Editar</button></div>`;
  return `
  <div class="cabecera"><div><h1>Ajustes</h1><p class="muted small">Cambiá áreas, números y fondos sin tocar código. Las rocas se editan en Rocas, las personas en Equipo y la visión en Visión.</p></div></div>
  <div class="seccion"><h2>Áreas (negocios)</h2><button class="btn chico" data-act="nuevaArea">+ Área</button></div>
  <div class="card">${S.db.areas.slice().sort(porOrden).map(a => fila(a.nombre + (a.activa === false ? ' (oculta)' : ''), esc(a.para_que || ''), 'editarArea', a.id)).join('')}</div>
  <div class="seccion"><h2>Números del scorecard</h2><button class="btn chico" data-act="nuevaMetrica">+ Número</button></div>
  <div class="card">${S.db.metricas.slice().sort(porOrden).map(m => fila(m.nombre + (m.activa === false ? ' (oculto)' : ''), `Meta: ${esc(m.meta == null ? 'sin meta' : fmtNum(m.meta, m.unidad))} · ${esc((persona(m.responsable_id) || {}).nombre || 'sin responsable')}${m.es_plata ? ' · 💲 solo quien ve la plata' : ''}`, 'editarMetrica', m.id)).join('')}</div>
  <div class="seccion"><h2>Fondos</h2><button class="btn chico" data-act="nuevoFondo">+ Fondo</button></div>
  <div class="card">${S.db.fondos.slice().sort(porOrden).map(f => fila(f.nombre, `Meta: ${esc(f.meta == null ? 'sin meta' : fmtNum(f.meta, f.unidad))} · ${CALCULOS[f.calculo]}`, 'editarFondo', f.id)).join('') || '<div class="vacio">Sin fondos.</div>'}</div>
  <div class="seccion"><h2>Analista diario de Meta</h2></div>
  <div class="card">${analistaResumenHTML()}</div>
  <div class="seccion"><h2>Apariencia</h2></div>
  <div class="card"><div class="filtros" style="margin:0"><select data-act-change="tema" aria-label="Tema">${[['auto', 'Como el celular'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([v, l]) => `<option value="${v}" ${v === tema ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
  <div class="seccion"><h2>Conexión</h2></div>
  <div class="card small">${api.modo === 'demo' ? '<b>Modo prueba.</b> Los datos se guardan solo en este navegador. Cuando conectemos Supabase, la app usa la base real con copias de seguridad.' : '<b>Conectada a la base de datos.</b> Los datos están en Supabase, con copia de seguridad diaria.'}</div>`;
}

/* ---------- Analista diario (Fase 2) ---------- */
const REGLAS_UI = [
  ['gasto_cortado', '1 · Gasto cortado', [['pct', 'Avisar si ayer gastó menos de este % del promedio de 7 días', 'pct']]],
  ['landing', '2 · Landing rota', [['caida', 'Avisar si las visitas que inician el pago caen a menos de este % del promedio', 'pct'], ['min_visitas', 'Mínimo de visitas de ayer para avisar', 'num']]],
  ['checkout', '3 · Checkout', [['min_pct', 'Avisar si los pagos que terminan en compra quedan por debajo de este %', 'pct'], ['dias', 'Días que mira', 'num'], ['min_iniciados', 'Mínimo de pagos iniciados', 'num']]],
  ['ticket', '4 · Ticket que cae', [['caida', 'Avisar si el ticket de 7 días cae más de este % contra los 7 anteriores', 'pct'], ['min_ventas', 'Mínimo de ventas en cada semana', 'num']]],
  ['sustraccion', '5 · Sustracción', [['gasto_min', 'Anuncio con más de estos USD en 7 días y sin ventas', 'num'], ['palabras_mofu', 'Palabras de anuncios MOFU (separadas por comas)', 'lista']]],
  ['ganador', '6 · Ganador con poco presupuesto', [['cpa_ratio', 'CPA del anuncio menor a este % del de su campaña', 'pct'], ['max_share', 'Y con menos de este % del gasto', 'pct'], ['min_ventas', 'Mínimo de ventas del anuncio', 'num']]],
  ['dependencia', '7 · Dependencia de un anuncio', [['share', 'Un anuncio con más de este % del gasto de su campaña', 'pct'], ['gasto_min_campana', 'Solo si la campaña gastó más de estos USD en 7 días', 'num']]],
  ['bajar', '8 · Bajar', [['dias', 'Días seguidos con ganancia negativa', 'num']]],
  ['escalar', '9 · Escalar', [['dia_semana', 'Día de la semana (1 = lunes … 7 = domingo)', 'num'], ['subir', 'Cuánto subir el presupuesto', 'pct'], ['dias_sin_cambios', 'Días sin cambios de presupuesto', 'num']]],
];
const cfgAnalista = () => ((S.db.config_analista || [])[0] || {}).config || {};
function analistaResumenHTML() {
  const c = cfgAnalista();
  const cer = ((S.db.cerebro || [])[0] || {}).texto || '';
  if (!S.db.config_analista || !S.db.config_analista.length) return '<div class="small muted">Todavía no está instalada la Fase 2 en la base (falta correr <b>04_analista_diario.sql</b> en Supabase).</div>';
  const reglas = c.reglas || {};
  const activas = REGLAS_UI.filter(([k]) => !reglas[k] || reglas[k].activa !== false).length;
  return `<div class="reset-fila"><div class="info"><b style="font-weight:500">Reglas, umbrales y horario</b>
      <div class="small muted">Corre todos los días a las ${esc(c.hora ?? 5)}:00 · ${activas} de ${REGLAS_UI.length} reglas activas · máximo ${esc(c.max_tareas ?? 4)} tareas por día · comisión ${esc(Math.round((c.comision ?? 0.085) * 1000) / 10)}%</div></div>
      <button class="btn chico" data-act="editarAnalista">Editar</button></div>
    <div class="reset-fila"><div class="info"><b style="font-weight:500">Cerebro (el criterio para los consejos)</b>
      <div class="small muted">${cer.trim() ? `${cer.trim().split(/\s+/).length} palabras cargadas` : 'Vacío: pegá acá el contenido de CEREBRO_MALENITY.md'} · solo lo ves vos</div></div>
      <button class="btn chico" data-act="editarCerebro">${cer.trim() ? 'Editar' : 'Pegar'}</button></div>`;
}
function formAnalista() {
  const c = JSON.parse(JSON.stringify(cfgAnalista()));
  c.reglas = c.reglas || {}; c.ia = c.ia || {}; c.productos = c.productos || [];
  const v = {
    hora: c.hora ?? 5, max_tareas: c.max_tareas ?? 4, comision: Math.round((c.comision ?? 0.085) * 1000) / 10,
    costo_conversion: Math.round((c.costo_conversion ?? 0) * 1000) / 10, excluir: (c.excluir_campanas || []).join(', '),
    cuenta_id: c.cuenta_id || '', area: c.area || '', ia_activa: c.ia.activa !== false,
    productos: c.productos.map(p => `${p.nombre}: ${(p.contiene || []).join(', ')}${(p.no_contiene || []).length ? ' | sin: ' + p.no_contiene.join(', ') : ''}`).join('\n'),
  };
  const campos = [
    { k: 'hora', l: 'Hora del reporte (Argentina, 0 a 23)', tipo: 'number', req: true },
    { k: 'max_tareas', l: 'Máximo de tareas automáticas por día', tipo: 'number', req: true },
    { k: 'comision', l: 'Comisión de venta (%)', tipo: 'number', ayuda: 'Mercado Pago 6,5% + Impultienda 2% = 8,5%' },
    { k: 'costo_conversion', l: 'Costo de conversión de pesos a dólares (%)', tipo: 'number' },
    { k: 'excluir', l: 'Campañas que no se analizan (separadas por comas)' },
    { k: 'productos', l: 'Productos (uno por renglón)', tipo: 'textarea', ayuda: 'Formato: Nombre: PALABRA1, PALABRA2 | sin: PALABRA. Se fija si el nombre de la campaña contiene esas palabras, en orden.' },
    { k: 'area', l: 'Área de las tareas automáticas', tipo: 'select', ops: areasActivas().map(a => [a.nombre, a.nombre]) },
    { k: 'cuenta_id', l: 'ID de la cuenta publicitaria de Meta' },
    { k: 'ia_activa', l: 'Escribir el consejo del día con IA', tipo: 'check' },
  ];
  REGLAS_UI.forEach(([k, titulo, params]) => {
    const r = c.reglas[k] || {};
    v[`${k}__activa`] = r.activa !== false;
    campos.push({ k: `${k}__activa`, l: `${titulo}: activa`, tipo: 'check' });
    params.forEach(([pk, label, tipo]) => {
      v[`${k}__${pk}`] = tipo === 'pct' ? (r[pk] == null ? null : Math.round(r[pk] * 1000) / 10) : tipo === 'lista' ? (r[pk] || []).join(', ') : r[pk];
      campos.push({ k: `${k}__${pk}`, l: label + (tipo === 'pct' ? ' (%)' : ''), tipo: tipo === 'lista' ? 'text' : 'number' });
    });
  });
  formulario({
    titulo: 'Analista diario', valores: v, campos,
    intro: '<p class="small muted">Los cambios se usan desde la próxima corrida. Los porcentajes van como número: 50 = 50%.</p>',
    guardar: (x) => {
      const lista = (t) => (t || '').split(',').map(s => s.trim()).filter(Boolean);
      c.hora = Math.max(0, Math.min(23, Math.round(x.hora))); c.max_tareas = Math.max(0, Math.round(x.max_tareas));
      c.comision = (x.comision ?? 8.5) / 100; c.costo_conversion = (x.costo_conversion ?? 0) / 100;
      c.excluir_campanas = lista(x.excluir); c.area = x.area; c.cuenta_id = x.cuenta_id; c.ia.activa = x.ia_activa;
      c.productos = (x.productos || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
        const i = l.indexOf(':'); const nombre = i < 0 ? l : l.slice(0, i); const resto = i < 0 ? '' : l.slice(i + 1);
        const [si, no = ''] = resto.split('|');
        return { nombre: nombre.trim(), contiene: lista(si), no_contiene: lista(no.replace(/^\s*sin\s*:?/i, '')) };
      });
      REGLAS_UI.forEach(([k, , params]) => {
        c.reglas[k] = c.reglas[k] || {}; c.reglas[k].activa = x[`${k}__activa`];
        params.forEach(([pk, , tipo]) => {
          const val = x[`${k}__${pk}`];
          if (tipo === 'lista') c.reglas[k][pk] = lista(val);
          else if (val != null) c.reglas[k][pk] = tipo === 'pct' ? val / 100 : val;
        });
      });
      return hacer(() => api.guardarFila('config_analista', { id: 1, config: c, actualizado_en: new Date().toISOString() }), 'Analista guardado');
    },
  });
}
function formCerebro() {
  const cer = ((S.db.cerebro || [])[0] || {}).texto || '';
  formulario({
    titulo: 'Cerebro de Malenity', valores: { texto: cer },
    intro: '<p class="small muted">Pegá acá el contenido de CEREBRO_MALENITY.md. La IA lo usa como criterio para el consejo del día. Queda guardado en la base: solo lo ven vos y el analista.</p>',
    campos: [{ k: 'texto', l: 'Criterio', tipo: 'textarea' }],
    guardar: (x) => hacer(() => api.guardarFila('cerebro', { id: 1, texto: x.texto || '', actualizado_en: new Date().toISOString() }), 'Cerebro guardado'),
  });
  const ta = document.querySelector('#modal-raiz textarea'); if (ta) ta.style.minHeight = '50vh';
}

/* ---------- Ventas reales (Impultienda) ---------- */
const fechaHoraAR = (ts) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(ts));
function productoDe(nombre) {
  const c = String(nombre || '').toUpperCase();
  for (const p of cfgAnalista().productos || []) {
    const si = (p.contiene || []).some(x => x && c.includes(String(x).toUpperCase()));
    const no = (p.no_contiene || []).some(x => x && c.includes(String(x).toUpperCase()));
    if (si && !no) return p.nombre;
  }
  return nombre || 'Otro';
}
function vistaVentas() {
  if (S.db.ventas == null) return `<div class="cabecera"><div><h1>Ventas</h1></div></div><div class="vacio">Todavía no está instalada la conexión con Impultienda (falta correr <b>05_ventas_impultienda.sql</b> en Supabase).</div>`;
  const h = hoyISO(), ayer = sumarDias(h, -1), desde7 = sumarDias(h, -6);
  const ok = S.db.ventas.filter(v => v.estado === 'aprobada' && !v.prueba && v.aprobada_en).map(v => ({ ...v, dia: fechaHoraAR(v.aprobada_en) }));
  const sum = (fs) => ({ n: fs.filter(v => !v.es_post_compra).length, usd: fs.reduce((t, v) => t + (Number(v.total) || 0), 0) });
  const caja = (titulo, fs) => { const a = sum(fs.filter(v => String(v.pais).toUpperCase() === 'AR')), r = sum(fs.filter(v => String(v.pais).toUpperCase() !== 'AR'));
    return `<div class="card fondo"><div class="grupo-titulo" style="margin:0">${titulo}</div><div><span class="num">${esc(fmtNum(a.usd + r.usd, 'USD'))}</span> <span class="muted">· ${a.n + r.n} ventas</span></div>
      <div class="small muted">Argentina: ${a.n} · ${esc(fmtNum(a.usd, 'USD'))}${r.n ? ` · Resto del mundo: ${r.n} · ${esc(fmtNum(r.usd, 'USD'))}` : ''}</div></div>`; };
  const de7 = ok.filter(v => v.dia >= desde7);
  const prods = {}; de7.forEach(v => { const p = v.es_post_compra ? 'Upsells post-compra' : productoDe(v.producto); prods[p] = prods[p] || []; prods[p].push(v); });
  const ESTADO = { aprobada: ['ok', 'Aprobada'], pendiente: ['', 'Pendiente'], abandonada: ['warn', 'Abandonada'], rechazada: ['bad', 'Rechazada'], reembolsada: ['bad', 'Reembolsada'], contracargo: ['bad', 'Contracargo'] };
  const ultimas = S.db.ventas.slice(0, 40);
  return `
  <div class="cabecera"><div><h1>Ventas</h1><p class="muted small">Ventas reales que avisa Impultienda, en USD y hora de Argentina. El analista las compara con lo que se atribuye Meta.</p></div></div>
  ${S.db.ventas.length ? '' : '<div class="aviso" style="margin-bottom:14px"><span><b>Todavía no llegó ningún aviso.</b> Cuando cargues el webhook en Impultienda, tocá su botón “Probar”: tiene que aparecer acá una venta marcada como prueba.</span></div>'}
  <div class="grid g3">${caja('Hoy', ok.filter(v => v.dia === h))}${caja('Ayer', ok.filter(v => v.dia === ayer))}${caja('Últimos 7 días', de7)}</div>
  ${Object.keys(prods).length ? `<div class="seccion"><h2>Por producto · 7 días</h2></div><div class="card">${Object.entries(prods).sort((a, b) => sum(b[1]).usd - sum(a[1]).usd).map(([p, fs]) => { const x = sum(fs); return `<div class="reset-fila"><div class="info"><b style="font-weight:500">${esc(p)}</b></div><div>${p === 'Upsells post-compra' ? fs.length + ' upsells' : x.n + ' ventas'} · <b>${esc(fmtNum(x.usd, 'USD'))}</b>${x.n ? ` <span class="muted small">· ticket ${esc(fmtNum(Math.round(x.usd / x.n * 100) / 100, 'USD'))}</span>` : ''}</div></div>`; }).join('')}</div>` : ''}
  <div class="seccion"><h2>Últimos movimientos</h2></div>
  ${ultimas.length ? `<div class="card">${ultimas.map(v => `<div class="tarea"><div class="tarea-cuerpo"><div class="tarea-titulo">${esc(v.producto || 'Orden ' + (v.order_number || ''))}${v.es_post_compra ? ' <span class="chip">Upsell</span>' : ''} · <b>${esc(fmtNum(v.total, v.moneda === 'USD' || !v.moneda ? 'USD' : ''))}${v.moneda && v.moneda !== 'USD' ? ' ' + esc(v.moneda) : ''}</b></div>
    <div class="tarea-meta"><span class="chip ${ESTADO[v.estado] ? ESTADO[v.estado][0] : ''}">${ESTADO[v.estado] ? ESTADO[v.estado][1] : esc(v.estado)}</span>${v.prueba ? '<span class="chip warn">Prueba</span>' : ''}<span class="chip">${esc(fmtHora(v.aprobada_en || v.creada_en || v.actualizado_en))}</span>${v.pais ? `<span class="chip">${esc(v.pais)}</span>` : ''}${v.utm_campaign ? `<span class="chip roca">📣 ${esc(v.utm_campaign)}</span>` : ''}</div></div></div>`).join('')}</div>` : '<div class="vacio">Sin movimientos todavía.</div>'}`;
}

/* ---------- Asistente (chat) ---------- */
const CHAT = { mensajes: null, enviando: false, error: '' };
const claveChat = () => 'malenity-os-chat-' + (S.yo ? S.yo.id : '');
function cargarChat() {
  if (CHAT.mensajes && CHAT.dueno === claveChat()) return;
  CHAT.dueno = claveChat();
  try { CHAT.mensajes = JSON.parse(localStorage.getItem(claveChat()) || '[]'); } catch (e) { CHAT.mensajes = []; }
}
function guardarChat() { try { localStorage.setItem(claveChat(), JSON.stringify(CHAT.mensajes.slice(-60))); } catch (e) {} }
function contextoAsistente() {
  const h = hoyISO();
  const ultimasSemanas = Array.from({ length: 4 }, (_, i) => sumarDias(lunesDe(h), -7 * i));
  return {
    hoy: h, dia_semana: fmt(h, { weekday: 'long' }), lunes_de_esta_semana: lunesDe(h), trimestre_actual: trimestreDe(h),
    yo: { id: S.yo.id, nombre: S.yo.nombre, rol: S.yo.rol, puesto: S.yo.puesto },
    vision: S.db.vision[0] ? { meta_mensual: S.db.vision[0].meta_mensual, meta_1_anio: S.db.vision[0].meta_1_anio, meta_3_anios: S.db.vision[0].meta_3_anios } : null,
    personas: S.db.personas.map(p => ({ id: p.id, nombre: p.nombre, puesto: p.puesto, estado: p.estado })),
    areas: areasActivas().map(a => ({ id: a.id, nombre: a.nombre, para_que: a.para_que })),
    rocas: S.db.rocas.filter(r => r.estado === 'activa' || r.trimestre >= trimestreDe(h)).map(r => ({ id: r.id, titulo: r.titulo, se_cumple_si: r.se_cumple_si, trimestre: r.trimestre, estado: r.estado, responsable_id: r.responsable_id, area_id: r.area_id, deadline: r.deadline, rojos: rojosDe(r.id), avance_tareas: avanceRoca(r) + '%' })),
    tareas_pendientes: S.db.tareas.filter(t => !t.hecha).sort(ordenTareas).slice(0, 250).map(t => ({ id: t.id, titulo: t.titulo, fecha: t.fecha, bloque: t.bloque, responsable_id: t.responsable_id, area_id: t.area_id, roca_id: t.roca_id, automatica: t.origen === 'automatica' || undefined })),
    tareas_hechas_ultimos_7_dias: S.db.tareas.filter(t => t.hecha && t.hecha_en && t.hecha_en.slice(0, 10) >= sumarDias(h, -7)).slice(0, 80).map(t => ({ id: t.id, titulo: t.titulo })),
    ideas_en_espera: S.db.ideas.filter(i => i.estado === 'espera').slice(0, 150).map(i => ({ id: i.id, titulo: i.titulo, tipo: i.tipo, area_id: i.area_id, para_cuando: i.para_cuando })),
    metricas: S.db.metricas.filter(m => m.activa !== false).map(m => ({ id: m.id, nombre: m.nombre, meta: m.meta, unidad: m.unidad, responsable_id: m.responsable_id, ultimas_semanas: ultimasSemanas.map(sem => ({ semana: sem, valor: (valorDe(m.id, sem) || {}).valor ?? null })) })),
  };
}
function vistaAsistente() {
  cargarChat();
  const ms = CHAT.mensajes;
  const sugerencias = ['¿Qué tengo para hoy?', 'Armame las tareas de la semana para mis rocas', 'Anotá una idea: …', '¿Cómo vengo con los números?'];
  return `
  <div class="cabecera"><div><h1>Asistente</h1><p class="muted small">Pedile cosas como a una socia: “agregá la tarea…”, “pasá esto a ideas”, “¿qué tengo atrasado?”. Antes de guardar, te muestra qué va a hacer y vos aprobás.</p></div>
  ${ms.length ? '<button class="btn chico" data-act="chatNuevo">Nueva conversación</button>' : ''}</div>
  ${api.modo === 'demo' ? '<div class="aviso" style="margin-bottom:14px"><span>En el modo prueba el asistente no está conectado. Funciona en tu Malenity OS real.</span></div>' : ''}
  <div class="chat card">
    <div class="chat-msgs" id="chat-msgs">
      ${ms.length ? ms.map((m, i) => mensajeHTML(m, i)).join('') : `<div class="chat-vacio"><div class="tile t-lime">${icono('chat')}</div><b>¿En qué te ayudo hoy?</b><div class="fila" style="justify-content:center;margin-top:12px">${sugerencias.map(x => `<button class="chip" data-act="chatSugerencia" data-t="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`}
      ${CHAT.enviando ? '<div class="msg ia"><div class="burbuja"><span class="escribiendo"><i></i><i></i><i></i></span></div></div>' : ''}
      ${CHAT.error ? `<div class="aviso bad" style="margin:8px 0">${esc(CHAT.error)}</div>` : ''}
    </div>
    <form class="chat-form" data-form="chat"><textarea name="t" rows="1" placeholder="Escribile a tu asistente…" ${CHAT.enviando ? 'disabled' : ''}></textarea><button class="btn pri" type="submit" aria-label="Enviar" ${CHAT.enviando ? 'disabled' : ''}>${icono('enviar')}</button></form>
  </div>`;
}
function mensajeHTML(m, i) {
  if (m.role === 'user') return `<div class="msg yo"><div class="burbuja">${esc(m.content)}</div></div>`;
  const p = m.propuesta;
  return `<div class="msg ia"><div class="burbuja">${m.content ? textoConNegritas(m.content) : ''}
    ${p ? `<div class="propuesta"><b>${esc(p.resumen || 'Propuesta')}</b><ul>${(p.acciones || []).map(a => `<li>${esc(a.descripcion || a.tipo)}</li>`).join('')}</ul>
      ${m.estado === 'aprobada' ? '<span class="chip ok">✓ Aprobado y guardado</span>' : m.estado === 'cancelada' ? '<span class="chip">Cancelado</span>' : m.estado === 'error' ? `<span class="chip bad">${esc(m.detalle || 'No se pudo guardar todo')}</span>` :
        `<div class="fila" style="margin-top:10px"><button class="btn chico pri" data-act="chatAprobar" data-i="${i}">Aprobar</button><button class="btn chico" data-act="chatCancelar" data-i="${i}">Cancelar</button></div>`}</div>` : ''}
  </div></div>`;
}
function scrollChat() { const el = document.getElementById('chat-msgs'); if (el) el.scrollTop = el.scrollHeight; }
async function enviarChat(texto) {
  texto = (texto || '').trim(); if (!texto || CHAT.enviando) return;
  cargarChat();
  CHAT.mensajes.push({ role: 'user', content: texto }); CHAT.error = ''; CHAT.enviando = true; guardarChat(); render(); scrollChat();
  try {
    if (api.modo === 'demo') throw new Error('En el modo prueba el asistente no está conectado.');
    const historial = CHAT.mensajes.slice(-30).map(m => ({ role: m.role, content: m.role === 'assistant' && m.propuesta ? `${m.content || ''}\n[Propuse: ${(m.propuesta.acciones || []).map(a => a.descripcion).join('; ')} — ${m.estado === 'aprobada' ? 'la persona lo aprobó y se guardó' : m.estado === 'cancelada' ? 'la persona lo canceló' : m.estado === 'error' ? 'hubo un error al guardar: ' + (m.detalle || '') : 'todavía sin aprobar'}]` : m.content }));
    const { data, error } = await api.sb.functions.invoke('asistente', { body: { mensajes: historial, contexto: contextoAsistente() } });
    if (error) { let msg = error.message; try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (e) {} throw new Error(msg); }
    CHAT.mensajes.push({ role: 'assistant', content: data.texto || '', propuesta: data.propuesta || null });
  } catch (e) { CHAT.error = e.message || String(e); }
  CHAT.enviando = false; guardarChat(); render(); scrollChat();
  const ta = document.querySelector('.chat-form textarea'); if (ta && window.innerWidth > 700) ta.focus();
}
const existe = (lista, id) => !id || lista.some(x => x.id === id);
async function ejecutarAccion(a) {
  const d = a.datos || {};
  const solo = (o, claves) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => claves.includes(k) && v !== undefined));
  const camposTarea = ['titulo', 'detalle', 'responsable_id', 'area_id', 'roca_id', 'fecha', 'bloque'];
  const chequear = (t) => {
    if (!existe(S.db.personas, t.responsable_id)) throw new Error('la persona indicada no existe');
    if (!existe(S.db.areas, t.area_id)) throw new Error('el área indicada no existe');
    if (!existe(S.db.rocas, t.roca_id)) throw new Error('la roca indicada no existe');
    if (t.bloque && !BLOQUES.includes(t.bloque)) delete t.bloque;
    if (t.fecha && !/^\d{4}-\d{2}-\d{2}$/.test(t.fecha)) delete t.fecha;
  };
  switch (a.tipo) {
    case 'crear_tarea': { const t = solo(d, camposTarea); if (!t.titulo) throw new Error('falta el título'); t.responsable_id = t.responsable_id || S.yo.id; chequear(t); if (t.roca_id && !t.area_id) t.area_id = (roca(t.roca_id) || {}).area_id || null; return api.insertar('tareas', t); }
    case 'editar_tarea': { if (!existe(S.db.tareas, d.id) || !d.id) throw new Error('la tarea no existe'); const c = solo(d.cambios, camposTarea); chequear(c); return api.actualizar('tareas', d.id, c); }
    case 'completar_tarea': { if (!d.id || !existe(S.db.tareas, d.id)) throw new Error('la tarea no existe'); return api.actualizar('tareas', d.id, { hecha: true }); }
    case 'crear_idea': { const i = solo(d, ['titulo', 'detalle', 'tipo', 'area_id', 'para_cuando']); if (!i.titulo) throw new Error('falta el título'); if (!existe(S.db.areas, i.area_id)) delete i.area_id; return api.insertar('ideas', i); }
    case 'editar_idea': { if (!d.id || !existe(S.db.ideas, d.id)) throw new Error('la idea no existe'); return api.actualizar('ideas', d.id, solo(d.cambios, ['titulo', 'detalle', 'tipo', 'area_id', 'para_cuando', 'estado'])); }
    case 'crear_roca': {
      const r = solo(d, ['titulo', 'se_cumple_si', 'por_que', 'responsable_id', 'area_id', 'trimestre', 'inicio', 'deadline']);
      if (!r.titulo || !r.se_cumple_si || !/^\d{4}-T[1-4]$/.test(r.trimestre || '')) throw new Error('faltan el título, la medida o el trimestre');
      r.responsable_id = r.responsable_id || S.yo.id; chequear(r);
      if (!(await chequearLimite(r.trimestre))) throw new Error('cancelada por el límite de 5 rocas');
      const [qi, qf] = rangoTrimestre(r.trimestre); r.inicio = r.inicio || qi; r.deadline = r.deadline || qf;
      r.orden = S.db.rocas.filter(x => x.trimestre === r.trimestre).length + 1;
      return api.insertar('rocas', r);
    }
    case 'marcar_roca': { const r = roca(d.roca_id); if (!r) throw new Error('la roca no existe'); if (!['verde', 'rojo'].includes(d.color)) throw new Error('color inválido'); return api.guardarSemana('roca_semanas', Object.assign({ roca_id: r.id, semana: lunesDe(d.semana || hoyISO()), color: d.color }, d.nota ? { nota: d.nota } : {})); }
    case 'cargar_numero': { const m = metrica(d.metrica_id); if (!m) throw new Error('el número no existe'); if (!isFinite(Number(d.valor))) throw new Error('valor inválido'); return api.guardarSemana('valores', { metrica_id: m.id, semana: lunesDe(d.semana || hoyISO()), valor: Number(d.valor) }); }
    default: throw new Error('acción desconocida');
  }
}
async function aprobarPropuesta(i) {
  const m = CHAT.mensajes[i]; if (!m || !m.propuesta || m.estado) return;
  const acciones = m.propuesta.acciones || [];
  // si alguna marca un 4.º rojo, confirmar antes (la regla devuelve la roca a Ideas)
  for (const a of acciones.filter(x => x.tipo === 'marcar_roca' && x.datos && x.datos.color === 'rojo')) {
    const r = roca(a.datos.roca_id); const sem = lunesDe(a.datos.semana || hoyISO()); const prev = r && marcaDe(r.id, sem);
    if (r && (!prev || prev.color !== 'rojo') && rojosDe(r.id) >= MAX_ROJOS && !(await confirmar(`Este sería el 4.º rojo de “${r.titulo}” y la roca vuelve a Ideas. ¿Lo marco?`, 'Marcar rojo'))) { m.estado = 'cancelada'; guardarChat(); render(); return; }
  }
  const errores = [];
  for (const a of acciones) {
    try { await ejecutarAccion(a); } catch (e) { errores.push(`${a.descripcion || a.tipo}: ${e.message || e}`); }
  }
  await refrescar();
  m.estado = errores.length ? 'error' : 'aprobada';
  m.detalle = errores.length ? `${acciones.length - errores.length} de ${acciones.length} guardadas. No se pudo: ${errores.join(' · ')}` : '';
  guardarChat(); render(); scrollChat();
  toast(errores.length ? 'Algunas cosas no se guardaron' : 'Listo, guardado ✓');
}

/* =================== Postventa =================== */
const PV_SEGMENTOS = ['Academy', 'Curso grabado', 'Guía vieja', 'Guía nueva', 'Mochila del Shop'];
const PV_PRODUCTOS = ['Inglés para viajar', 'Italiano per viaggiare', "Girando l'Italia", 'Italiano per lavorare', 'Mochila', 'Curso grabado inglés', 'Curso grabado italiano', 'Academy inglés', 'Academy italiano'];
const PV_CANALES = ['WhatsApp', 'Instagram', 'Mail', 'Llamada', 'En persona'];
const PV_INTERESES = ['Academy', 'Otra guía', 'Mochila / kit', 'Curso grabado', 'Nada por ahora'];
const PV_PRODUCTOS_VENTA = ['Inglés para viajar', 'Italiano per viaggiare', "Girando l'Italia", 'Pack de guías', 'Mochila / kit de viaje', 'Curso grabado', 'Seña Academy', 'Otro'];
const PV_ESTADOS = [['todos', 'Todos'], ['sin', 'Sin contactar'], ['sinresp', 'Contactadas sin respuesta'], ['respsinventa', 'Respondieron sin venta'], ['vendio', 'Le vendió'], ['recontactar', 'Recontactar hoy o antes']];
const PV_MAX = 150;
S.ui.pv = { q: '', segmento: '', producto: '', estado: 'todos', semana: '', masiva: false, confirmarPago: false, resultadoMasiva: '' };

const sinTildesPV = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const digitos = (t) => String(t || '').replace(/\D/g, '');
const pesos = (v) => '$ ' + new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(Number(v) || 0);
const comisionDe = (v) => Math.round(Number(v.monto) * Number(v.comision_pct)) / 100;
const pvContactos = () => S.db.postventa_contactos || [];
const pvVentas = () => S.db.postventa_ventas || [];
const pvPagada = (v) => (S.db.postventa_pagos || []).find(p => p.venta_id === v.id);
const pvVentasDe = (c) => pvVentas().filter(v => v.contacto_id === c.id);
const pvPct = () => Number(((S.db.postventa_config || [])[0] || {}).comision_pct ?? 15);
const fechaCorta = (iso) => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '';
const fechaLargaCSV = (iso) => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';

function reconocerSegmento(t) {
  const x = sinTildesPV(t);
  if (x.includes('acad')) return 'Academy';
  if (x.includes('curso')) return 'Curso grabado';
  if (x.includes('vieja')) return 'Guía vieja';
  if (x.includes('nueva')) return 'Guía nueva';
  if (x.includes('mochila') || x.includes('shop')) return 'Mochila del Shop';
  return 'Guía nueva';
}
function reconocerProducto(t) {
  const original = String(t || '').trim(); const x = sinTildesPV(original);
  if (!x) return null;
  const ital = x.includes('ital'), ingl = x.includes('ingl') || x.includes('english');
  if (x.includes('acad') && ital) return 'Academy italiano';
  if (x.includes('acad') && ingl) return 'Academy inglés';
  if ((x.includes('curso') || x.includes('grab')) && ital) return 'Curso grabado italiano';
  if ((x.includes('curso') || x.includes('grab')) && ingl) return 'Curso grabado inglés';
  if (x.includes('girando')) return "Girando l'Italia";
  if (x.includes('lavor')) return 'Italiano per lavorare';
  if (x.includes('mochila') || x.includes('kit')) return 'Mochila';
  if (ital) return 'Italiano per viaggiare';
  if (ingl) return 'Inglés para viajar';
  return original;
}
function pvEstado(c, h) {
  const vendio = pvVentasDe(c).length > 0;
  return { vendio, recontactar: !vendio && c.proximo_contacto && c.proximo_contacto <= h };
}
function pvFiltrar() {
  const f = S.ui.pv, h = hoyISO();
  const q = sinTildesPV(f.q), qd = digitos(f.q);
  return pvContactos().filter(c => {
    if (q && !(sinTildesPV(c.nombre).includes(q) || (qd && digitos(c.telefono).includes(qd)))) return false;
    if (f.segmento && c.segmento !== f.segmento) return false;
    if (f.producto && c.producto !== f.producto && !(c.tambien_compro || []).includes(f.producto)) return false;
    const e = pvEstado(c, h);
    switch (f.estado) {
      case 'sin': return !c.contactada;
      case 'sinresp': return c.contactada && !c.respondio;
      case 'respsinventa': return c.respondio && !e.vendio;
      case 'vendio': return e.vendio;
      case 'recontactar': return e.recontactar;
      default: return true;
    }
  }).sort((a, b) => (a.contactada - b.contactada) || (PV_SEGMENTOS.indexOf(a.segmento) - PV_SEGMENTOS.indexOf(b.segmento)) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
}
function pvSemanas() {
  const lunes = lunesDe(hoyISO());
  return Array.from({ length: 8 }, (_, i) => sumarDias(lunes, -7 * (i + 1)));
}

function vistaPostventa() {
  if (S.db.postventa_contactos == null) return `<div class="cabecera"><div><h1>Postventa</h1></div></div><div class="vacio">Todavía no está instalada la sección (falta correr <b>06_postventa.sql</b> en Supabase).</div>`;
  const h = hoyISO(), mes = h.slice(0, 7), f = S.ui.pv;
  const cs = pvContactos(), vs = pvVentas();
  const contMes = cs.filter(c => c.contactada && (c.contactada_en || '').startsWith(mes)).length;
  const sinContactar = cs.filter(c => !c.contactada).length;
  const respMes = cs.filter(c => c.respondio && (c.respondio_en || '').startsWith(mes)).length;
  const ventasMes = vs.filter(v => (v.fecha || '').startsWith(mes));
  const pendientes = vs.filter(v => !pvPagada(v));
  const aPagar = pendientes.reduce((t, v) => t + comisionDe(v), 0);
  const tarjeta = (t, num, sub) => `<div class="card fondo"><div class="grupo-titulo" style="margin:0">${t}</div><div class="num">${num}</div><div class="small muted">${sub}</div></div>`;
  if (!f.semana) f.semana = pvSemanas()[0];

  // opciones de producto con cantidad (principal + también compró), incluidos los textos no reconocidos
  const cuenta = {};
  cs.forEach(c => new Set([c.producto, ...(c.tambien_compro || [])].filter(Boolean)).forEach(p => { cuenta[p] = (cuenta[p] || 0) + 1; }));
  const productosFiltro = [...PV_PRODUCTOS, ...Object.keys(cuenta).filter(p => !PV_PRODUCTOS.includes(p)).sort()];
  const lista = pvFiltrar();
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`;

  return `
  <div class="cabecera"><div><h1>Postventa</h1><p class="muted small">Contactar a las clientas después de la compra, juntar feedback y testimonios, y ofrecer lo que complementa.</p></div></div>
  <div class="grid g4">
    ${tarjeta('Contactadas este mes', contMes, `${sinContactar} sin contactar en total`)}
    ${tarjeta('Respondieron este mes', respMes, contMes ? `${Math.round(respMes / contMes * 100)}% de las contactadas` : '&nbsp;')}
    ${tarjeta('Ventas este mes', esc(pesos(ventasMes.reduce((t, v) => t + Number(v.monto), 0))), `${ventasMes.length} ${ventasMes.length === 1 ? 'venta' : 'ventas'}`)}
    ${tarjeta(esAdmin() ? 'Comisión a pagar' : 'Tu comisión a cobrar', esc(pesos(aPagar)), `${pendientes.length} ${pendientes.length === 1 ? 'venta' : 'ventas'} · comisión ${esc(String(pvPct()).replace('.', ','))}%`)}
  </div>
  ${esAdmin() ? `<div class="card" style="margin-top:14px"><div class="pv-admin">
    <label class="campo" style="margin:0"><span>Comisión (%)</span><input type="number" min="0" max="100" step="0.5" data-pv-pct value="${esc(pvPct())}" style="width:110px"></label>
    <div><button class="btn ${f.confirmarPago ? 'bad' : 'pri'}" data-act="pvPagar" ${pendientes.length ? '' : 'disabled'}>${f.confirmarPago ? `Tocá de nuevo para confirmar que pagaste ${esc(pesos(aPagar))}` : 'Marcar comisión como pagada'}</button></div>
    <div class="fila"><select data-pvf="semana" aria-label="Semana del reporte">${pvSemanas().map(l => opt(l, `Semana del ${fmtDia(l)} al ${fmtDia(sumarDias(l, 6))}`, f.semana)).join('')}</select>
      <button class="btn" data-act="pvDescargarSemana">Descargar semana</button><button class="btn" data-act="pvDescargarBase">Descargar toda la base</button></div>
  </div></div>` : ''}

  <div class="seccion"><h2>Contactos</h2></div>
  <div class="card">
    <form class="pv-alta" data-form="pvAlta">
      <input name="nombre" placeholder="Nombre" required aria-label="Nombre">
      <input name="telefono" placeholder="Teléfono" inputmode="tel" aria-label="Teléfono">
      <select name="segmento" aria-label="Segmento">${PV_SEGMENTOS.map(x => opt(x, x, 'Guía nueva')).join('')}</select>
      <select name="producto" aria-label="Qué compró"><option value="">Qué compró…</option>${PV_PRODUCTOS.map(x => opt(x, x, '')).join('')}</select>
      <button class="btn pri" type="submit">Agregar</button>
    </form>
    <details class="pv-masiva" ${f.masiva ? 'open' : ''}><summary data-act="pvToggleMasiva">Cargar muchos contactos de una vez</summary>
      <p class="small muted">Pegá una persona por línea: <b>nombre, teléfono, segmento, qué compró</b> (separados por coma o tabulación, como sale de un Excel o de Impultienda).</p>
      <textarea id="pv-masiva-txt" rows="6" placeholder="Ana Pérez, 11 2345 6789, Guía nueva, guía italiano&#10;Bea Gómez	1155556666	Academy	academy inglés"></textarea>
      <div class="fila" style="margin-top:8px"><button class="btn pri" data-act="pvCargarMasiva">Cargar</button>${f.resultadoMasiva ? `<span class="chip ok">${esc(f.resultadoMasiva)}</span>` : ''}</div>
    </details>
  </div>

  <div class="filtros" style="margin-top:14px">
    <input class="pv-buscar" id="pv-buscar" data-pvf="q" placeholder="Buscar por nombre o teléfono" value="${esc(f.q)}" aria-label="Buscar contacto">
    <select data-pvf="segmento" aria-label="Segmento">${opt('', 'Todos los segmentos', f.segmento)}${PV_SEGMENTOS.map(x => opt(x, x, f.segmento)).join('')}</select>
    <select data-pvf="producto" aria-label="Producto">${opt('', 'Todos los productos', f.producto)}${productosFiltro.map(x => opt(x, `${x} (${cuenta[x] || 0})`, f.producto)).join('')}</select>
    <select data-pvf="estado" aria-label="Estado">${PV_ESTADOS.map(([v, l]) => opt(v, l, f.estado)).join('')}</select>
  </div>
  <p class="small muted" style="margin:-4px 0 10px">${lista.length} de ${cs.length} contactos${lista.length > PV_MAX ? ` · se muestran los primeros ${PV_MAX}: usá el buscador o los filtros para encontrar el resto` : ''}</p>
  ${lista.length ? `<div class="pv-lista">${lista.slice(0, PV_MAX).map(c => pvContactoHTML(c, h)).join('')}</div>` : '<div class="vacio">No hay contactos con estos filtros.</div>'}

  <div class="seccion"><h2>Ventas de postventa</h2></div>
  <p class="small muted" style="margin:-6px 0 10px">Solo las ventas que cerró la asistente. El bump, la oferta post-compra y los mails de carrito no llevan comisión.</p>
  ${vs.length ? `<div class="tabla-wrap"><table class="score pv-tabla"><thead><tr><th class="nom">Fecha</th><th>Persona</th><th>Producto</th><th>Monto</th><th>Comisión</th><th>Estado</th>${esAdmin() ? '<th></th>' : ''}</tr></thead><tbody>
    ${vs.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : (a.creado_en < b.creado_en ? 1 : -1))).map(v => { const pg = pvPagada(v); return `<tr><td class="nom">${esc(fmtFechaAnio(v.fecha))}</td><td>${esc(v.contacto_nombre || '—')}</td><td>${esc(v.producto)}</td><td>${esc(pesos(v.monto))}</td><td>${esc(pesos(comisionDe(v)))} <span class="tiny muted">(${esc(String(v.comision_pct).replace('.', ','))}%)</span></td>
      <td>${pg ? `<span class="chip ok">Pagada ${esc(fechaCorta(String(pg.pagada_en).slice(0, 10)))}</span>` : '<span class="chip warn">A pagar</span>'}</td>${esAdmin() ? `<td><button class="link" data-act="pvBorrarVenta" data-id="${v.id}">Borrar</button></td>` : ''}</tr>`; }).join('')}
  </tbody></table></div>` : '<div class="vacio">Todavía no hay ventas de postventa.</div>'}`;
}

function pvContactoHTML(c, h) {
  const e = pvEstado(c, h), ventas = pvVentasDe(c);
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`;
  const check = (campo, label) => `<label class="pv-check"><input type="checkbox" data-pv-check="${campo}" data-id="${c.id}" ${c[campo] ? 'checked' : ''}> ${label}</label>`;
  const estado = e.vendio ? '<span class="chip ok">Le vendió</span>' : c.respondio ? '<span class="chip roca">Respondió</span>' : c.contactada ? `<span class="chip">Contactada ${esc(fechaCorta(c.contactada_en))}</span>` : '<span class="chip bad">Sin contactar</span>';
  const faltan = PV_PRODUCTOS.filter(p => p !== c.producto && !(c.tambien_compro || []).includes(p));
  return `<div class="card pv-contacto">
    <div class="tarea-meta" style="margin:0 0 10px"><span class="chip">${esc(c.segmento)}</span>${c.producto ? `<span class="chip roca">${esc(c.producto)}</span>` : ''}${estado}${e.recontactar ? '<span class="chip bad">Recontactar</span>' : ''}${c.canal ? `<span class="chip">Por ${esc(c.canal)}</span>` : ''}
      ${esAdmin() ? `<button class="link" style="margin-left:auto" data-act="pvBorrarContacto" data-id="${c.id}">Borrar</button>` : ''}</div>
    <div class="pv-fila2"><input class="pv-in pv-nombre" data-pv-campo="nombre" data-id="${c.id}" value="${esc(c.nombre)}" aria-label="Nombre"><input class="pv-in" data-pv-campo="telefono" data-id="${c.id}" value="${esc(c.telefono || '')}" placeholder="Teléfono" inputmode="tel" aria-label="Teléfono">
      ${c.telefono ? `<a class="btn chico" href="https://wa.me/${esc(digitos(c.telefono))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>
    <div class="pv-checks">${check('contactada', 'Contactada')}${check('respondio', 'Respondió')}${check('permiso_testimonio', 'Permiso para testimonio')}${check('recordatorio_enviado', 'Recordatorio enviado')}</div>
    <div class="pv-fila3">
      <label><span>Canal</span><select data-pv-campo="canal" data-id="${c.id}">${opt('', '—', c.canal || '')}${PV_CANALES.map(x => opt(x, x, c.canal || '')).join('')}</select></label>
      <label><span>Le interesa</span><select data-pv-campo="interes" data-id="${c.id}">${opt('', '—', c.interes || '')}${PV_INTERESES.map(x => opt(x, x, c.interes || '')).join('')}</select></label>
      <label><span>Próximo contacto</span><input type="date" data-pv-campo="proximo_contacto" data-id="${c.id}" value="${esc(c.proximo_contacto || '')}"></label>
    </div>
    <label class="pv-txt"><span>Viaje (destino y fecha)</span><input data-pv-campo="viaje" data-id="${c.id}" value="${esc(c.viaje || '')}"></label>
    <label class="pv-txt"><span>Notas y feedback</span><textarea rows="2" data-pv-campo="notas" data-id="${c.id}">${esc(c.notas || '')}</textarea></label>
    <div class="tarea-meta"><span class="small muted">También compró:</span>${(c.tambien_compro || []).map(p => `<span class="chip">${esc(p)} <button data-act="pvQuitarTambien" data-id="${c.id}" data-p="${esc(p)}" aria-label="Quitar ${esc(p)}">✕</button></span>`).join('')}
      <select class="pv-mini" data-pv-tambien data-id="${c.id}" aria-label="Agregar producto"><option value="">+ Agregar…</option>${faltan.map(p => opt(p, p, '')).join('')}</select></div>
    ${ventas.length ? `<div class="small" style="color:var(--ok);margin-top:8px;font-weight:600">Compró en postventa: ${ventas.map(v => `${esc(v.producto)} (${esc(pesos(v.monto))}, ${esc(fechaCorta(v.fecha))})`).join(' · ')}</div>` : ''}
    <div class="pv-venta"><select data-pv-venta-prod="${c.id}" aria-label="Producto vendido">${PV_PRODUCTOS_VENTA.map(p => opt(p, p, '')).join('')}</select><input type="number" min="0" step="1" inputmode="numeric" placeholder="Monto $" data-pv-venta-monto="${c.id}" aria-label="Monto en pesos"><button class="btn chico pri" data-act="pvVender" data-id="${c.id}">Registrar venta</button></div>
  </div>`;
}

// --- guardar sin recargar todo (más rápido en el celular) ---
function pvReemplazar(fila) {
  const i = S.db.postventa_contactos.findIndex(x => x.id === fila.id);
  if (i >= 0) S.db.postventa_contactos[i] = fila; else S.db.postventa_contactos.push(fila);
}
async function pvActualizar(id, cambios, ok) {
  try { const fila = await api.actualizar('postventa_contactos', id, cambios); if (fila) pvReemplazar(fila); render(); if (ok) toast(ok); }
  catch (e) { toast('No se pudo guardar: ' + (e.message || e)); await refrescar(); render(); }
}
async function pvAgregar(datos) {
  const d = digitos(datos.telefono);
  if (d && pvContactos().some(c => digitos(c.telefono) === d)) { toast('Ya hay un contacto con ese teléfono'); return false; }
  try { const fila = await api.insertar('postventa_contactos', datos); pvReemplazar(fila); render(); toast('Contacto agregado'); return true; }
  catch (e) { toast(/duplicate|unique/i.test(e.message) ? 'Ya hay un contacto con ese teléfono' : 'No se pudo guardar: ' + e.message); return false; }
}
function pvParsearMasiva(texto) {
  const filas = [];
  const lineas = String(texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  lineas.forEach((l, i) => {
    const partes = (l.includes('\t') ? l.split('\t') : l.split(',')).map(x => x.trim());
    if (i === 0 && sinTildesPV(partes[0]).includes('nombre')) return;
    if (!partes[0]) return;
    filas.push({ nombre: partes[0], telefono: partes[1] || null, segmento: reconocerSegmento(partes[2]), producto: reconocerProducto(partes[3]) });
  });
  return filas;
}
async function pvCargarMasiva(texto) {
  const filas = pvParsearMasiva(texto);
  if (!filas.length) { toast('No encontré contactos para cargar'); return; }
  const vistos = new Set(pvContactos().map(c => digitos(c.telefono)).filter(Boolean));
  const nuevas = []; let repetidos = 0;
  for (const f of filas) {
    const d = digitos(f.telefono);
    if (d && vistos.has(d)) { repetidos++; continue; }
    if (d) vistos.add(d);
    nuevas.push(f);
  }
  let cargadas = [];
  try { if (nuevas.length) cargadas = await api.insertarVarios('postventa_contactos', nuevas, 'telefono_digitos'); }
  catch (e) { toast('No se pudo cargar: ' + (e.message || e)); return; }
  repetidos += nuevas.length - cargadas.length;   // los que la base salteó por repetidos
  cargadas.forEach(pvReemplazar);
  S.ui.pv.resultadoMasiva = `${cargadas.length} cargados, ${repetidos} repetidos salteados`;
  S.ui.pv.masiva = true; render(); toast(S.ui.pv.resultadoMasiva);
  const ta = document.getElementById('pv-masiva-txt'); if (ta) ta.value = '';
}

// --- reportes CSV (Excel en español: punto y coma + BOM) ---
const csvNum = (n) => { const v = Math.round((Number(n) || 0) * 100) / 100; return String(v).replace('.', ','); };
const csvPct = (a, b) => b ? (Math.round(a / b * 1000) / 10).toString().replace('.', ',') + '%' : '0%';
function csvCampo(x) { const t = x == null ? '' : String(x); return /[;"\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }
function descargarCSV(nombre, filas) {
  const texto = '﻿' + filas.map(f => f.map(csvCampo).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const PV_COLUMNAS = ['Nombre', 'Teléfono', 'Segmento', 'Producto', 'También compró', 'Canal', 'Contactada', 'Fecha de contacto', 'Respondió', 'Le interesa', 'Viaje', 'Permiso testimonio', 'Recordatorio', 'Próximo contacto', 'Notas', 'Compró en postventa', 'Monto postventa'];
const siNo = (b) => b ? 'Sí' : 'No';
function pvFilaContacto(c) {
  const vs = pvVentasDe(c);
  return [c.nombre, c.telefono || '', c.segmento, c.producto || '', (c.tambien_compro || []).join(' | '), c.canal || '', siNo(c.contactada), fechaLargaCSV(c.contactada_en), siNo(c.respondio), c.interes || '', c.viaje || '',
    siNo(c.permiso_testimonio), siNo(c.recordatorio_enviado), fechaLargaCSV(c.proximo_contacto), c.notas || '', vs.map(v => v.producto).join(' | '), vs.length ? csvNum(vs.reduce((t, v) => t + Number(v.monto), 0)) : ''];
}
function pvReporteSemana(lunes) {
  const dom = sumarDias(lunes, 6), h = hoyISO();
  const enSem = (d) => d && d >= lunes && d <= dom;
  const cs = pvContactos(), vs = pvVentas();
  const cont = cs.filter(c => c.contactada && enSem(c.contactada_en));
  const resp = cs.filter(c => c.respondio && enSem(c.respondio_en));
  const ventas = vs.filter(v => enSem(v.fecha)).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const facturado = ventas.reduce((t, v) => t + Number(v.monto), 0);
  const comision = ventas.reduce((t, v) => t + comisionDe(v), 0);
  const contarPor = (lista, campo, vacio) => { const m = {}; lista.forEach(c => { const k = c[campo] || vacio; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')); };
  const idsVenta = new Set(ventas.map(v => v.contacto_id));
  const trabajados = cs.filter(c => (c.contactada && enSem(c.contactada_en)) || (c.respondio && enSem(c.respondio_en)) || idsVenta.has(c.id));
  const F = [];
  F.push([`Postventa Malenity - semana del ${fechaLargaCSV(lunes)} al ${fechaLargaCSV(dom)}`], []);
  F.push(['Resumen'], ['Contactadas en la semana', cont.length], ['Respondieron en la semana', resp.length], ['Tasa de respuesta', csvPct(resp.length, cont.length)],
    ['Ventas', ventas.length], ['Facturado en postventa ($)', csvNum(facturado)], ['Comisión de la semana ($)', csvNum(comision)], ['Conversión (ventas / contactadas)', csvPct(ventas.length, cont.length)],
    ['Sin contactar (total)', cs.filter(c => !c.contactada).length], ['Para recontactar (vencidos)', cs.filter(c => pvEstado(c, h).recontactar).length], []);
  F.push(['Contactadas por canal', 'Cantidad'], ...contarPor(cont, 'canal', 'Sin canal'), []);
  F.push(['Contactadas por segmento', 'Cantidad'], ...contarPor(cont, 'segmento', 'Sin segmento'), []);
  F.push(['Contactadas por producto', 'Cantidad'], ...contarPor(cont, 'producto', 'Sin producto'), []);
  F.push(['Qué les interesa (respondieron en la semana)', 'Cantidad'], ...contarPor(resp, 'interes', 'Sin dato'), []);
  F.push(['Ventas de la semana'], ['Fecha', 'Persona', 'Producto', 'Monto', 'Comisión', 'Estado'],
    ...ventas.map(v => [fechaLargaCSV(v.fecha), v.contacto_nombre || '', v.producto, csvNum(v.monto), csvNum(comisionDe(v)), pvPagada(v) ? 'Pagada' : 'A pagar']), []);
  F.push(['Contactos trabajados en la semana'], PV_COLUMNAS, ...trabajados.map(pvFilaContacto));
  return F;
}

let registroCache = null;
function vistaRegistro() {
  if (!registroCache) { api.registro().then(r => { registroCache = r || []; render(); }).catch(e => toast(e.message)); return '<div class="vacio">Cargando…</div>'; }
  return `<div class="cabecera"><div><h1>Registro</h1><p class="muted small">Quién hizo qué y cuándo (últimos 200 movimientos, hora de Argentina).</p></div><button class="btn chico" data-act="recargarRegistro">Actualizar</button></div>
  <div class="card">${registroCache.length ? registroCache.map(r => `<div class="log"><time>${esc(fmtHora(r.cuando))}</time><div><b style="font-weight:600">${esc(r.persona_nombre || 'Sistema')}</b> ${esc(r.tabla === 'valores' && r.accion === 'creó' ? 'cargó' : r.tabla === 'roca_semanas' ? 'marcó' : r.accion)} <span class="muted">${esc({ tareas: 'la tarea', rocas: 'la roca', ideas: 'la idea', valores: 'el número', roca_semanas: 'el semáforo', personas: 'a', metricas: 'el número', areas: 'el área', fondos: 'el fondo', vision: 'la', config_analista: 'la configuración del analista', cerebro: 'el cerebro', postventa_contactos: 'el contacto', postventa_ventas: 'la venta de postventa', postventa_config: 'la', postventa_pagos: '' }[r.tabla] || r.tabla)}</span> ${esc(r.descripcion || '')}</div></div>`).join('') : '<div class="vacio">Todavía no hay movimientos.</div>'}</div>`;
}

/* ---------- Reset semanal ---------- */
function vistaReset() {
  const R = S.ui.reset; if (!R.semana) R.semana = semanaReset();
  const sem = R.semana, plan = sumarDias(sem, 7);
  const ms = S.db.metricas.filter(m => m.activa !== false && puedeCargar(m)).sort(porOrden);
  const rs = rocasActivas();
  const listo1 = ms.length && ms.every(m => m.meta == null || valorDe(m.id, sem));
  const listo2 = rs.length && rs.every(r => marcaDe(r.id, sem));
  const pasos = [['1', 'Números', listo1], ['2', 'Rocas', listo2], ['3', 'Planificar', false], ['4', 'Ideas', false]];
  let cuerpo = '';
  if (R.paso === 1) {
    cuerpo = `<div class="card"><h2>1 · Cargá el scorecard</h2><p class="small muted">Semana del ${esc(fmtSemana(sem))}. Los de Meta Ads se van a cargar solos (Fase 2); igual los podés corregir.</p>
    <form data-form="numeros">${ms.map(m => { const v = valorDe(m.id, sem); const c = colorValor(m, v && v.valor);
      return `<div class="reset-fila"><div class="info"><b style="font-weight:500">${esc(m.nombre)}</b><div class="small muted">Meta: ${esc(m.meta == null ? 'sin meta' : fmtNum(m.meta, m.unidad))}${m.fuente === 'meta_ads' ? ' · ⚡ Meta Ads' : ''}</div></div>
      <div class="fila">${c && c !== 'vacia' ? `<span class="chip ${c === 'verde' ? 'ok' : 'bad'}">${c}</span>` : ''}<input class="input-num" type="number" step="any" inputmode="decimal" name="${m.id}" value="${v ? esc(v.valor) : ''}" placeholder="${esc(m.unidad || '')}" aria-label="${esc(m.nombre)}"></div></div>`; }).join('') || '<div class="vacio">No hay números para cargar.</div>'}
    <div class="modal-acciones"><button class="btn pri" type="submit">Guardar y seguir</button></div></form></div>`;
  } else if (R.paso === 2) {
    cuerpo = `<div class="card"><h2>2 · Marcá las rocas</h2><p class="small muted">Semana del ${esc(fmtSemana(sem))}. Verde si cumpliste lo de la semana; rojo si no. Se toleran ${MAX_ROJOS} rojos; al 4.º la roca vuelve a Ideas.</p>
    ${rs.map(r => { const m = marcaDe(r.id, sem);
      return `<div class="reset-fila"><div class="info"><b style="font-weight:500">${esc(r.titulo)}</b><div class="tarea-meta">${chipPersona(r.responsable_id)}${rojosHTML(r)}</div></div>
      <div class="fila"><button class="btn ${m && m.color === 'verde' ? 'sel-ok' : 'ok'}" data-act="semaforo" data-id="${r.id}" data-color="verde">Verde</button><button class="btn ${m && m.color === 'rojo' ? 'sel-bad' : 'bad'}" data-act="semaforo" data-id="${r.id}" data-color="rojo">Rojo</button></div>
      <input class="nota" data-nota="${r.id}" placeholder="Nota (opcional): qué pasó esta semana" value="${esc(m && m.nota || '')}" ${m ? '' : 'disabled'}></div>`; }).join('') || '<div class="vacio">No hay rocas activas.</div>'}
    <div class="modal-acciones"><button class="btn" data-paso="1">Atrás</button><button class="btn pri" data-paso="3">Seguir</button></div></div>`;
  } else if (R.paso === 3) {
    const fin = sumarDias(plan, 6);
    const pendientes = S.db.tareas.filter(t => !t.hecha && (!t.fecha || t.fecha < plan)).sort(ordenTareas);
    const semana = S.db.tareas.filter(t => t.fecha && t.fecha >= plan && t.fecha <= fin).sort(ordenTareas);
    const grupos = areasActivas().map(a => ({ a, ts: semana.filter(t => t.area_id === a.id) })).concat([{ a: null, ts: semana.filter(t => !area(t.area_id)) }]).filter(g => g.ts.length);
    cuerpo = `<div class="card"><h2>3 · Planificá la semana</h2><p class="small muted">Semana del ${esc(fmtSemana(plan))}. Dividí cada roca en pasos chicos, ubicalos en un día y un bloque, y sumá lo de otras áreas de tu vida.</p>
    <div class="fila" style="margin:10px 0"><button class="btn pri" data-act="nuevaTarea" data-fecha="${plan}">+ Tarea para esta semana</button></div>
    ${rocasActivas().map(r => { const n = semana.filter(t => t.roca_id === r.id).length; return `<div class="fila entre small" style="padding:4px 0"><span>⛰ ${esc(r.titulo)}</span><span class="chip ${n ? 'ok' : 'warn'}">${n ? n + ' tareas esta semana' : 'Sin tareas esta semana'}</span></div>`; }).join('')}
    </div>
    <div class="seccion"><h2>La semana, por negocio</h2></div>
    ${grupos.length ? grupos.map(g => `<div class="grupo-titulo">${esc(g.a ? g.a.nombre : 'Sin área')}</div>${listaTareas(g.ts, { area: false, persona: true })}`).join('') : '<div class="vacio">Todavía no hay tareas en esta semana.</div>'}
    ${pendientes.length ? `<div class="seccion"><h2>Pendientes para reubicar (${pendientes.length})</h2></div><p class="small muted" style="margin-top:-6px">Atrasadas o sin fecha. Tocá el lápiz para pasarlas a un día de esta semana.</p>${listaTareas(pendientes, { persona: true })}` : ''}
    <div class="modal-acciones"><button class="btn" data-paso="2">Atrás</button><button class="btn pri" data-paso="4">Seguir</button></div>`;
  } else {
    const is = S.db.ideas.filter(i => i.estado === 'espera').sort((a, b) => (a.creada_en < b.creada_en ? 1 : -1));
    cuerpo = `<div class="card"><h2>4 · Revisá las ideas</h2><p class="small muted">¿Alguna pasa a ser prioridad? ¿Alguna ya no va? Si no hay lugar en el trimestre, que espere.</p>
    <div class="fila" style="margin-top:10px"><button class="btn" data-act="nuevaIdea">+ Idea o problema</button></div></div>
    <div class="grid g2" style="margin-top:12px">${is.map(ideaHTML).join('') || '<div class="vacio">No hay ideas en espera.</div>'}</div>
    <div class="modal-acciones"><button class="btn" data-paso="3">Atrás</button><button class="btn pri" data-act="terminarReset">Terminar reset</button></div>`;
  }
  return `
  <div class="cabecera"><div><h1>Reset semanal</h1><p class="muted small">4 pasos. Roma no se hizo en dos días.</p></div>
  <div class="fila"><button class="btn chico" data-act="semanaReset" data-d="-7" aria-label="Semana anterior">‹</button><span class="small">Semana del <b>${esc(fmtSemana(sem))}</b></span><button class="btn chico" data-act="semanaReset" data-d="7" aria-label="Semana siguiente">›</button></div></div>
  <div class="pasos">${pasos.map(([n, t, l]) => `<button class="paso ${+n === R.paso ? 'activo' : ''} ${l ? 'listo' : ''}" data-paso="${n}"><b>Paso ${n}</b>${t}</button>`).join('')}</div>
  ${cuerpo}`;
}

/* =================== Layout =================== */
function navItems() {
  return Object.entries(VISTAS).filter(([k]) => puedeVer(k)).filter(([k]) => k !== 'scorecard' || S.db.metricas.length || esAdmin());
}
function render() {
  if (!S.yo) return;
  const v = S.db.vision[0] || {};
  const vista = puedeVer(S.vista) ? S.vista : (esPostventa() ? 'postventa' : 'hoy');
  S.vista = vista;
  const cuerpo = { hoy: vistaHoy, reset: vistaReset, rocas: vistaRocas, scorecard: vistaScorecard, tareas: vistaTareas, ideas: vistaIdeas, vision: vistaVision, equipo: vistaEquipo, ajustes: vistaAjustes, registro: vistaRegistro, ventas: vistaVentas, asistente: vistaAsistente, postventa: vistaPostventa }[vista]();
  const abajo = esPostventa() ? [] : esAdmin() ? ['hoy', 'tareas', 'rocas', 'reset'] : ['hoy', 'tareas', 'rocas', 'ideas'];
  const demo = api.modo === 'demo' ? `<div class="demo-bar"><b>Modo prueba</b> · datos de ejemplo en este navegador · Ver como:
    <select data-act-change="verComo" aria-label="Ver como">${[['demo-malena', 'Malena (admin)'], ['demo-asistente', 'Asistente (equipo)'], ['demo-postventa', 'Sofi (postventa)']].map(([u, l]) => `<option value="${u}" ${api.usuarioActual() === u ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <button class="link" data-act="reiniciarDemo">Reiniciar datos</button></div>` : '';
  const scroll = window.scrollY, mismaVista = document.body.dataset.vista === vista;
  $('#app').innerHTML = `<div class="layout">
    <aside class="side"><div class="marca"><div class="monograma">M</div><div><b>Malenity OS</b><small>Malenity World</small></div></div>
      ${navItems().map(([k, x]) => `${k === 'ajustes' ? '<div class="nav-sep"></div>' : ''}<button class="nav-item ${k === vista ? 'activo' : ''}" data-ir="${k}">${icono(k)}${x.t}</button>`).join('')}
      ${esPostventa() ? '' : `<div class="side-card"><span class="flecha">${icono('flecha')}</span><b>Llevalo en el celular</b>Abrí este link en el celu, tocá Compartir y elegí “Agregar a inicio”.</div>`}
      <div class="side-pie"><div class="quien">${esc(S.yo.nombre)}</div><div class="muted tiny">${esAdmin() ? 'Administradora' : esPostventa() ? 'Postventa' : esc(S.yo.puesto || 'Equipo')}</div>${api.modo !== 'demo' ? '<button class="link" data-act="salir">Salir</button>' : ''}</div></aside>
    <main class="main">${demo}
      <div class="topbar">${esPostventa() ? `<div style="flex:1"></div>` : `<div class="vision-bar ${S.visionAbierta ? 'abierta' : ''}"><button data-act="toggleVision" aria-expanded="${S.visionAbierta}"><span class="vb-tag">Visión</span><span class="vb-txt"><b>1 año:</b> ${esc(v.meta_1_anio || '—')} &nbsp;·&nbsp; <b>3 años:</b> ${esc(v.meta_3_anios || '—')}</span></button></div>
        <form class="buscar" data-form="buscar" role="search"><button type="button" data-act="abrirBuscar" aria-label="Buscar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button><input name="q" placeholder="Buscar tareas…" value="${esc(S.ui.tareas.texto || '')}" aria-label="Buscar tareas"></form>`}
        <div class="avatar-top" title="${esc(S.yo.nombre)}">${esc(inicial(S.yo.nombre))}</div></div>
      <div class="contenido">${cuerpo}</div></main>
    ${vista !== 'asistente' && !esPostventa() ? `<button class="fab" data-ir="asistente" aria-label="Abrir el asistente">${icono('chat')}</button>` : ''}
    ${esPostventa() ? '' : `<nav class="bottom">${abajo.map(k => `<button class="${k === vista ? 'activo' : ''}" data-ir="${k}">${icono(k)}${k === 'reset' ? 'Reset' : VISTAS[k].t}</button>`).join('')}<button class="${abajo.includes(vista) ? '' : 'activo'}" data-act="hoja">${icono('mas')}Más</button></nav>`}
    ${S.hoja ? `<div class="modal-fondo" data-act="cerrarHoja" style="align-items:flex-end;background:rgba(18,16,25,.35)"></div><div class="hoja">${navItems().filter(([k]) => !abajo.includes(k)).map(([k, x]) => `<button class="nav-item ${k === vista ? 'activo' : ''}" data-ir="${k}">${icono(k)}${x.t}</button>`).join('')}
      <div class="nav-sep"></div><div class="small muted" style="padding:4px 12px">${esc(S.yo.nombre)}</div>${api.modo !== 'demo' ? '<button class="nav-item" data-act="salir">Salir</button>' : ''}</div>` : ''}
  </div>`;
  document.body.dataset.vista = vista;
  document.querySelectorAll('.tabla-wrap').forEach(w => { w.scrollLeft = w.scrollWidth; });
  if (mismaVista) window.scrollTo(0, scroll);
  if (vista === 'asistente') scrollChat();
}

/* =================== Formularios =================== */
function modal(html) {
  const raiz = $('#modal-raiz');
  raiz.innerHTML = `<div class="modal-fondo" data-cerrar-fondo><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  const primer = raiz.querySelector('input:not([type=hidden]),textarea,select'); if (primer && window.innerWidth > 700) primer.focus();
  return raiz;
}
const cerrarModal = () => { $('#modal-raiz').innerHTML = ''; };

function confirmar(msg, si = 'Sí, seguir') {
  return new Promise(res => {
    const r = modal(`<h2>¿Seguro?</h2><p>${esc(msg)}</p><div class="modal-acciones"><button class="btn" data-r="0">Cancelar</button><button class="btn pri" data-r="1">${esc(si)}</button></div>`);
    r.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { cerrarModal(); res(b.dataset.r === '1'); });
  });
}

/* campos: [{k, l, tipo, ops:[[v,l]], req, ayuda}] */
function formulario({ titulo, campos, valores = {}, guardar, borrar, textoGuardar = 'Guardar', intro = '' }) {
  const campo = (c) => {
    const v = valores[c.k] == null ? '' : valores[c.k];
    const ayuda = c.ayuda ? `<small>${c.ayuda}</small>` : '';
    if (c.tipo === 'check') return `<label class="campo check-campo"><input type="checkbox" name="${c.k}" ${v ? 'checked' : ''}><span>${esc(c.l)}</span></label>${ayuda}`;
    let input;
    if (c.tipo === 'textarea') input = `<textarea name="${c.k}" ${c.req ? 'required' : ''}>${esc(v)}</textarea>`;
    else if (c.tipo === 'select') input = `<select name="${c.k}" ${c.req ? 'required' : ''}>${c.ops.map(([ov, ol]) => `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select>`;
    else input = `<input type="${c.tipo || 'text'}" name="${c.k}" value="${esc(v)}" ${c.tipo === 'number' ? 'step="any" inputmode="decimal"' : ''} ${c.req ? 'required' : ''} ${c.pattern ? `pattern="${c.pattern}"` : ''} ${c.placeholder ? `placeholder="${esc(c.placeholder)}"` : ''}>`;
    return `<label class="campo"><span>${esc(c.l)}${c.req ? ' *' : ''}</span>${input}${ayuda}</label>`;
  };
  const r = modal(`<h2>${esc(titulo)}</h2>${intro}<form>${campos.map(campo).join('')}
    <div class="modal-acciones">${borrar ? '<button type="button" class="btn bad izq" data-borrar>Borrar</button>' : ''}<button type="button" class="btn" data-cancelar>Cancelar</button><button class="btn pri" type="submit">${esc(textoGuardar)}</button></div></form>`);
  const form = r.querySelector('form');
  r.querySelector('[data-cancelar]').onclick = cerrarModal;
  if (borrar) r.querySelector('[data-borrar]').onclick = async () => { cerrarModal(); if (await confirmar('Se borra para siempre.', 'Borrar')) borrar(); };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const out = {};
    campos.forEach(c => {
      const el = form.elements[c.k];
      if (c.tipo === 'check') out[c.k] = el.checked;
      else if (c.tipo === 'number') out[c.k] = el.value === '' ? null : Number(el.value);
      else out[c.k] = el.value.trim() === '' ? null : el.value.trim();
    });
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    const ok = await guardar(out);
    if (ok === false) { btn.disabled = false; return; }
    cerrarModal();
  };
}

const opsPersonas = (vacio) => (vacio ? [['', vacio]] : []).concat(personasActivas().map(p => [p.id, p.nombre + (p.estado === 'a_contratar' ? ' (a contratar)' : '')]));
const opsAreas = (vacio = 'Sin área') => [['', vacio]].concat(areasActivas().map(a => [a.id, a.nombre]));
const opsRocas = () => [['', 'No aporta a una roca']].concat(rocasActivas().map(r => [r.id, r.titulo]));

function formTarea(t = {}) {
  const auto = t.origen === 'automatica';
  formulario({
    titulo: t.id ? 'Editar tarea' : 'Nueva tarea',
    intro: auto ? `<div class="aviso" style="margin-bottom:12px"><span>⚡ Tarea automática. <b>Regla:</b> ${esc(t.regla || '')}${t.disparador ? ` · <b>Número:</b> ${esc(t.disparador)}` : ''}</span></div>` : '',
    valores: Object.assign({ responsable_id: S.yo.id }, t),
    campos: [
      { k: 'titulo', l: 'Qué hay que hacer', req: true, placeholder: 'Un paso chico y concreto' },
      { k: 'detalle', l: 'Detalle', tipo: 'textarea' },
      { k: 'responsable_id', l: 'Responsable (uno solo)', tipo: 'select', ops: opsPersonas(), req: true },
      { k: 'area_id', l: 'Negocio / área', tipo: 'select', ops: opsAreas() },
      { k: 'roca_id', l: 'Roca a la que aporta', tipo: 'select', ops: opsRocas() },
      { k: 'fecha', l: 'Fecha (opcional)', tipo: 'date' },
      { k: 'bloque', l: 'Bloque de trabajo', tipo: 'select', ops: [['', 'Sin bloque']].concat(BLOQUES.map(b => [b, b])) },
    ],
    guardar: (v) => {
      if (v.roca_id && !v.area_id) v.area_id = (roca(v.roca_id) || {}).area_id || null;
      return hacer(() => t.id ? api.actualizar('tareas', t.id, v) : api.insertar('tareas', v), t.id ? 'Tarea guardada' : 'Tarea creada');
    },
    borrar: t.id ? () => hacer(() => api.borrar('tareas', t.id), 'Tarea borrada') : null,
  });
}

async function chequearLimite(trimestre, excluir) {
  const n = S.db.rocas.filter(r => r.estado === 'activa' && r.trimestre === trimestre && r.id !== excluir).length;
  if (n < MAX_ROCAS) return true;
  return confirmar(`Ya hay ${n} rocas activas en ${trimestre}. Traction recomienda entre 3 y 5 para poder cumplirlas. Si la cargás, quedan ${n + 1}. ¿La cargo igual?`, 'Cargar igual');
}
function formRoca(r = {}, idea = null) {
  const qDef = (idea && idea.para_cuando) || trimestreSiguiente(trimestreDe(hoyISO()));
  formulario({
    titulo: r.id ? 'Editar roca' : idea ? 'Pasar idea a roca' : 'Nueva roca',
    intro: idea ? `<p class="small muted">Definí la medida de éxito, el deadline y el por qué. Después dividila en tareas semanales.</p>` : '',
    valores: Object.assign({ trimestre: qDef, responsable_id: S.yo.id, estado: 'activa' }, idea ? { titulo: idea.titulo, area_id: idea.area_id } : {}, r),
    campos: [
      { k: 'titulo', l: 'Roca', req: true },
      { k: 'se_cumple_si', l: 'Se cumple si… (medida de éxito)', req: true, tipo: 'textarea' },
      { k: 'por_que', l: 'Por qué', tipo: 'textarea' },
      { k: 'responsable_id', l: 'Responsable (una sola persona)', tipo: 'select', ops: opsPersonas(), req: true },
      { k: 'area_id', l: 'Negocio / área', tipo: 'select', ops: opsAreas() },
      { k: 'trimestre', l: 'Trimestre', req: true, pattern: '\\d{4}-T[1-4]', ayuda: 'Formato: 2027-T1 (enero a marzo), 2027-T2 (abril a junio)…' },
      { k: 'inicio', l: 'Inicio', tipo: 'date', ayuda: 'Si lo dejás vacío, el primer día del trimestre.' },
      { k: 'deadline', l: 'Deadline', tipo: 'date', ayuda: 'Si lo dejás vacío, el último día del trimestre.' },
    ].concat(r.id ? [{ k: 'estado', l: 'Estado', tipo: 'select', ops: [['activa', 'Activa'], ['cumplida', 'Cumplida'], ['devuelta', 'Volvió a Ideas'], ['cancelada', 'Cancelada']] }] : []),
    guardar: async (v) => {
      const [qi, qf] = rangoTrimestre(v.trimestre);
      v.inicio = v.inicio || qi; v.deadline = v.deadline || qf;
      const pasaActiva = (v.estado || 'activa') === 'activa' && (r.estado !== 'activa' || r.trimestre !== v.trimestre);
      if (pasaActiva && !(await chequearLimite(v.trimestre, r.id))) return false;
      if (r.id) return hacer(() => api.actualizar('rocas', r.id, v), 'Roca guardada');
      if (idea) v.idea_id = idea.id;
      v.orden = S.db.rocas.filter(x => x.trimestre === v.trimestre).length + 1;
      S.ui.rocas.trimestre = v.trimestre;
      return hacer(async () => { await api.insertar('rocas', v); if (idea) await api.actualizar('ideas', idea.id, { estado: 'en_roca' }); }, idea ? 'La idea ya es una roca. Ahora dividila en tareas.' : 'Roca creada');
    },
    borrar: r.id ? () => hacer(() => api.borrar('rocas', r.id), 'Roca borrada') : null,
  });
}
function formIdea(i = {}) {
  formulario({
    titulo: i.id ? 'Editar idea' : 'Nueva idea o problema',
    valores: Object.assign({ tipo: 'idea' }, i),
    campos: [
      { k: 'titulo', l: 'Título', req: true },
      { k: 'detalle', l: 'Detalle (cuanto más, mejor)', tipo: 'textarea' },
      { k: 'tipo', l: 'Tipo', tipo: 'select', ops: [['idea', 'Idea'], ['problema', 'Problema']] },
      { k: 'area_id', l: 'Negocio / área', tipo: 'select', ops: opsAreas() },
      { k: 'para_cuando', l: 'Para cuándo (opcional)', placeholder: '2027-T2', pattern: '\\d{4}-T[1-4]' },
    ].concat(i.id ? [{ k: 'estado', l: 'Estado', tipo: 'select', ops: [['espera', 'En espera'], ['en_roca', 'Ya es roca'], ['descartada', 'Descartada'], ['resuelta', 'Resuelta']] }] : []),
    guardar: (v) => hacer(() => i.id ? api.actualizar('ideas', i.id, v) : api.insertar('ideas', v), i.id ? 'Idea guardada' : 'Idea sumada'),
    borrar: i.id && esAdmin() ? () => hacer(() => api.borrar('ideas', i.id), 'Idea borrada') : null,
  });
}
function formMetrica(m = {}) {
  formulario({
    titulo: m.id ? 'Editar número' : 'Nuevo número del scorecard',
    valores: Object.assign({ sentido: 'mayor', activa: true, responsable_id: S.yo.id, fuente: 'manual' }, m),
    campos: [
      { k: 'nombre', l: 'Número', req: true },
      { k: 'meta', l: 'Meta semanal', tipo: 'number', ayuda: 'Vacío = sin meta (no se pinta de color).' },
      { k: 'sentido', l: 'Está bien si es…', tipo: 'select', ops: [['mayor', 'Igual o mayor que la meta'], ['menor', 'Igual o menor que la meta']] },
      { k: 'unidad', l: 'Unidad', placeholder: 'USD, mochilas, miembros…' },
      { k: 'para_que', l: 'Para qué' },
      { k: 'responsable_id', l: 'Responsable (carga el número)', tipo: 'select', ops: opsPersonas(), req: true },
      { k: 'area_id', l: 'Negocio / área', tipo: 'select', ops: opsAreas() },
      { k: 'fuente', l: 'De dónde sale', tipo: 'select', ops: [['manual', 'Se carga a mano'], ['meta_ads', 'Meta Ads (automático en Fase 2)']] },
      { k: 'es_plata', l: 'Es plata: solo lo ve la administradora y quien tenga “ve la plata”', tipo: 'check' },
      { k: 'activa', l: 'Visible en el scorecard', tipo: 'check' },
      { k: 'orden', l: 'Orden', tipo: 'number' },
    ],
    guardar: (v) => hacer(() => m.id ? api.actualizar('metricas', m.id, v) : api.insertar('metricas', v), 'Número guardado'),
    borrar: m.id ? () => hacer(() => api.borrar('metricas', m.id), 'Número borrado') : null,
  });
}
function formFondo(f = {}) {
  formulario({
    titulo: f.id ? 'Editar fondo' : 'Nuevo fondo',
    valores: Object.assign({ calculo: 'suma_anio', anio: +hoyISO().slice(0, 4) + 1 }, f),
    campos: [
      { k: 'nombre', l: 'Nombre', req: true },
      { k: 'metrica_id', l: 'Se calcula con el número', tipo: 'select', ops: S.db.metricas.map(m => [m.id, m.nombre]), req: true },
      { k: 'calculo', l: 'Cálculo', tipo: 'select', ops: Object.entries(CALCULOS) },
      { k: 'anio', l: 'Año (para “suma del año”)', tipo: 'number' },
      { k: 'meta', l: 'Meta', tipo: 'number' },
      { k: 'unidad', l: 'Unidad', placeholder: 'USD' },
      { k: 'para_que', l: 'Para qué' },
      { k: 'orden', l: 'Orden', tipo: 'number' },
    ],
    guardar: (v) => hacer(() => f.id ? api.actualizar('fondos', f.id, v) : api.insertar('fondos', v), 'Fondo guardado'),
    borrar: f.id ? () => hacer(() => api.borrar('fondos', f.id), 'Fondo borrado') : null,
  });
}
function formArea(a = {}) {
  formulario({
    titulo: a.id ? 'Editar área' : 'Nueva área',
    valores: Object.assign({ color: '#B5423C', activa: true }, a),
    campos: [
      { k: 'nombre', l: 'Nombre', req: true },
      { k: 'que_vende', l: 'Qué vende' },
      { k: 'para_que', l: 'Para qué es la plata' },
      { k: 'color', l: 'Color', tipo: 'color' },
      { k: 'orden', l: 'Orden', tipo: 'number' },
      { k: 'activa', l: 'Visible', tipo: 'check' },
    ],
    guardar: (v) => hacer(() => a.id ? api.actualizar('areas', a.id, v) : api.insertar('areas', v), 'Área guardada'),
    borrar: a.id ? () => hacer(() => api.borrar('areas', a.id), 'Área borrada') : null,
  });
}
function formPersona(p = {}) {
  const yoMisma = p.id === S.yo.id;
  formulario({
    titulo: p.id ? 'Editar persona' : 'Nueva persona',
    intro: '<p class="small muted">Con el mail que pongas acá, la persona crea su cuenta (o entra con Google) y queda conectada a este puesto.</p>',
    valores: Object.assign({ rol: 'equipo', estado: 'activa' }, p),
    campos: [
      { k: 'nombre', l: 'Nombre', req: true },
      { k: 'puesto', l: 'Puesto', placeholder: 'Asistente Malenity Shop' },
      { k: 'responsabilidades', l: 'Responsabilidades (separadas por comas)', tipo: 'textarea' },
      { k: 'email', l: 'Mail para entrar', tipo: 'email' },
      { k: 'estado', l: 'Estado', tipo: 'select', ops: [['activa', 'Activa'], ['a_contratar', 'A contratar'], ['inactiva', 'Inactiva (no puede entrar)']] },
    ].concat(yoMisma ? [] : [
      { k: 'rol', l: 'Permisos', tipo: 'select', ops: [['equipo', 'Equipo: sus tareas, rocas, visión, ideas y sus números'], ['postventa', 'Asistente de postventa: ve solo Postventa'], ['admin', 'Administradora: ve y edita todo']] },
      { k: 've_plata', l: 'Puede ver la plata (ganancia neta y fondos)', tipo: 'check' },
    ]).concat([{ k: 'orden', l: 'Orden', tipo: 'number' }]),
    guardar: (v) => { if (v.email) v.email = v.email.toLowerCase(); return hacer(() => p.id ? api.actualizar('personas', p.id, v) : api.insertar('personas', v), 'Persona guardada'); },
    borrar: p.id && !yoMisma ? () => hacer(() => api.borrar('personas', p.id), 'Persona borrada') : null,
  });
}
function formVision() {
  const v = S.db.vision[0] || { id: 1 };
  formulario({
    titulo: 'Editar visión', valores: v,
    campos: [
      { k: 'meta_mensual', l: 'Meta general', tipo: 'textarea' },
      { k: 'meta_1_anio', l: 'Meta a 1 año', tipo: 'textarea' },
      { k: 'meta_3_anios', l: 'Meta a 3 años', tipo: 'textarea' },
      { k: 'mindset', l: 'Mindset', tipo: 'textarea' },
    ],
    guardar: (x) => hacer(() => api.actualizar('vision', 1, Object.assign(x, { actualizado_en: new Date().toISOString() })), 'Visión guardada'),
  });
}
function formValor(m, sem) {
  const v = valorDe(m.id, sem);
  formulario({
    titulo: m.nombre,
    intro: `<p class="small muted">Semana del ${esc(fmtSemana(sem))}. Meta: ${esc(m.meta == null ? 'sin meta' : fmtNum(m.meta, m.unidad))}.${v && v.fuente === 'meta_ads' ? ' Este número vino de Meta Ads' + (v.corregido ? ' y ya fue corregido.' : '; si lo cambiás queda marcado como corregido.') : ''}</p>`,
    valores: { valor: v ? v.valor : null },
    campos: [{ k: 'valor', l: m.unidad ? `Valor (${m.unidad})` : 'Valor', tipo: 'number', ayuda: 'Dejalo vacío y guardá para borrarlo.' }],
    guardar: (x) => hacer(() => x.valor == null ? (v ? api.borrarSemana('valores', { metrica_id: m.id, semana: sem }) : null) : api.guardarSemana('valores', { metrica_id: m.id, semana: sem, valor: x.valor }), 'Número guardado'),
  });
}
function formMarcarRoca(r, sem) {
  const sems = semanasRoca(r); if (!sems.includes(sem)) sems.push(sem); sems.sort();
  const m = marcaDe(r.id, sem);
  formulario({
    titulo: 'Semáforo de la semana', intro: `<p class="small"><b>${esc(r.titulo)}</b><br><span class="muted">${esc(r.se_cumple_si)}</span></p>`,
    valores: { semana: sem, color: m ? m.color : 'verde', nota: m ? m.nota : '' },
    campos: [
      { k: 'semana', l: 'Semana', tipo: 'select', ops: sems.map((s, i) => [s, `Semana ${i + 1} · ${fmtSemana(s)}`]) },
      { k: 'color', l: '¿Cumpliste lo de la semana?', tipo: 'select', ops: [['verde', 'Verde: sí'], ['rojo', 'Rojo: no'], ['', 'Sin marcar (borrar)']] },
      { k: 'nota', l: 'Nota', tipo: 'textarea' },
    ],
    guardar: async (x) => {
      if (!x.color) { await hacer(() => api.borrarSemana('roca_semanas', { roca_id: r.id, semana: x.semana }), 'Marca borrada'); return; }
      return marcarSemana(r, x.semana, x.color, x.nota);
    },
  });
}
async function marcarSemana(r, sem, color, nota) {
  const prev = marcaDe(r.id, sem);
  if (color === 'rojo' && (!prev || prev.color !== 'rojo') && rojosDe(r.id) >= MAX_ROJOS) {
    if (!(await confirmar(`Este sería el 4.º rojo de “${r.titulo}”. Según tu regla, la roca sale de las prioridades y vuelve a Ideas. ¿Lo marco?`, 'Marcar rojo'))) return false;
  }
  const fila = { roca_id: r.id, semana: sem, color };
  if (nota !== undefined) fila.nota = nota;
  await hacer(() => api.guardarSemana('roca_semanas', fila));
  const ahora = roca(r.id);
  if (ahora && ahora.estado === 'devuelta' && r.estado === 'activa') toast('4.º rojo: la roca volvió a Ideas. Liberaste lugar para otra prioridad.');
  else toast(color === 'verde' ? 'Verde ✓' : 'Rojo marcado');
}

/* =================== Acciones =================== */
const ACC = {
  async tildar(d) { const t = S.db.tareas.find(x => x.id === d.id); if (!t) return; await hacer(() => api.actualizar('tareas', t.id, { hecha: !t.hecha }), t.hecha ? 'Tarea reabierta' : '¡Hecha! Un paso más.'); },
  nuevaTarea(d) { formTarea({ fecha: d.fecha === 'hoy' ? hoyISO() : d.fecha || null, roca_id: d.roca || null, area_id: d.roca ? (roca(d.roca) || {}).area_id : null }); },
  editarTarea(d) { formTarea(S.db.tareas.find(x => x.id === d.id)); },
  nuevaRoca() { formRoca(); },
  editarRoca(d) { formRoca(roca(d.id)); },
  marcarRoca(d) { formMarcarRoca(roca(d.id), d.semana); },
  async semaforo(d) { const r = roca(d.id); const m = marcaDe(r.id, S.ui.reset.semana); await marcarSemana(r, S.ui.reset.semana, d.color, m ? m.nota : undefined); },
  nuevaIdea() { formIdea(); },
  editarIdea(d) { formIdea(S.db.ideas.find(x => x.id === d.id)); },
  ideaARoca(d) { formRoca({}, S.db.ideas.find(x => x.id === d.id)); },
  descartarIdea(d) { hacer(() => api.actualizar('ideas', d.id, { estado: 'descartada' }), 'Idea descartada'); },
  reactivarIdea(d) { hacer(() => api.actualizar('ideas', d.id, { estado: 'espera' }), 'Volvió a Ideas'); },
  nuevaMetrica() { formMetrica(); },
  editarMetrica(d) { formMetrica(metrica(d.id)); },
  cargarValor(d) { formValor(metrica(d.id), d.semana); },
  nuevoFondo() { formFondo(); },
  editarFondo(d) { formFondo(S.db.fondos.find(x => x.id === d.id)); },
  nuevaArea() { formArea(); },
  editarArea(d) { formArea(area(d.id)); },
  nuevaPersona() { formPersona(); },
  editarPersona(d) { formPersona(persona(d.id)); },
  editarVision() { formVision(); },
  toggleVision() { S.visionAbierta = !S.visionAbierta; render(); },
  pvToggleMasiva() { S.ui.pv.masiva = !S.ui.pv.masiva; render(); },
  pvCargarMasiva() { pvCargarMasiva((document.getElementById('pv-masiva-txt') || {}).value); },
  async pvVender(d) {
    const monto = Number((document.querySelector(`[data-pv-venta-monto="${d.id}"]`) || {}).value);
    const producto = (document.querySelector(`[data-pv-venta-prod="${d.id}"]`) || {}).value;
    if (!monto || monto <= 0) { toast('Poné el monto de la venta'); return; }
    const c = pvContactos().find(x => x.id === d.id);
    try { const v = await api.insertar('postventa_ventas', { contacto_id: d.id, contacto_nombre: c ? c.nombre : null, producto, monto }); S.db.postventa_ventas.unshift(v); render(); toast('Venta registrada'); }
    catch (e) { toast('No se pudo registrar: ' + (e.message || e)); }
  },
  pvQuitarTambien(d) { const c = pvContactos().find(x => x.id === d.id); if (c) pvActualizar(c.id, { tambien_compro: (c.tambien_compro || []).filter(p => p !== d.p) }); },
  async pvPagar() {
    if (!S.ui.pv.confirmarPago) { S.ui.pv.confirmarPago = true; render(); clearTimeout(S.ui.pv.tPago); S.ui.pv.tPago = setTimeout(() => { S.ui.pv.confirmarPago = false; if (S.vista === 'postventa') render(); }, 8000); return; }
    S.ui.pv.confirmarPago = false;
    await hacer(() => api.rpc('postventa_marcar_pagadas'), 'Comisiones marcadas como pagadas');
  },
  pvDescargarSemana() { if (!esAdmin()) return; const l = S.ui.pv.semana || pvSemanas()[0]; descargarCSV(`postventa-semana-${l}.csv`, pvReporteSemana(l)); },
  pvDescargarBase() { if (!esAdmin()) return; descargarCSV(`postventa-base-${hoyISO()}.csv`, [PV_COLUMNAS, ...pvContactos().map(pvFilaContacto)]); },
  async pvBorrarContacto(d) { const c = pvContactos().find(x => x.id === d.id); if (c && await confirmar(`Se borra “${c.nombre}” para siempre.`, 'Borrar')) hacer(() => api.borrar('postventa_contactos', d.id), 'Contacto borrado'); },
  async pvBorrarVenta(d) { if (await confirmar('Se borra esta venta y su comisión.', 'Borrar')) hacer(() => api.borrar('postventa_ventas', d.id), 'Venta borrada'); },
  chatNuevo() { CHAT.mensajes = []; CHAT.error = ''; guardarChat(); render(); },
  chatSugerencia(d) { const ta = document.querySelector('.chat-form textarea'); if (d.t.includes('…')) { ta.value = d.t.replace('…', ''); ta.focus(); } else enviarChat(d.t); },
  chatAprobar(d) { aprobarPropuesta(+d.i); },
  chatCancelar(d) { const m = CHAT.mensajes[+d.i]; if (m && !m.estado) { m.estado = 'cancelada'; guardarChat(); render(); scrollChat(); } },
  otraFrase() { S.ui.fraseOffset = (S.ui.fraseOffset || 0) + 1; render(); },
  calMes(d) { const m = S.ui.calMes || hoyISO().slice(0, 7); const f = fechaUTC(m + '-15'); f.setUTCMonth(f.getUTCMonth() + Number(d.d)); S.ui.calMes = f.toISOString().slice(0, 7); render(); },
  calDia(d) { S.ui.calDia = S.ui.calDia === d.f ? null : d.f; render(); },
  abrirBuscar(d, el) { const f = el.closest('.buscar'); f.classList.add('abierto'); f.querySelector('input').focus(); },
  limpiarBusqueda() { S.ui.tareas.texto = ''; render(); },
  toggleReporte() { S.ui.reporteAbierto = !S.ui.reporteAbierto; render(); },
  editarAnalista() { formAnalista(); },
  editarCerebro() { formCerebro(); },
  hoja() { S.hoja = !S.hoja; render(); },
  cerrarHoja() { S.hoja = false; render(); },
  semanaReset(d) { S.ui.reset.semana = sumarDias(S.ui.reset.semana, +d.d); render(); },
  terminarReset() { S.ui.reset.paso = 1; S.vista = 'hoy'; render(); window.scrollTo(0, 0); toast('Reset listo. ¡Buena semana!'); },
  recargarRegistro() { registroCache = null; render(); },
  async reiniciarDemo() { if (await confirmar('Vuelven los datos de ejemplo y se pierde lo que cargaste en modo prueba.', 'Reiniciar')) { api.reiniciar(); await refrescar(); render(); toast('Datos de ejemplo reiniciados'); } },
  async salir() { await api.salir(); location.reload(); },
};

document.addEventListener('click', (e) => {
  if (e.target.matches('[data-cerrar-fondo]')) { cerrarModal(); return; }
  const ir = e.target.closest('[data-ir]');
  if (ir) { S.vista = ir.dataset.ir; S.hoja = false; if (S.vista === 'registro') registroCache = null; render(); window.scrollTo(0, 0); try { history.replaceState(null, '', '#' + S.vista); } catch (_) {} return; }
  const paso = e.target.closest('[data-paso]');
  if (paso) { S.ui.reset.paso = +paso.dataset.paso; render(); window.scrollTo(0, 0); return; }
  const el = e.target.closest('[data-act]');
  if (el && ACC[el.dataset.act] && !el.closest('#modal-raiz')) { e.preventDefault(); ACC[el.dataset.act](el.dataset, el); }
});
let pvTimer;
document.addEventListener('input', (e) => {
  if (e.target.dataset.pvf === 'q') { clearTimeout(pvTimer); pvTimer = setTimeout(() => { S.ui.pv.q = e.target.value; render(); const el = document.getElementById('pv-buscar'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250); }
});
document.addEventListener('change', async (e) => {
  const t = e.target, ds = t.dataset;
  if (ds.pvf && ds.pvf !== 'q') { S.ui.pv[ds.pvf] = t.value; render(); return; }
  if (ds.pvCheck) { pvActualizar(ds.id, { [ds.pvCheck]: t.checked }); return; }
  if (ds.pvCampo) {
    if (ds.pvCampo === 'nombre' && !t.value.trim()) { t.value = (pvContactos().find(x => x.id === ds.id) || {}).nombre || ''; return; }
    if (ds.pvCampo === 'telefono') { const d = digitos(t.value); if (d && pvContactos().some(c => c.id !== ds.id && digitos(c.telefono) === d)) { toast('Ya hay otro contacto con ese teléfono'); t.value = (pvContactos().find(x => x.id === ds.id) || {}).telefono || ''; return; } }
    pvActualizar(ds.id, { [ds.pvCampo]: t.value.trim() === '' ? null : t.value.trim() }, 'Guardado'); return;
  }
  if (t.matches('[data-pv-tambien]')) { const c = pvContactos().find(x => x.id === ds.id); if (c && t.value) pvActualizar(c.id, { tambien_compro: [...(c.tambien_compro || []), t.value] }); return; }
  if (t.matches('[data-pv-pct]')) { const v = Number(t.value); if (!(v >= 0 && v <= 100)) { toast('El porcentaje va de 0 a 100'); return; } hacer(() => api.actualizar('postventa_config', 1, { comision_pct: v, actualizado_en: new Date().toISOString() }), `Comisión: ${v}% para las ventas nuevas`); return; }
  const f = e.target.dataset.filtro;
  if (f) { const [a, b] = f.split('.'); S.ui[a][b] = e.target.value; render(); return; }
  const n = e.target.dataset.nota;
  if (n) { const r = roca(n); const m = marcaDe(n, S.ui.reset.semana); if (m) await hacer(() => api.guardarSemana('roca_semanas', { roca_id: r.id, semana: m.semana, color: m.color, nota: e.target.value.trim() || null }), 'Nota guardada'); return; }
  const a = e.target.dataset.actChange;
  if (a === 'tema') { aplicarTema(e.target.value); return; }
  if (a === 'verComo') { api.cambiarUsuario(e.target.value); S.yoId = await api.vincular(); await refrescar(); S.vista = 'hoy'; render(); }
});
document.addEventListener('submit', async (e) => {
  if (e.target.dataset.form === 'pvAlta') {
    e.preventDefault(); const f = e.target.elements;
    const ok = await pvAgregar({ nombre: f.nombre.value.trim(), telefono: f.telefono.value.trim() || null, segmento: f.segmento.value, producto: f.producto.value || null });
    if (ok) e.target.reset(); return;
  }
  if (e.target.dataset.form === 'chat') { e.preventDefault(); const ta = e.target.elements.t; const v = ta.value; ta.value = ''; enviarChat(v); return; }
  if (e.target.dataset.form === 'buscar') {
    e.preventDefault();
    S.ui.tareas.texto = (e.target.elements.q.value || '').trim();
    if (S.ui.tareas.texto) S.ui.tareas.estado = 'todas';
    S.vista = 'tareas'; render(); window.scrollTo(0, 0); return;
  }
  if (e.target.dataset.form !== 'numeros') return;
  e.preventDefault();
  const sem = S.ui.reset.semana; const cambios = [];
  [...e.target.elements].filter(x => x.name).forEach(x => {
    const m = metrica(x.name); const v = valorDe(x.name, sem);
    if (x.value === '' && !v) return;
    if (v && x.value !== '' && Number(x.value) === Number(v.valor)) return;
    cambios.push(x.value === '' ? () => api.borrarSemana('valores', { metrica_id: m.id, semana: sem }) : () => api.guardarSemana('valores', { metrica_id: m.id, semana: sem, valor: Number(x.value) }));
  });
  S.ui.reset.paso = 2;
  await hacer(async () => { for (const c of cambios) await c(); }, cambios.length ? 'Números guardados' : null);
  window.scrollTo(0, 0);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') cerrarModal();
  if (e.key === 'Enter' && !e.shiftKey && e.target.matches && e.target.matches('.chat-form textarea')) { e.preventDefault(); e.target.form.requestSubmit(); }
});

/* =================== Tema =================== */
function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function aplicarTema(t) {
  try { localStorage.setItem('malenity-os-tema', t); } catch (e) {}
  if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
}
aplicarTema(leer('malenity-os-tema') || 'auto');

/* =================== Entrar =================== */
function pantallaLogin(modo = 'entrar', msg = '') {
  const T = { entrar: 'Entrar', crear: 'Crear cuenta', olvide: 'Recuperar contraseña', nueva: 'Nueva contraseña' };
  $('#app').innerHTML = `<div class="login"><div class="card"><div class="monograma">M</div><h1>Malenity OS</h1><div class="sub">Malenity World</div>
    <form id="f-login">
      ${modo !== 'nueva' ? '<label class="campo"><span>Mail</span><input type="email" name="email" required autocomplete="email"></label>' : ''}
      ${modo !== 'olvide' ? `<label class="campo"><span>${modo === 'nueva' ? 'Nueva contraseña' : 'Contraseña'}</span><input type="password" name="pass" required minlength="8" autocomplete="${modo === 'entrar' ? 'current-password' : 'new-password'}"></label>` : ''}
      ${modo === 'crear' ? '<p class="small muted" style="margin-top:-4px">Usá el mismo mail con el que te invitaron. Mínimo 8 caracteres.</p>' : ''}
      <button class="btn pri" type="submit">${T[modo]}</button>
      <div class="error">${esc(msg)}</div>
    </form>
    ${modo === 'entrar' || modo === 'crear' ? '<div class="separador">o</div><button class="btn" id="b-google">Entrar con Google</button>' : ''}
    <div class="fila entre" style="margin-top:16px">
      ${modo === 'entrar' ? '<button class="link" data-modo="crear">Crear cuenta</button><button class="link" data-modo="olvide">Me olvidé la contraseña</button>' : modo !== 'nueva' ? '<button class="link" data-modo="entrar">Volver a entrar</button>' : ''}
    </div></div></div>`;
  document.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => pantallaLogin(b.dataset.modo));
  const g = $('#b-google'); if (g) g.onclick = async () => { const { error } = await api.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }); if (error) pantallaLogin(modo, error.message); };
  $('#f-login').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target; const email = f.email && f.email.value.trim().toLowerCase(); const pass = f.pass && f.pass.value;
    f.querySelector('button').disabled = true;
    const red = location.origin + location.pathname;
    let r;
    if (modo === 'entrar') r = await api.sb.auth.signInWithPassword({ email, password: pass });
    if (modo === 'crear') { r = await api.sb.auth.signUp({ email, password: pass, options: { emailRedirectTo: red } }); if (!r.error && !r.data.session) return pantallaLogin('entrar', 'Listo. Te mandamos un mail para confirmar la cuenta; tocá el link y después entrá.'); }
    if (modo === 'olvide') { r = await api.sb.auth.resetPasswordForEmail(email, { redirectTo: red }); if (!r.error) return pantallaLogin('entrar', 'Si el mail existe, te llegó un link para cambiar la contraseña.'); }
    if (modo === 'nueva') { r = await api.sb.auth.updateUser({ password: pass }); if (!r.error) { toast('Contraseña cambiada'); return iniciar(); } }
    if (r && r.error) {
      const m = /Invalid login/i.test(r.error.message) ? 'Mail o contraseña incorrectos.' : /confirm/i.test(r.error.message) ? 'Falta confirmar la cuenta: revisá tu mail.' : r.error.message;
      pantallaLogin(modo, m);
    }
  };
}
function pantallaSinAcceso(email) {
  $('#app').innerHTML = `<div class="login"><div class="card"><div class="monograma">M</div><h1>Todavía no tenés acceso</h1>
    <p class="small" style="text-align:center">Entraste como <b>${esc(email || '')}</b>, pero ese mail no está invitado al equipo.</p>
    <p class="small muted" style="text-align:center">Pedile a Malena que te agregue en <b>Equipo</b> con este mismo mail y después tocá “Reintentar”.</p>
    <div class="modal-acciones" style="justify-content:center"><button class="btn" id="b-salir">Salir</button><button class="btn pri" id="b-re">Reintentar</button></div></div></div>`;
  $('#b-salir').onclick = async () => { await api.salir(); location.reload(); };
  $('#b-re').onclick = () => iniciar();
}

let iniciando = false;
async function iniciar() {
  if (iniciando) return; iniciando = true;
  try {
    const u = await api.sesion();
    if (!u) { pantallaLogin(); return; }
    S.yoId = await api.vincular();
    if (!S.yoId) { pantallaSinAcceso(u.email); return; }
    await refrescar();
    if (!S.yo) { pantallaSinAcceso(u.email); return; }
    const h = location.hash.slice(1); if (puedeVer(h)) S.vista = h;
    if (esPostventa()) S.vista = 'postventa';
    render();
  } catch (e) {
    console.error(e);
    $('#app').innerHTML = `<div class="login"><div class="card"><h1>Algo falló</h1><p class="small">${esc(e.message || e)}</p><button class="btn pri" onclick="location.reload()">Reintentar</button></div></div>`;
  } finally { iniciando = false; }
}

function cargarScript(src) { return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); }); }

(async function arrancar() {
  const cfg = window.MALENITY_CONFIG || {};
  if (cfg.supabaseUrl && cfg.supabaseKey) {
    try { await cargarScript(SUPABASE_CDN); } catch (e) { $('#app').innerHTML = `<div class="login"><div class="card"><h1>Sin conexión</h1><p class="small">No se pudo cargar la app. Revisá internet y recargá.</p></div></div>`; return; }
    api = crearSupabase(cfg);
    api.sb.auth.onAuthStateChange((ev) => {
      if (ev === 'PASSWORD_RECOVERY') pantallaLogin('nueva');
      else if (ev === 'SIGNED_IN' && !S.yo) setTimeout(iniciar, 0);
    });
  } else {
    api = window.MalenityDemo;
  }
  iniciar();
})();
})();
