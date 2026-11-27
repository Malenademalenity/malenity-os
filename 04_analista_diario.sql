-- =====================================================================
-- Malenity OS · Fase 2: analista diario de Meta Ads
-- Pegalo en Supabase → SQL Editor → New query → Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- Tareas automáticas: una "clave" para no duplicar (regla + anuncio/campaña)
-- y cuánta plata está en juego (para ordenar).
alter table public.tareas add column if not exists clave text;
alter table public.tareas add column if not exists monto_en_juego numeric;
create index if not exists tareas_clave_abiertas on public.tareas (clave) where origen = 'automatica' and not hecha;

-- Configuración del analista (una sola fila). Se edita desde Ajustes.
create table if not exists public.config_analista (
  id int primary key default 1 check (id = 1),
  config jsonb not null default '{}'::jsonb,
  actualizado_en timestamptz not null default now()
);

-- El "cerebro": el criterio para los consejos (una sola fila). Solo admin.
create table if not exists public.cerebro (
  id int primary key default 1 check (id = 1),
  texto text not null default '',
  actualizado_en timestamptz not null default now()
);

-- Un reporte por día.
create table if not exists public.reportes_diarios (
  id uuid primary key default gen_random_uuid(),
  fecha date not null unique,
  texto text,                 -- el consejo del día (IA)
  resumen text,               -- resumen de números (sin IA, siempre está)
  numeros jsonb not null default '{}'::jsonb,
  estado text not null default 'ok' check (estado in ('ok','sin_ia','error')),
  creado_en timestamptz not null default now()
);

alter table public.config_analista  enable row level security;
alter table public.cerebro          enable row level security;
alter table public.reportes_diarios enable row level security;

drop policy if exists admin_todo on public.config_analista;
drop policy if exists admin_todo on public.cerebro;
drop policy if exists leer on public.reportes_diarios;
drop policy if exists admin_todo on public.reportes_diarios;
create policy admin_todo on public.config_analista for all using (public.es_admin()) with check (public.es_admin());
create policy admin_todo on public.cerebro for all using (public.es_admin()) with check (public.es_admin());
create policy leer on public.reportes_diarios for select using (public.ve_plata());
create policy admin_todo on public.reportes_diarios for all using (public.es_admin()) with check (public.es_admin());

grant select, insert, update, delete on public.config_analista, public.cerebro, public.reportes_diarios to authenticated;
revoke all on public.config_analista, public.cerebro, public.reportes_diarios from anon;

-- Configuración inicial (si ya existe, no la pisa).
insert into public.config_analista (id, config) values (1, $json$
{
  "hora": 5,
  "cuenta_id": "1911759556428224",
  "excluir_campanas": ["PARLIAMO CAMP 1"],
  "comision": 0.085,
  "costo_conversion": 0,
  "max_tareas": 4,
  "area": "Malenity Digital · Argentina",
  "productos": [
    {"nombre": "Girando l'Italia", "contiene": ["GIRANDO", "GIR"], "no_contiene": []},
    {"nombre": "Inglés para viajar", "contiene": ["ING"], "no_contiene": []},
    {"nombre": "Italiano para viajar", "contiene": ["ITA"], "no_contiene": ["GIR"]}
  ],
  "metricas": {
    "ganancia_semana": "Ganancia neta Malenity Digital Argentina por semana",
    "ganancia_diaria": "Ganancia neta diaria de anuncios (promedio semanal)"
  },
  "ia": {"activa": true, "modelo": "claude-opus-5-5", "esfuerzo": "medium"},
  "reglas": {
    "gasto_cortado": {"activa": true, "pct": 0.5},
    "landing":       {"activa": true, "caida": 0.5, "min_visitas": 80},
    "checkout":      {"activa": true, "min_pct": 0.35, "dias": 3, "min_iniciados": 10},
    "ticket":        {"activa": true, "caida": 0.15, "min_ventas": 3},
    "sustraccion":   {"activa": true, "gasto_min": 20, "palabras_mofu": ["MOFU", "MF"]},
    "ganador":       {"activa": true, "cpa_ratio": 0.5, "max_share": 0.25, "min_ventas": 2},
    "dependencia":   {"activa": true, "share": 0.75, "gasto_min_campana": 20},
    "bajar":         {"activa": true, "dias": 3},
    "escalar":       {"activa": true, "dia_semana": 1, "subir": 0.2, "dias_sin_cambios": 3}
  }
}
$json$::jsonb) on conflict (id) do nothing;

insert into public.cerebro (id, texto) values (1, '') on conflict (id) do nothing;

-- Registro: lo que hace el analista queda como "Analista diario".
create or replace function public.registrar_cambio() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else null end;
  v_pid uuid := public.mi_persona();
  v_nombre text;
  v_accion text := case tg_op when 'INSERT' then 'creó' when 'UPDATE' then 'editó' else 'borró' end;
  v_desc text;
begin
  if tg_table_name = 'personas' and tg_op = 'UPDATE'
     and (v_row ->> 'usuario_id') is distinct from (v_old ->> 'usuario_id') then
    return null;
  end if;
  select nombre into v_nombre from personas where id = v_pid;
  if v_pid is null then
    v_nombre := coalesce(nullif(current_setting('malenity.autor', true), ''),
                         -- 'role' es el rol de la conexión (no cambia dentro de esta función)
                         case coalesce(nullif(current_setting('role', true), ''), 'none')
                              when 'service_role' then 'Analista diario'
                              when 'none' then 'Claude (IA)'
                              when 'postgres' then 'Claude (IA)'
                              else 'Sistema' end);
  end if;

  if tg_table_name = 'tareas' and tg_op = 'UPDATE'
     and (v_row ->> 'hecha') is distinct from (v_old ->> 'hecha') then
    v_accion := case when (v_row ->> 'hecha')::boolean then 'completó' else 'reabrió' end;
  end if;

  v_desc := case tg_table_name
    when 'valores' then (select nombre from metricas where id = (v_row ->> 'metrica_id')::uuid)
                        || ' · semana ' || (v_row ->> 'semana') || ' = ' || (v_row ->> 'valor')
    when 'roca_semanas' then (select titulo from rocas where id = (v_row ->> 'roca_id')::uuid)
                        || ' · semana ' || (v_row ->> 'semana') || ' → ' || (v_row ->> 'color')
    when 'vision' then 'Visión'
    else coalesce(v_row ->> 'titulo', v_row ->> 'nombre', '')
  end;

  insert into registro (persona_id, persona_nombre, tabla, accion, descripcion)
  values (v_pid, v_nombre, tg_table_name, v_accion, v_desc);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['config_analista','cerebro'] loop
    execute format('drop trigger if exists t_registro on public.%I', t);
    execute format('create trigger t_registro after insert or update or delete on public.%I
                    for each row execute function public.registrar_cambio()', t);
  end loop;
end $$;
