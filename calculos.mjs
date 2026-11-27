// Malenity OS · Analista diario: cálculos y reglas (todo en código, sin IA).
// Funciones puras: reciben filas de Meta y la configuración, devuelven números y alertas.

export const DEFAULTS = {
  hora: 5,
  cuenta_id: '1911759556428224',
  excluir_campanas: ['PARLIAMO CAMP 1'],
  comision: 0.085,
  costo_conversion: 0,
  max_tareas: 4,
  area: 'Malenity Digital · Argentina',
  productos: [
    { nombre: "Girando l'Italia", contiene: ['GIRANDO', 'GIR'], no_contiene: [] },
    { nombre: 'Inglés para viajar', contiene: ['ING'], no_contiene: [] },
    { nombre: 'Italiano para viajar', contiene: ['ITA'], no_contiene: ['GIR'] },
  ],
  metricas: {
    ganancia_semana: 'Ganancia neta Malenity Digital Argentina por semana',
    ganancia_diaria: 'Ganancia neta diaria de anuncios (promedio semanal)',
  },
  ia: { activa: true, modelo: 'claude-opus-5-5', esfuerzo: 'medium' },
  reglas: {
    gasto_cortado: { activa: true, pct: 0.5 },
    landing: { activa: true, caida: 0.5, min_visitas: 80 },
    checkout: { activa: true, min_pct: 0.35, dias: 3, min_iniciados: 10 },
    ticket: { activa: true, caida: 0.15, min_ventas: 3 },
    sustraccion: { activa: true, gasto_min: 20, palabras_mofu: ['MOFU', 'MF'] },
    ganador: { activa: true, cpa_ratio: 0.5, max_share: 0.25, min_ventas: 2 },
    dependencia: { activa: true, share: 0.75, gasto_min_campana: 20 },
    bajar: { activa: true, dias: 3 },
    escalar: { activa: true, dia_semana: 1, subir: 0.2, dias_sin_cambios: 3 },
  },
};

export const CAMPOS_META = [
  'date', 'account_id', 'campaign', 'campaign_id', 'ad_name', 'ad_id',
  'spend', 'impressions', 'inline_link_clicks', 'actions_landing_page_view',
  'actions_initiate_checkout', 'actions_purchase', 'action_values_purchase', 'campaign_daily_budget',
];

// --- configuración: lo guardado en la base, completado con los valores por defecto
export function mezclar(base, extra) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return extra === undefined || extra === null ? base : extra;
  const out = { ...base };
  for (const k of Object.keys(extra || {})) out[k] = k in base ? mezclar(base[k], extra[k]) : extra[k];
  return out;
}

// --- fechas (Argentina)
const TZ = 'America/Argentina/Buenos_Aires';
export const hoyAR = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
export const horaAR = (d = new Date()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(d)) % 24;
export const sumarDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const diaSemana = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay();
export const lunesDe = (iso) => sumarDias(iso, -((diaSemana(iso) + 6) % 7));
const rango = (desde, hasta) => { const out = []; for (let d = desde; d <= hasta; d = sumarDias(d, 1)) out.push(d); return out; };

// --- formato
export const usd = (v) => v == null || !isFinite(v) ? '—' : 'USD ' + new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
export const pct = (v) => v == null || !isFinite(v) ? '—' : new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(v * 100) + '%';
const r2 = (v) => v == null || !isFinite(v) ? null : Math.round(v * 100) / 100;
const r4 = (v) => v == null || !isFinite(v) ? null : Math.round(v * 10000) / 10000;

// --- filas de Meta → formato propio
const num = (x) => { const n = Number(x); return isFinite(n) ? n : 0; };
export function normalizar(filas, cfg) {
  const excluir = new Set((cfg.excluir_campanas || []).map((c) => c.trim().toUpperCase()));
  return filas
    .filter((f) => !cfg.cuenta_id || !f.account_id || String(f.account_id) === String(cfg.cuenta_id))
    .filter((f) => !excluir.has(String(f.campaign || '').trim().toUpperCase()))
    .map((f) => ({
      fecha: String(f.date).slice(0, 10),
      campana: String(f.campaign || '(sin nombre)'),
      campana_id: String(f.campaign_id || f.campaign || ''),
      anuncio: String(f.ad_name || '(sin nombre)'),
      anuncio_id: String(f.ad_id || f.ad_name || ''),
      gasto: num(f.spend),
      impresiones: num(f.impressions),
      clics: num(f.inline_link_clicks),
      visitas: num(f.actions_landing_page_view),
      iniciados: num(f.actions_initiate_checkout),
      ventas: num(f.actions_purchase),
      valor: num(f.action_values_purchase),
      presupuesto: f.campaign_daily_budget == null || f.campaign_daily_budget === '' ? null : num(f.campaign_daily_budget) / 100,
      producto: producto(String(f.campaign || ''), cfg),
    }));
}
export function producto(campana, cfg) {
  const c = campana.toUpperCase();
  for (const p of cfg.productos || []) {
    const si = (p.contiene || []).some((x) => x && c.includes(String(x).toUpperCase()));
    const no = (p.no_contiene || []).some((x) => x && c.includes(String(x).toUpperCase()));
    if (si && !no) return p.nombre;
  }
  return 'Otros';
}

// --- métricas de un grupo de filas
export function metricas(filas, cfg) {
  const s = filas.reduce((a, f) => {
    for (const k of ['gasto', 'impresiones', 'clics', 'visitas', 'iniciados', 'ventas', 'valor']) a[k] += f[k];
    return a;
  }, { gasto: 0, impresiones: 0, clics: 0, visitas: 0, iniciados: 0, ventas: 0, valor: 0 });
  const div = (a, b) => (b > 0 ? a / b : null);
  const neto = 1 - cfg.comision;
  const ticket = div(s.valor, s.ventas);
  return {
    gasto: r2(s.gasto), ventas: s.ventas, valor: r2(s.valor), impresiones: s.impresiones, clics: s.clics, visitas: s.visitas, iniciados: s.iniciados,
    ticket: r2(ticket),
    cpa: r2(div(s.gasto, s.ventas)),
    ctr: r4(div(s.clics, s.impresiones)),
    cpc: r2(div(s.gasto, s.clics)),
    cpm: r2(div(s.gasto * 1000, s.impresiones)),
    pct_inicia: r4(div(s.iniciados, s.visitas)),
    pct_compra: r4(div(s.ventas, s.iniciados)),
    ganancia: r2(s.valor * neto - s.gasto * (1 + (cfg.costo_conversion || 0))),
    cpa_equilibrio: r2(ticket == null ? null : ticket * neto),
  };
}

const agrupar = (filas, clave) => filas.reduce((m, f) => { (m[f[clave]] = m[f[clave]] || []).push(f); return m; }, {});

// --- análisis completo
export function analizar(filasMeta, cfgEntrada, opciones = {}) {
  const cfg = mezclar(DEFAULTS, cfgEntrada || {});
  const R = cfg.reglas;
  const hoy = opciones.hoy || hoyAR();
  const ayer = sumarDias(hoy, -1);
  const dias7 = rango(sumarDias(ayer, -6), ayer);
  const diasP7 = rango(sumarDias(ayer, -13), sumarDias(ayer, -7));
  const diasBase = rango(sumarDias(ayer, -7), sumarDias(ayer, -1)); // 7 días antes de ayer (para comparar "ayer")
  const filas = normalizar(filasMeta, cfg);
  const en = (dias) => { const s = new Set(dias); return filas.filter((f) => s.has(f.fecha)); };
  const M = (fs) => metricas(fs, cfg);

  const f7 = en(dias7), fP7 = en(diasP7), fAyer = en([ayer]), fBase = en(diasBase);
  const cuenta = { ayer: M(fAyer), d7: M(f7), p7: M(fP7), base7: M(fBase) };

  // por producto
  const productos = {};
  const nombresProd = [...new Set(filas.map((f) => f.producto))];
  for (const p of nombresProd) {
    const de = (fs) => fs.filter((f) => f.producto === p);
    const d3 = en(rango(sumarDias(ayer, -(R.checkout.dias - 1)), ayer)).filter((f) => f.producto === p);
    productos[p] = { ayer: M(de(fAyer)), d7: M(de(f7)), p7: M(de(fP7)), base7: M(de(fBase)), checkout_dias: M(d3) };
  }

  // por campaña
  const campanas = {};
  for (const [id, fs] of Object.entries(agrupar(filas, 'campana_id'))) {
    const nombre = fs[fs.length - 1].campana;
    const porDia = {};
    for (const d of rango(sumarDias(ayer, -(R.bajar.dias - 1)), ayer)) porDia[d] = M(fs.filter((f) => f.fecha === d));
    const pres = fs.filter((f) => f.presupuesto != null).sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0];
    campanas[id] = {
      id, nombre, producto: fs[0].producto,
      ayer: M(fs.filter((f) => f.fecha === ayer)), d7: M(fs.filter((f) => dias7.includes(f.fecha))), p7: M(fs.filter((f) => diasP7.includes(f.fecha))),
      dias: porDia, presupuesto: pres ? pres.presupuesto : null,
    };
  }

  // por anuncio
  const anuncios = {};
  const ultimos2 = [sumarDias(ayer, -1), ayer];
  for (const [id, fs] of Object.entries(agrupar(filas, 'anuncio_id'))) {
    const d7 = M(fs.filter((f) => dias7.includes(f.fecha)));
    const p7 = M(fs.filter((f) => diasP7.includes(f.fecha)));
    anuncios[id] = {
      id, nombre: fs[fs.length - 1].anuncio, campana_id: fs[0].campana_id, campana: fs[fs.length - 1].campana, producto: fs[0].producto,
      d7, p7, gasto_ult2: r2(fs.filter((f) => ultimos2.includes(f.fecha)).reduce((s, f) => s + f.gasto, 0)),
      share: null,
    };
  }
  for (const a of Object.values(anuncios)) {
    const c = campanas[a.campana_id];
    a.share = c && c.d7.gasto > 0 ? r4(a.d7.gasto / c.d7.gasto) : null;
  }

  // --- reglas
  const alertas = [];
  const add = (a) => alertas.push(Object.assign({ urgente: false, fecha: hoy, monto: 0 }, a));
  const prodsConAlertaWeb = new Set();

  // 1. Gasto cortado
  if (R.gasto_cortado.activa) {
    const prom = (cuenta.base7.gasto || 0) / 7;
    const g = cuenta.ayer.gasto || 0;
    if ((prom > 0 && g < R.gasto_cortado.pct * prom) || (prom === 0 && g === 0)) {
      add({ regla: 'gasto_cortado', clave: 'gasto_cortado:cuenta', urgente: true, monto: r2(prom * 7),
        titulo: 'Cargá saldo en Meta y revisá el estado de las campañas',
        disparador: `Ayer se gastó ${usd(g)} contra un promedio de ${usd(prom)} por día (7 días anteriores)`,
        nombre_regla: 'Gasto cortado' });
    }
  }
  for (const [p, d] of Object.entries(productos)) {
    if (p === 'Otros') continue;
    // 2. Landing rota
    if (R.landing.activa && d.ayer.visitas >= R.landing.min_visitas && d.base7.pct_inicia > 0 && d.ayer.pct_inicia < R.landing.caida * d.base7.pct_inicia) {
      prodsConAlertaWeb.add(p);
      add({ regla: 'landing', clave: `landing:${p}`, monto: r2((d.d7.valor || 0) / 7 * 3), producto: p,
        titulo: `Compra de prueba en la landing de ${p}: algo se rompió entre la página y el checkout`,
        disparador: `Ayer inició el pago el ${pct(d.ayer.pct_inicia)} de ${d.ayer.visitas} visitas (promedio 7 días: ${pct(d.base7.pct_inicia)})`,
        nombre_regla: 'Landing rota' });
    }
    // 3. Checkout
    const ck = d.checkout_dias;
    if (R.checkout.activa && ck.iniciados >= R.checkout.min_iniciados && ck.pct_compra != null && ck.pct_compra < R.checkout.min_pct) {
      prodsConAlertaWeb.add(p);
      const perdidas = Math.max(0, R.checkout.min_pct * ck.iniciados - ck.ventas) * (d.d7.ticket || ck.ticket || 0);
      add({ regla: 'checkout', clave: `checkout:${p}`, monto: r2(perdidas), producto: p,
        titulo: `Compra de prueba en el checkout de ${p}`,
        disparador: `En ${R.checkout.dias} días: ${ck.ventas} compras de ${ck.iniciados} pagos iniciados (${pct(ck.pct_compra)}, mínimo ${pct(R.checkout.min_pct)})`,
        nombre_regla: 'Checkout' });
    }
    // 4. Ticket que cae
    if (R.ticket.activa && d.d7.ventas >= R.ticket.min_ventas && d.p7.ventas >= R.ticket.min_ventas && d.p7.ticket > 0 && d.d7.ticket < d.p7.ticket * (1 - R.ticket.caida)) {
      add({ regla: 'ticket', clave: `ticket:${p}`, monto: r2((d.p7.ticket - d.d7.ticket) * d.d7.ventas), producto: p,
        titulo: `Revisá los upsells de ${p}: el ticket bajó de ${usd(d.p7.ticket)} a ${usd(d.d7.ticket)}`,
        disparador: `Ticket promedio 7 días ${usd(d.d7.ticket)} contra ${usd(d.p7.ticket)} los 7 anteriores (${pct(d.d7.ticket / d.p7.ticket - 1)})`,
        nombre_regla: 'Ticket que cae' });
    }
  }

  const proxLunes = diaSemana(hoy) === 1 ? hoy : sumarDias(lunesDe(hoy), 7);
  const dependenciaPorProducto = new Set();
  for (const a of Object.values(anuncios)) {
    const c = campanas[a.campana_id];
    // 5. Sustracción
    if (R.sustraccion.activa && a.d7.gasto > R.sustraccion.gasto_min && a.d7.ventas === 0 && a.gasto_ult2 > 0) {
      const esMofu = (R.sustraccion.palabras_mofu || []).some((w) => a.nombre.toUpperCase().includes(String(w).toUpperCase()));
      if (esMofu && c && c.d7.ventas > 0) {
        add({ regla: 'sustraccion', clave: `sustraccion:${a.id}`, monto: a.d7.gasto, producto: a.producto, fecha: proxLunes,
          titulo: `Revisalo el lunes: ${a.nombre} (MOFU sin ventas propias)`,
          disparador: `${usd(a.d7.gasto)} en 7 días y 0 ventas; su campaña “${a.campana}” vendió ${c.d7.ventas} (los MOFU abren audiencia para los BOFU)`,
          nombre_regla: 'Sustracción (MOFU)' });
      } else {
        add({ regla: 'sustraccion', clave: `sustraccion:${a.id}`, monto: a.d7.gasto, producto: a.producto,
          titulo: `Apagá ${a.nombre}`,
          disparador: `${usd(a.d7.gasto)} en 7 días y 0 ventas (campaña “${a.campana}”)`,
          nombre_regla: 'Sustracción' });
      }
    }
    if (!c) continue;
    // 6. Ganador con poco presupuesto
    if (R.ganador.activa && a.d7.ventas >= R.ganador.min_ventas && c.d7.cpa && a.d7.cpa != null && a.d7.cpa < R.ganador.cpa_ratio * c.d7.cpa && a.share != null && a.share < R.ganador.max_share) {
      add({ regla: 'ganador', clave: `ganador:${a.id}`, monto: r2(a.d7.ganancia > 0 ? a.d7.ganancia : a.d7.valor), producto: a.producto,
        titulo: `Grabá 2 ganchos nuevos para ${a.nombre}: mismo video, otros primeros 3 segundos`,
        disparador: `CPA ${usd(a.d7.cpa)} contra ${usd(c.d7.cpa)} de su campaña, con solo el ${pct(a.share)} del gasto`,
        nombre_regla: 'Ganador con poco presupuesto' });
    }
    // 7. Dependencia de un anuncio (una por producto)
    if (R.dependencia.activa && c.d7.gasto >= R.dependencia.gasto_min_campana && a.share != null && a.share > R.dependencia.share && !dependenciaPorProducto.has(a.producto)) {
      dependenciaPorProducto.add(a.producto);
      add({ regla: 'dependencia', clave: `dependencia:${a.producto}`, monto: r2(a.d7.gasto * 0.25), producto: a.producto,
        titulo: `Grabá un concepto nuevo para ${a.producto}`,
        disparador: `“${a.nombre}” se lleva el ${pct(a.share)} del gasto de “${c.nombre}” (${usd(a.d7.gasto)} en 7 días)`,
        nombre_regla: 'Dependencia de un anuncio' });
    }
  }

  for (const c of Object.values(campanas)) {
    // 8. Bajar
    const dias = Object.entries(c.dias);
    if (R.bajar.activa && dias.length >= R.bajar.dias && dias.every(([, m]) => m.gasto > 0 && m.ganancia < 0)) {
      const perdida = dias.reduce((s, [, m]) => s + m.ganancia, 0);
      add({ regla: 'bajar', clave: `bajar:${c.id}`, monto: r2(-perdida), producto: c.producto,
        titulo: `Revisá o volvé al presupuesto anterior de ${c.nombre}`,
        disparador: `Ganancia neta negativa ${R.bajar.dias} días seguidos: ${dias.map(([d, m]) => `${d.slice(8)}/${d.slice(5, 7)} ${usd(m.ganancia)}`).join(' · ')}`,
        nombre_regla: 'Bajar' });
    }
  }

  // 9. Escalar (solo el día configurado, una por semana)
  if (R.escalar.activa && diaSemana(hoy) === R.escalar.dia_semana && !opciones.escalarEstaSemana) {
    const historial = opciones.presupuestosPrevios || []; // [{fecha, presupuestos:{id: valor}}]
    const candidatas = Object.values(campanas).filter((c) => {
      if (!(c.d7.ganancia > 0 && c.d7.cpa != null && c.d7.cpa_equilibrio != null && c.d7.cpa < c.d7.cpa_equilibrio)) return false;
      if (prodsConAlertaWeb.has(c.producto)) return false;
      if (c.ayer.gasto <= 0) return false;
      const previos = historial.filter((h) => h.fecha >= sumarDias(hoy, -R.escalar.dias_sin_cambios) && h.presupuestos && c.id in h.presupuestos);
      return previos.every((h) => h.presupuestos[c.id] === c.presupuesto);
    }).sort((a, b) => b.d7.ganancia - a.d7.ganancia);
    const c = candidatas[0];
    if (c) {
      const sinHistorial = !historial.some((h) => h.presupuestos && c.id in h.presupuestos);
      add({ regla: 'escalar', clave: `escalar:${c.id}`, monto: c.d7.ganancia, producto: c.producto,
        titulo: `Subí ${Math.round(R.escalar.subir * 100)}% el presupuesto de ${c.nombre}`,
        disparador: `Ganancia neta 7 días ${usd(c.d7.ganancia)}, CPA ${usd(c.d7.cpa)} (equilibrio ${usd(c.d7.cpa_equilibrio)})${c.presupuesto ? `, presupuesto ${usd(c.presupuesto)}/día` : ''}${sinHistorial ? '. Todavía no tengo historial para confirmar que no cambió en 3 días: chequealo vos' : ''}`,
        nombre_regla: 'Escalar' });
    }
  }

  // orden: urgentes primero, después por plata en juego
  alertas.sort((a, b) => (b.urgente - a.urgente) || (b.monto - a.monto));

  // revisión semanal de anuncios (para el consejo de los lunes)
  const revision = { ganadores: [], perdedores: [], sin_entrega: [] };
  for (const a of Object.values(anuncios)) {
    const c = campanas[a.campana_id];
    if (a.p7.gasto > 1 && a.d7.gasto < 1) revision.sin_entrega.push(a.nombre);
    else if (a.d7.ventas > 0 && c && c.d7.cpa_equilibrio && a.d7.cpa < c.d7.cpa_equilibrio) revision.ganadores.push(`${a.nombre} (CPA ${usd(a.d7.cpa)})`);
    else if (a.d7.gasto > 5 && (a.d7.ventas === 0 || (c && c.d7.cpa_equilibrio && a.d7.cpa > c.d7.cpa_equilibrio))) revision.perdedores.push(`${a.nombre} (${usd(a.d7.gasto)}, ${a.d7.ventas} ventas)`);
  }

  for (const k of Object.keys(revision)) revision[k] = [...new Set(revision[k])].slice(0, 15);

  const presupuestos = Object.fromEntries(Object.values(campanas).map((c) => [c.id, c.presupuesto]));
  return { cfg, hoy, ayer, cuenta, productos, campanas, anuncios, alertas, revision, presupuestos, filas: filas.length };
}

// --- ventas reales (Impultienda): fecha en hora de Argentina
export const fechaAR = (ts) => hoyAR(new Date(ts));
export function ventasReales(ventas, cfgEntrada, opciones = {}) {
  const cfg = mezclar(DEFAULTS, cfgEntrada || {});
  const hoy = opciones.hoy || hoyAR();
  const ayer = sumarDias(hoy, -1);
  const neto = 1 - cfg.comision;
  const filas = (ventas || []).filter((v) => v.aprobada_en).map((v) => ({
    fecha: fechaAR(v.aprobada_en), total: Number(v.total) || 0, moneda: v.moneda || 'USD',
    argentina: String(v.pais || '').toUpperCase() === 'AR',
    producto: producto(String(v.producto || ''), cfg), utm_id: v.utm_id ? String(v.utm_id) : null,
    post: !!v.es_post_compra,
  }));
  const rangoDe = (a, b) => { const out = new Set(); for (let d = a; d <= b; d = sumarDias(d, 1)) out.add(d); return out; };
  const ventanas = { ayer: rangoDe(ayer, ayer), ultimos_7: rangoDe(sumarDias(ayer, -6), ayer), anteriores_7: rangoDe(sumarDias(ayer, -13), sumarDias(ayer, -7)) };
  const resumir = (fs) => {
    const ordenes = fs.filter((f) => !f.post).length;
    const valor = fs.reduce((s, f) => s + f.total, 0);
    return { ventas: ordenes, upsells_post_compra: fs.length - ordenes, valor: r2(valor), ticket: r2(ordenes ? valor / ordenes : null), neto_despues_comision: r2(valor * neto) };
  };
  const out = { desde: opciones.desde || null, monedas: [...new Set(filas.map((f) => f.moneda))], argentina: {}, resto_del_mundo: {}, por_producto: {}, por_campana_7: {} };
  for (const [k, dias] of Object.entries(ventanas)) {
    const en = filas.filter((f) => dias.has(f.fecha));
    out.argentina[k] = resumir(en.filter((f) => f.argentina));
    out.resto_del_mundo[k] = resumir(en.filter((f) => !f.argentina));
    for (const p of new Set(en.map((f) => f.producto))) {
      out.por_producto[p] = out.por_producto[p] || {};
      out.por_producto[p][k] = resumir(en.filter((f) => f.producto === p));
    }
  }
  for (const f of filas.filter((x) => ventanas.ultimos_7.has(x.fecha) && x.utm_id)) {
    const c = (out.por_campana_7[f.utm_id] = out.por_campana_7[f.utm_id] || { ventas: 0, valor: 0 });
    if (!f.post) c.ventas++; c.valor = r2(c.valor + f.total);
  }
  // cobertura: si el buzón empezó a recibir después del inicio de una ventana, esa ventana está incompleta
  out.cobertura = Object.fromEntries(Object.entries(ventanas).map(([k, dias]) => [k, !out.desde || out.desde <= [...dias][0] ? 'completa' : 'parcial (el buzón empezó el ' + out.desde + ')']));
  return out;
}
export function gananciaSemanaReal(ventas, cfgEntrada, lunes, gastoMeta) {
  const cfg = mezclar(DEFAULTS, cfgEntrada || {});
  const dias = new Set(); for (let d = lunes; d <= sumarDias(lunes, 6); d = sumarDias(d, 1)) dias.add(d);
  const valor = (ventas || []).filter((v) => v.aprobada_en && dias.has(fechaAR(v.aprobada_en)) && String(v.pais || '').toUpperCase() === 'AR')
    .reduce((s, v) => s + (Number(v.total) || 0), 0);
  const ganancia = r2(valor * (1 - cfg.comision) - (gastoMeta || 0) * (1 + (cfg.costo_conversion || 0)));
  return { semana: lunes, ganancia, diaria: r2(ganancia / 7), valor: r2(valor) };
}

// --- ganancia de una semana completa (lunes a domingo) para el scorecard
export function gananciaSemana(filasMeta, cfgEntrada, lunes) {
  const cfg = mezclar(DEFAULTS, cfgEntrada || {});
  const dias = new Set(rango(lunes, sumarDias(lunes, 6)));
  const fs = normalizar(filasMeta, cfg).filter((f) => dias.has(f.fecha));
  const m = metricas(fs, cfg);
  return { semana: lunes, ganancia: m.ganancia, diaria: r2(m.ganancia / 7), gasto: m.gasto, dias_con_datos: new Set(fs.map((f) => f.fecha)).size };
}

// --- resumen en texto (sin IA, siempre disponible)
export function resumen(a) {
  const c = a.cuenta;
  const linea = (t, m) => `${t}: gasto ${usd(m.gasto)} · ${m.ventas} ventas · ganancia neta ${usd(m.ganancia)}${m.cpa != null ? ` · CPA ${usd(m.cpa)}` : ''}`;
  const out = [linea(`Ayer (${a.ayer.slice(8)}/${a.ayer.slice(5, 7)})`, c.ayer), linea('Últimos 7 días', c.d7), linea('7 días anteriores', c.p7)];
  const prods = Object.entries(a.productos).filter(([, d]) => d.d7.gasto > 0 || d.d7.ventas > 0);
  if (prods.length) {
    out.push('', 'Por producto (7 días):');
    for (const [p, d] of prods) out.push(`• ${p}: gasto ${usd(d.d7.gasto)} · ${d.d7.ventas} ventas · ticket ${usd(d.d7.ticket)} · CPA ${usd(d.d7.cpa)} (equilibrio ${usd(d.d7.cpa_equilibrio)}) · ganancia ${usd(d.d7.ganancia)}`);
  }
  if (a.reales) {
    const R = a.reales, ar = R.argentina, mu = R.resto_del_mundo;
    out.push('', 'Ventas reales (Impultienda):');
    out.push(`• Argentina · ayer: ${ar.ayer.ventas} ventas por ${usd(ar.ayer.valor)} · 7 días: ${ar.ultimos_7.ventas} por ${usd(ar.ultimos_7.valor)} (ticket ${usd(ar.ultimos_7.ticket)})`);
    if (mu.ultimos_7.ventas || mu.ayer.ventas) out.push(`• Resto del mundo · ayer: ${mu.ayer.ventas} ventas por ${usd(mu.ayer.valor)} · 7 días: ${mu.ultimos_7.ventas} por ${usd(mu.ultimos_7.valor)}`);
    const realAR7 = (ar.ultimos_7.valor || 0) * (1 - a.cfg.comision) - (a.cuenta.d7.gasto || 0) * (1 + (a.cfg.costo_conversion || 0));
    out.push(`• Ganancia neta real Argentina 7 días: ${usd(realAR7)} (contra ${usd(a.cuenta.d7.ganancia)} según Meta) · Meta se atribuye ${a.cuenta.d7.ventas} compras y hubo ${ar.ultimos_7.ventas + mu.ultimos_7.ventas} ventas reales`);
    if (R.cobertura.ultimos_7 !== 'completa') out.push(`  (ojo: ${R.cobertura.ultimos_7})`);
  }
  out.push('', a.alertas.length ? `Alertas: ${a.alertas.map((x) => x.nombre_regla).join(', ')}.` : 'Sin alertas hoy.');
  return out.join('\n');
}

// --- números compactos para guardar y para la IA
export function numerosParaIA(a) {
  const recorte = (m) => ({ gasto: m.gasto, ventas: m.ventas, valor: m.valor, ticket: m.ticket, cpa: m.cpa, cpa_equilibrio: m.cpa_equilibrio, ganancia: m.ganancia, ctr: m.ctr, cpc: m.cpc, cpm: m.cpm, pct_inicia: m.pct_inicia, pct_compra: m.pct_compra });
  return {
    hoy: a.hoy, ayer: a.ayer, es_lunes: diaSemana(a.hoy) === 1,
    moneda: 'USD', comision: a.cfg.comision, costo_conversion: a.cfg.costo_conversion,
    cuenta: { ayer: recorte(a.cuenta.ayer), ultimos_7: recorte(a.cuenta.d7), anteriores_7: recorte(a.cuenta.p7) },
    productos: Object.fromEntries(Object.entries(a.productos).map(([p, d]) => [p, { ayer: recorte(d.ayer), ultimos_7: recorte(d.d7), anteriores_7: recorte(d.p7) }])),
    campanas: Object.values(a.campanas).filter((c) => c.d7.gasto > 0 || c.p7.gasto > 0).map((c) => ({ nombre: c.nombre, producto: c.producto, presupuesto_diario: c.presupuesto, ayer: recorte(c.ayer), ultimos_7: recorte(c.d7), anteriores_7: recorte(c.p7) })),
    anuncios: Object.values(a.anuncios).filter((x) => x.d7.gasto > 0).sort((x, y) => y.d7.gasto - x.d7.gasto).slice(0, 25)
      .map((x) => ({ nombre: x.nombre, campana: x.campana, producto: x.producto, parte_del_gasto: x.share, ultimos_7: recorte(x.d7) })),
    alertas: a.alertas.map((x) => ({ regla: x.nombre_regla, accion: x.titulo, numero: x.disparador, plata_en_juego: x.monto, urgente: x.urgente })),
    revision_semanal: diaSemana(a.hoy) === 1 ? a.revision : undefined,
    ventas_reales_impultienda: a.reales ? {
      nota: 'Ventas reales cobradas (Impultienda), por fecha de pago, en USD. Las compras de "cuenta"/"campanas" son las que se atribuye Meta. Si "cobertura" dice parcial, ese período está incompleto.',
      ...a.reales,
      por_campana_7: Object.fromEntries(Object.entries(a.reales.por_campana_7).map(([id, v]) => [(a.campanas[id] || {}).nombre || 'campaña ' + id, { ...v, gasto_meta_7: (a.campanas[id] || { d7: {} }).d7.gasto ?? null, cpa_real: (a.campanas[id] && v.ventas) ? r2(a.campanas[id].d7.gasto / v.ventas) : null }])),
    } : undefined,
  };
}
