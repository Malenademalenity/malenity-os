// Malenity OS · Analista diario de Meta Ads
// Corre en GitHub Actions. Lee Meta (vía Windsor, solo lectura), calcula en código,
// crea tareas automáticas, carga el scorecard y escribe el consejo del día.
//
// Claves (solo como secretos de GitHub): WINDSOR_API_KEY, SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY.
//
// IMPORTANTE: el repositorio es público y los registros de GitHub Actions también.
// Este script NO imprime números ni nombres del negocio: solo cantidades y estados.

import fs from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import {
  DEFAULTS, CAMPOS_META, mezclar, hoyAR, horaAR, sumarDias, lunesDe, diaSemana,
  analizar, gananciaSemana, gananciaSemanaReal, ventasReales, resumen, numerosParaIA,
} from './calculos.mjs';

const env = process.env;
const SIMULACRO = env.SIMULACRO === '1';      // prueba local: no escribe nada, muestra todo
const FORZAR = env.FORZAR === 'true' || SIMULACRO;
const log = (...a) => console.log(...a);
const logPrivado = (...a) => { if (SIMULACRO) console.log(...a); };

// ---------------------------------------------------------------- Supabase
function cabeceras(extra = {}) {
  const k = env.SUPABASE_SERVICE_ROLE_KEY || '';
  const h = { apikey: k, 'Content-Type': 'application/json', ...extra };
  if (k.startsWith('eyJ')) h.Authorization = 'Bearer ' + k; // clave "service_role" clásica
  return h;
}
async function sb(metodo, ruta, cuerpo, prefer) {
  if (SIMULACRO) { logPrivado(`[simulacro] ${metodo} ${ruta}`, cuerpo ? JSON.stringify(cuerpo).slice(0, 300) : ''); return []; }
  const url = env.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/' + ruta;
  const r = await fetch(url, { method: metodo, headers: cabeceras(prefer ? { Prefer: prefer } : { Prefer: 'return=representation' }), body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const texto = await r.text();
  if (!r.ok) throw new Error(`Supabase ${metodo} ${ruta.split('?')[0]} respondió ${r.status}: ${texto.slice(0, 200)}`);
  return texto ? JSON.parse(texto) : [];
}
const q = (v) => encodeURIComponent(v);

// ---------------------------------------------------------------- Windsor (Meta)
async function traerMeta(desde, hasta) {
  if (SIMULACRO && env.META_ARCHIVO) {
    const j = JSON.parse(fs.readFileSync(env.META_ARCHIVO, 'utf8'));
    return Array.isArray(j) ? j : j.data;
  }
  if (!env.WINDSOR_API_KEY) throw new Error('Falta el secreto WINDSOR_API_KEY');
  const url = 'https://connectors.windsor.ai/facebook?' + new URLSearchParams({
    api_key: env.WINDSOR_API_KEY, date_from: desde, date_to: hasta, fields: CAMPOS_META.join(','),
  });
  let ultimo;
  for (let intento = 1; intento <= 3; intento++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(180000) });
      const texto = await r.text();
      if (r.status === 401 || r.status === 403) throw Object.assign(new Error(`Windsor rechazó la clave (${r.status})`), { final: true });
      if (!r.ok) throw new Error(`Windsor respondió ${r.status}`);
      let j;
      try { j = JSON.parse(texto); } catch { throw new Error('Windsor no devolvió datos válidos'); }
      const filas = Array.isArray(j) ? j : j.data;
      if (!Array.isArray(filas)) throw new Error('Windsor respondió sin la lista de datos' + (j && j.error ? `: ${String(j.error).slice(0, 120)}` : ''));
      return filas;
    } catch (e) {
      ultimo = e;
      if (e.final) break;
      log(`Windsor: intento ${intento} falló (${e.message}).`);
      if (intento < 3) await new Promise((ok) => setTimeout(ok, 20000 * intento));
    }
  }
  throw ultimo;
}

// ---------------------------------------------------------------- IA (consejo del día)
const MODELOS_CON_FALLBACK = ['claude-opus-5-5', 'claude-opus-5', 'claude-fable-5-2', 'claude-fable-5-1', 'claude-sonnet-5-5'];
const INSTRUCCIONES = `Sos el analista de anuncios de Malenity World y escribís el consejo del día para Malena, la dueña.
Escribí en español rioplatense, cálido y directo, como una socia que sabe de números.

Reglas que no se rompen:
- Usá SOLO los números del JSON que te paso. Están calculados en código. No inventes, no estimes y no recalcules; si un dato no está, no lo menciones.
- Montos en USD, con el formato del JSON (podés redondear a enteros).
- "ganancia" es ganancia neta: valor de compras menos la comisión menos el gasto.
- Las alertas ya vienen ordenadas por plata en juego: respetá ese orden.

Formato (sin títulos con #; usá **negritas** para los encabezados):
**Cómo fue ayer:** 1 o 2 oraciones con gasto, ventas y ganancia de ayer, comparado con los últimos 7 días.
**Alerta:** solo si hay una alerta urgente o importante; en una oración.
**Hoy:** las acciones del día en orden, numeradas (máximo 4), alineadas con las alertas. Si no hay alertas, decí qué conviene mirar.
Si "es_lunes" es true, sumá **Revisión semanal:** ganadores, perdedores y sin entrega por anuncio (usá "revision_semanal"), y dónde escalar.
Largo máximo: 200 palabras (los lunes, 350).`;

async function consejoIA(numeros, cerebro, cfg) {
  const client = new Anthropic(); // lee ANTHROPIC_API_KEY
  const modelo = cfg.ia.modelo || DEFAULTS.ia.modelo;
  const pedido = {
    model: modelo,
    max_tokens: 16000,
    output_config: { effort: cfg.ia.esfuerzo || 'medium' },
    system: INSTRUCCIONES + (cerebro && cerebro.trim() ? `\n\n# El criterio de Malena (CEREBRO_MALENITY)\n\n${cerebro.trim()}` : ''),
    messages: [{ role: 'user', content: `Números de hoy (calculados en código):\n\n\`\`\`json\n${JSON.stringify(numeros, null, 1)}\n\`\`\`\n\nEscribí el consejo del día.` }],
  };
  if (MODELOS_CON_FALLBACK.includes(modelo)) Object.assign(pedido, { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  const r = await client.beta.messages.create(pedido);
  if (r.stop_reason === 'refusal') throw new Error('La IA no quiso responder (refusal)');
  const texto = r.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  if (!texto) throw new Error('La IA respondió vacío');
  return { texto, uso: r.usage };
}
function explicarErrorIA(e) {
  if (e instanceof Anthropic.AuthenticationError) return 'la clave de Anthropic no funciona (¿la borraste o venció?)';
  if (e instanceof Anthropic.PermissionDeniedError) return 'la clave de Anthropic no tiene permiso para este modelo';
  if (e instanceof Anthropic.NotFoundError) return 'el modelo configurado no existe o no está disponible en tu cuenta';
  if (e instanceof Anthropic.RateLimitError) return 'Anthropic está limitando los pedidos (o llegaste al tope de gasto)';
  if (e instanceof Anthropic.APIConnectionError) return 'no se pudo conectar con Anthropic';
  if (e instanceof Anthropic.APIError && e.status === 402) return 'la cuenta de Anthropic no tiene crédito';
  if (e instanceof Anthropic.APIError) return `Anthropic respondió ${e.status}`;
  return e.message || String(e);
}

// ---------------------------------------------------------------- reglas → texto
function textoRegla(regla, R) {
  const p = (x) => Math.round(x * 100) + '%';
  return {
    gasto_cortado: `Gasto cortado: ayer la cuenta gastó menos del ${p(R.gasto_cortado.pct)} del promedio de 7 días`,
    landing: `Landing rota: las visitas que inician el pago cayeron a menos del ${p(R.landing.caida)} del promedio (con ${R.landing.min_visitas}+ visitas)`,
    checkout: `Checkout: menos del ${p(R.checkout.min_pct)} de los pagos iniciados terminan en compra (${R.checkout.dias} días, ${R.checkout.min_iniciados}+ iniciados)`,
    ticket: `Ticket que cae: el ticket de 7 días bajó más de ${p(R.ticket.caida)} contra los 7 anteriores`,
    sustraccion: `Sustracción: anuncio con más de USD ${R.sustraccion.gasto_min} en 7 días y sin ventas`,
    ganador: `Ganador con poco presupuesto: CPA menor al ${p(R.ganador.cpa_ratio)} del de su campaña y menos del ${p(R.ganador.max_share)} del gasto`,
    dependencia: `Dependencia de un anuncio: un anuncio con más del ${p(R.dependencia.share)} del gasto de su campaña`,
    bajar: `Bajar: campaña con ganancia neta negativa ${R.bajar.dias} días seguidos`,
    escalar: `Escalar: ganancia positiva en 7 días, CPA bajo el equilibrio, sin alertas de landing o checkout`,
  }[regla] || regla;
}

// ---------------------------------------------------------------- principal
async function principal() {
  const hoy = env.HOY || hoyAR();
  const ayer = sumarDias(hoy, -1);

  // 1) configuración y estado
  let cfgDB = {}, cerebro = '', reporteHoy = null, previos = [];
  if (!SIMULACRO) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Faltan los secretos SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY');
    cfgDB = ((await sb('GET', 'config_analista?id=eq.1&select=config'))[0] || {}).config || {};
    cerebro = ((await sb('GET', 'cerebro?id=eq.1&select=texto'))[0] || {}).texto || '';
    previos = await sb('GET', `reportes_diarios?select=fecha,estado,numeros->presupuestos&fecha=gte.${sumarDias(hoy, -7)}&order=fecha.desc`);
    reporteHoy = previos.find((r) => r.fecha === hoy) || null;
  } else if (env.CEREBRO_ARCHIVO) {
    cerebro = fs.readFileSync(env.CEREBRO_ARCHIVO, 'utf8');
  }
  const cfg = mezclar(DEFAULTS, cfgDB);

  if (!FORZAR) {
    const hora = horaAR();
    if (hora < cfg.hora) { log(`Todavía no es la hora configurada (${cfg.hora}:00). Nada que hacer.`); return; }
    if (reporteHoy && reporteHoy.estado !== 'error') { log('El reporte de hoy ya está hecho. Nada que hacer.'); return; }
  }
  log(`Analista diario · ${hoy}${FORZAR ? ' (corrida manual)' : ''}`);

  // datos del equipo
  let malena = null, areaId = null, abiertas = [], metricasMeta = [], escalarEstaSemana = false;
  if (!SIMULACRO) {
    malena = ((await sb('GET', 'personas?rol=eq.admin&estado=neq.inactiva&select=id&order=orden.asc&limit=1'))[0] || {}).id || null;
    areaId = ((await sb('GET', `areas?nombre=eq.${q(cfg.area)}&select=id`))[0] || {}).id || null;
    abiertas = await sb('GET', 'tareas?origen=eq.automatica&hecha=is.false&select=id,clave,titulo,detalle,fecha');
    metricasMeta = await sb('GET', 'metricas?fuente=eq.meta_ads&select=id,nombre');
    escalarEstaSemana = (await sb('GET', `tareas?origen=eq.automatica&clave=like.escalar:*&creada_en=gte.${sumarDias(hoy, -6)}&select=id`)).length > 0;
  }

  const fallas = []; // {clave, titulo, disparador}
  const pasosOk = new Set();

  // 2) Meta
  let filas = null;
  try {
    filas = await traerMeta(sumarDias(hoy, -14), ayer);
    log(`Meta: ${filas.length} filas recibidas.`);
    const deLaCuenta = filas.filter((f) => !f.account_id || String(f.account_id) === String(cfg.cuenta_id));
    if (filas.length && !deLaCuenta.length) throw new Error(`Windsor devolvió datos, pero ninguno de la cuenta ${cfg.cuenta_id}`);
    pasosOk.add('falla:windsor');
  } catch (e) {
    log('Meta: no se pudieron traer los datos: ' + e.message);
    fallas.push({ clave: 'falla:windsor', titulo: 'El analista no pudo traer los datos de Meta: revisá Windsor', disparador: e.message });
    filas = null;
  }

  // 2b) ventas reales de Impultienda (si el buzón está instalado)
  let ventas = null, ventasDesde = null;
  if (!SIMULACRO) {
    try {
      ventas = await sb('GET', `ventas?estado=eq.aprobada&prueba=is.false&aprobada_en=gte.${sumarDias(hoy, -16)}T00:00:00Z&select=order_id,aprobada_en,total,moneda,pais,producto,utm_id,es_post_compra&limit=5000`);
      const primero = (await sb('GET', 'ventas_eventos?prueba=is.false&select=recibido_en&order=recibido_en.asc&limit=1'))[0];
      ventasDesde = primero ? hoyAR(new Date(primero.recibido_en)) : hoy;
      log(`Impultienda: ${ventas.length} ventas aprobadas en los últimos 16 días.`);
    } catch (e) {
      ventas = null;
      log('Impultienda: todavía no está conectada (o no se pudo leer).');
    }
  } else if (env.VENTAS_ARCHIVO) {
    ventas = JSON.parse(fs.readFileSync(env.VENTAS_ARCHIVO, 'utf8'));
    ventasDesde = env.VENTAS_DESDE || null;
  }

  // 3) cálculos y reglas
  let a = null;
  if (filas) {
    a = analizar(filas, cfg, {
      hoy,
      presupuestosPrevios: previos.filter((r) => r.fecha !== hoy).map((r) => ({ fecha: r.fecha, presupuestos: r.presupuestos })),
      escalarEstaSemana,
    });
    if (ventas) a.reales = ventasReales(ventas, cfg, { hoy, desde: ventasDesde });
    log(`Reglas: ${a.alertas.length} alertas.`);
    logPrivado(resumen(a));
  }

  // 4) tareas
  const creadas = [], actualizadas = [], resueltas = [];
  const fechaTxt = `${hoy.slice(8)}/${hoy.slice(5, 7)}`;
  const elegidas = a ? a.alertas.slice(0, cfg.max_tareas) : [];
  const disparadas = new Set(a ? a.alertas.map((x) => x.clave) : []);
  for (const f of fallas) disparadas.add(f.clave);

  const guardarTarea = async (t) => {
    const existente = abiertas.find((x) => x.clave === t.clave);
    const cuerpo = {
      titulo: t.titulo, regla: t.regla, disparador: t.disparador, fecha: t.fecha || hoy, bloque: 'Mañana',
      monto_en_juego: t.monto ?? null,
    };
    if (existente) { await sb('PATCH', `tareas?id=eq.${existente.id}`, cuerpo); actualizadas.push(t); }
    else {
      await sb('POST', 'tareas', Object.assign(cuerpo, {
        responsable_id: malena, area_id: areaId, origen: 'automatica', clave: t.clave, creada_por: malena,
        detalle: t.detalle || null,
      }));
      creadas.push(t);
    }
    logPrivado(`  ${existente ? '↻' : '+'} ${t.titulo}\n      Regla: ${t.regla}\n      Número: ${t.disparador}`);
  };
  for (const x of elegidas) await guardarTarea({ ...x, regla: textoRegla(x.regla, cfg.reglas) });
  for (const f of fallas) await guardarTarea({ ...f, regla: 'Falla del analista diario', monto: null, detalle: 'Tarea creada sola porque el analista diario no pudo completar un paso. Se marca como hecha sola cuando vuelva a funcionar.' });

  // resolver las que ya no se cumplen (solo si los datos de hoy son confiables)
  const datosAnormales = disparadas.has('gasto_cortado:cuenta');
  for (const t of abiertas) {
    if (!t.clave || disparadas.has(t.clave)) continue;
    const esFalla = t.clave.startsWith('falla:');
    if (esFalla && !pasosOk.has(t.clave)) continue;
    if (!esFalla && (!a || datosAnormales || t.clave.startsWith('escalar:'))) continue;
    await sb('PATCH', `tareas?id=eq.${t.id}`, { hecha: true, detalle: `${t.detalle ? t.detalle + '\n\n' : ''}✓ Se resolvió sola el ${fechaTxt}: ${esFalla ? 'el analista volvió a funcionar' : 'la condición ya no se cumple'}.` });
    resueltas.push(t);
  }
  log(`Tareas: ${creadas.length} nuevas, ${actualizadas.length} actualizadas, ${resueltas.length} resueltas solas.`);

  // 5) scorecard: semana anterior completa (si la corregiste a mano, no la toca)
  if (filas) {
    const lunesAnterior = sumarDias(lunesDe(hoy), -7);
    let g = gananciaSemana(filas, cfg, lunesAnterior);
    let fuenteScorecard = 'Meta';
    if (ventas && ventasDesde && ventasDesde <= lunesAnterior) {
      g = gananciaSemanaReal(ventas, cfg, lunesAnterior, g.gasto);   // ventas reales de Argentina − gasto de Meta
      fuenteScorecard = 'ventas reales';
    }
    const cargas = [[cfg.metricas.ganancia_semana, g.ganancia], [cfg.metricas.ganancia_diaria, g.diaria]];
    let cargadas = 0;
    for (const [nombre, valor] of cargas) {
      const m = metricasMeta.find((x) => x.nombre === nombre);
      if (!m && !SIMULACRO) continue;
      if (m) {
        const prev = (await sb('GET', `valores?metrica_id=eq.${m.id}&semana=eq.${lunesAnterior}&select=id,fuente,corregido`))[0];
        if (prev && (prev.corregido || prev.fuente === 'manual')) continue;
        await sb('POST', 'valores?on_conflict=metrica_id,semana', { metrica_id: m.id, semana: lunesAnterior, valor, fuente: 'meta_ads' }, 'resolution=merge-duplicates,return=minimal');
      }
      logPrivado(`  Scorecard semana ${lunesAnterior}: ${nombre} = ${valor}`);
      cargadas++;
    }
    log(`Scorecard: ${cargadas} números de la semana del ${lunesAnterior} cargados (con ${fuenteScorecard}).`);
  }

  // 6) consejo del día
  let texto = null, estado = a ? 'sin_ia' : 'error';
  const numeros = a ? numerosParaIA(a) : { hoy, error: fallas.map((f) => f.disparador) };
  if (a && cfg.ia.activa) {
    if (!env.ANTHROPIC_API_KEY) {
      log('IA: falta el secreto ANTHROPIC_API_KEY; se guarda solo el resumen de números.');
      if (!SIMULACRO) await guardarTarea({ clave: 'falla:ia', titulo: 'El consejo del día no se generó: falta la clave de Anthropic', disparador: 'Falta el secreto ANTHROPIC_API_KEY en GitHub', regla: 'Falla del analista diario', monto: null });
    } else {
      try {
        const r = await consejoIA(numeros, cerebro, cfg);
        texto = r.texto; estado = 'ok'; pasosOk.add('falla:ia');
        log(`IA: consejo generado (${r.uso.input_tokens} tokens de entrada, ${r.uso.output_tokens} de salida).`);
        logPrivado('\n--- CONSEJO DEL DÍA ---\n' + texto);
        const tIA = abiertas.find((x) => x.clave === 'falla:ia');
        if (tIA) await sb('PATCH', `tareas?id=eq.${tIA.id}`, { hecha: true, detalle: `✓ Se resolvió sola el ${fechaTxt}: la IA volvió a funcionar.` });
      } catch (e) {
        const motivo = explicarErrorIA(e);
        log('IA: no se pudo generar el consejo: ' + motivo);
        await guardarTarea({ clave: 'falla:ia', titulo: 'El consejo del día no se generó: revisá la clave de Anthropic', disparador: motivo, regla: 'Falla del analista diario', monto: null });
      }
    }
  }

  // 7) reporte del día
  const resumenTxt = a ? resumen(a) : 'No se pudieron traer los datos de Meta hoy.\n' + fallas.map((f) => '• ' + f.disparador).join('\n');
  await sb('POST', 'reportes_diarios?on_conflict=fecha', {
    fecha: hoy, texto, resumen: resumenTxt, estado,
    numeros: { ...numeros, presupuestos: a ? a.presupuestos : undefined, tareas: elegidas.map((x) => ({ titulo: x.titulo, regla: x.nombre_regla, numero: x.disparador, plata_en_juego: x.monto })) },
  }, 'resolution=merge-duplicates,return=minimal');
  log(`Reporte del día guardado (estado: ${estado}).`);
}

principal().catch((e) => {
  console.error('El analista diario falló: ' + (e && e.message ? e.message : e));
  process.exit(1);
});
