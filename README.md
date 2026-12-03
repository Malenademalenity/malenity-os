# Malenity OS · Guía

El sistema operativo de Malenity World, basado en Traction (EOS) y en el método de Malena:
idea → plan → organización → deadline → trackear → tolerancia (máximo 3 rojos) → pasos chicos.

- **Link:** https://TU-USUARIO.github.io/malenity-os/ (reemplazá TU-USUARIO por el nombre de la cuenta de GitHub de Malenity OS)
- **Cómo está hecho:** una página web en GitHub Pages (gratis) y una base de datos en Supabase (plan gratis, con login y permisos por persona). Una copia de seguridad cifrada se guarda todos los días en GitHub.
- **Fecha y hora:** todo se muestra con la hora de Argentina (America/Argentina/Buenos_Aires). Las semanas van de lunes a domingo.

---

## 1. Puesta en marcha (una sola vez)

Mientras estos pasos no estén hechos, la app abre en **modo prueba**: tiene datos de ejemplo que se guardan solo en ese navegador, y arriba hay un selector "Ver como" para probar la vista de la dueña y la del equipo.

### A. Crear la base en Supabase (10 minutos)
1. Entrá a https://supabase.com, tocá **Start your project** y creá una cuenta (podés usar tu Google).
2. **New project** → nombre `malenity-os`, región **South America (São Paulo)**, inventá una contraseña de base de datos y **guardala** (la vas a usar en el paso D).
3. Cuando termine de crearse, andá a **SQL Editor** → **New query**. Pegá todo el contenido de `supabase/01_esquema.sql` y tocá **Run**. Después hacé lo mismo con `supabase/02_datos_iniciales.sql`.
4. Andá a **Authentication → URL Configuration**:
   - **Site URL:** `https://TU-USUARIO.github.io/malenity-os/`
   - **Redirect URLs:** agregá `https://TU-USUARIO.github.io/malenity-os/`
5. En **Authentication → Sign In / Providers → Email**, dejá activado **Confirm email** (así nadie puede crear una cuenta con un mail que no es suyo).

### B. Pasarle las claves a GitHub (sin que queden en el código)
1. En Supabase: **Project Settings → API Keys**. Copiá la **Publishable key** (empieza con `sb_publishable_`; si ves "anon public", sirve igual). En **Project Settings → Data API** copiá la **Project URL**.
2. En GitHub, en el repositorio: **Settings → Secrets and variables → Actions → New repository secret**. Creá dos:
   - `SUPABASE_URL` → la Project URL
   - `SUPABASE_PUBLISHABLE_KEY` → la Publishable key
3. **Settings → Pages → Build and deployment → Source:** elegí **GitHub Actions**.

> La "publishable key" está pensada para viajar al navegador: sola no abre nada, porque cada dato está protegido por los permisos de la base. Las claves secretas de verdad (la contraseña de la base, y en la Fase 2 las de Windsor y Meta) nunca van a la web: quedan en los secretos de GitHub o de Supabase.

### C. Entrar por primera vez
1. Abrí el link, tocá **Crear cuenta** con tu mail y una contraseña, y confirmá el mail.
2. Entrá. **La primera persona que entra queda como administradora (Malena)**, así que hacelo vos antes de invitar a nadie.

### D. Copia de seguridad diaria
1. En Supabase: botón **Connect** (arriba) → **Session pooler** → copiá la "connection string" y reemplazá `[YOUR-PASSWORD]` por la contraseña del paso A.2.
2. En GitHub creá dos secretos más:
   - `SUPABASE_DB_URL` → esa connection string
   - `BACKUP_PASSPHRASE` → una frase larga que inventes y guardes en un lugar seguro (sin ella, la copia no se puede abrir)
3. Para probar: **Actions → Copia de seguridad → Run workflow**. Las copias quedan 30 días en cada ejecución, en "Artifacts".

> El plan gratis de Supabase pausa los proyectos que pasan una semana sin uso. Si usás la app todos los días no pasa; si un día lo ves pausado, se reactiva desde el panel de Supabase con un botón. Si algún día querés cero riesgo, el plan Pro (USD 25 por mes) suma copias automáticas propias y no se pausa.

### E. (Opcional) Entrar con Google
En Supabase: **Authentication → Sign In / Providers → Google**. Supabase te muestra los pasos para crear el "OAuth client" en Google Cloud (pegás un Client ID y un Client Secret). Hasta que lo actives, se entra con mail y contraseña.

---

## 2. Cómo invito a una persona del equipo
1. **Equipo → + Persona** (o **Editar** en un puesto "a contratar"). Completá nombre, puesto, responsabilidades y **su mail**. Permisos: **Equipo**.
2. Mandale el link: https://TU-USUARIO.github.io/malenity-os/
3. Que toque **Crear cuenta** con ese mismo mail (o **Entrar con Google** con ese mail) y lo confirme.
4. Listo: entra directo a su pantalla **Hoy**. En Equipo vas a ver "Ya entró".

Para que alguien del equipo vea la plata (ganancia neta y fondos): **Equipo → Editar → Puede ver la plata**.
Para sacarle el acceso: **Estado → Inactiva**.

**Qué ve el equipo:** sus tareas (las de hoy, atrasadas y sin fecha), las rocas, la visión, las ideas y los números que no son plata. **Qué puede hacer:** tildar sus tareas, cargar los números de los que es responsable, marcar las rocas de las que es dueño y sumar ideas.

---

## 3. Recorrido por cada pantalla

**Visión (barra de arriba, siempre visible).** La meta a 1 año y a 3 años. Tocala para leerla completa. En la pantalla **Visión** están la meta general, el mindset y para qué es la plata de cada negocio.

**Hoy.** Lo primero que ve cada persona al entrar: tareas atrasadas (en rojo), las de hoy ordenadas por bloque (mañana, tarde, noche), las rocas a las que aporta, lo que queda de la semana y lo pendiente sin fecha. Tocá el cuadradito para tildar. Las tareas **⚡ Automáticas** (Fase 2, del reporte de Meta) muestran la regla y el número que las disparó. Domingo y lunes aparece el aviso del reset.

**Reset semanal.** La pantalla guiada de 4 pasos, para el domingo o el lunes:
1. **Números:** cargás el scorecard de la semana (el semáforo se pinta solo).
2. **Rocas:** verde o rojo para cada una, con nota opcional. Al 4.º rojo te pide confirmar y la roca vuelve a Ideas.
3. **Planificar:** ves la semana siguiente ordenada por negocio, qué rocas no tienen tareas, y las pendientes para reubicar. Sumás tareas con día y bloque, incluidas las de "Vida y otras áreas".
4. **Ideas:** revisás la lista; pasás alguna a roca o la descartás.
Con las flechas ‹ › cambiás de semana.

**Rocas.** Las prioridades del trimestre (elegís el trimestre arriba). Cada una con dueña, medida de éxito, deadline, por qué, semáforo semanal (13 cuadraditos; tocá uno para marcarlo), rojos acumulados y tareas hechas. Si intentás tener más de 5 activas en un trimestre, te avisa antes de cargarla.

**Números.** El scorecard: 8 semanas por número, verde si llega a la meta y rojo si no. Tocá una celda para cargar o corregir. Abajo, los **Fondos** con barra de avance (solo para quien ve la plata).

**Tareas.** Todas las tareas (el equipo ve solo las suyas), agrupadas por negocio. Filtros por estado, persona, negocio y roca. **+ Tarea** pide: qué, responsable (uno solo), negocio, roca a la que aporta, fecha opcional y bloque.

**Ideas.** Todo lo que no entra en el trimestre, con detalle. Cualquiera puede sumar ideas o problemas. Vos podés **Pasar a roca** (te pide medida, deadline y por qué) o **Descartar**.

**Equipo.** El Accountability Chart: cada persona con su puesto, responsabilidades, rocas, números y tareas a cargo, y si ya entró al sistema.

**Ajustes.** Áreas, números del scorecard y fondos. También el tema claro u oscuro.

**Registro.** Quién hizo qué y cuándo (últimos 200 movimientos).

---

## 4. Cómo cambio cosas sin tocar código

| Quiero cambiar… | Dónde |
|---|---|
| Una roca (texto, medida, deadline, dueña, estado) | Rocas → Editar |
| Crear una roca | Rocas → + Roca, o Ideas → Pasar a roca |
| Marcar verde/rojo | Reset paso 2, o tocar un cuadradito en Rocas |
| La meta de un número, o sumar uno nuevo | Números → tocar el nombre, o Ajustes → Números del scorecard |
| Un valor ya cargado | Números → tocar la celda |
| Los fondos (meta, cálculo, año) | Ajustes → Fondos |
| Áreas / negocios (nombre, para qué, color) | Ajustes → Áreas |
| Personas, puestos, permisos, ver la plata | Equipo → + Persona / Editar |
| Visión a 1 y 3 años, mindset | Visión → Editar visión |

---

## 5. Fase 2 · Analista diario de Meta Ads

Todos los días a las 5:00 (hora de Argentina) un proceso en GitHub:
1. Trae de Windsor (solo lectura) los datos de Meta de los últimos 14 días, por día, campaña y anuncio. Siempre excluye "PARLIAMO CAMP 1".
2. Calcula en código (sin IA) gasto, ventas, ticket, CPA, CTR, CPC, CPM, % que inicia el pago, % que compra, **ganancia neta = compras × (1 − 8,5%) − gasto × (1 + costo de conversión)** y **CPA de equilibrio = ticket × (1 − 8,5%)**, por cuenta, producto, campaña y anuncio.
3. Aplica las 9 reglas y crea hasta 4 tareas ⚡ automáticas en tu "Hoy" (bloque Mañana), ordenadas por plata en juego, sin duplicar. Si una condición deja de cumplirse, la tarea se marca sola como resuelta.
4. Carga en el scorecard la ganancia neta de la semana anterior (si la corregiste a mano, no la pisa).
5. Escribe el consejo del día con IA, usando tu cerebro y solo los números ya calculados. Si la IA falla, igual quedan las tareas y el resumen de números.
6. Si algo falla (Windsor, la IA o una clave), crea una tarea que te avisa qué pasó.

**Cambiar reglas, umbrales, horario o el cerebro:** Ajustes → Analista diario de Meta.
**Correrlo ahora:** GitHub → Actions → Analista diario → Run workflow.

Archivos: `analista.mjs` y `calculos.mjs` (el programa), `.github/workflows/analista-diario.yml` (el horario) y `supabase/04_analista_diario.sql` (las tablas nuevas).

**Secretos de GitHub que usa:** `WINDSOR_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` (y `SUPABASE_URL`, que ya está).

> Los registros de GitHub Actions de un repositorio público los puede ver cualquiera. Por eso el analista no muestra números ni nombres del negocio ahí: solo cantidades ("2 tareas nuevas"). Los números quedan en tu base de Supabase.

> GitHub pausa los procesos programados de un repositorio público si pasan 60 días sin cambios en el repositorio, y te avisa por mail antes. Si pasa, entrá a Actions y tocá "Enable workflow".

## 6. Ventas reales desde Impultienda

Impultienda avisa cada venta al instante (webhook) a un "buzón" en Supabase (`supabase/functions/impultienda-webhook/index.ts`). El buzón verifica la firma de Impultienda, no duplica avisos y guarda cada orden en la tabla `ventas` (solo la ve la administradora).

- **Pantalla Ventas:** hoy, ayer y 7 días (Argentina y resto del mundo), por producto y últimos movimientos.
- **Analista diario:** compara ventas reales contra las compras que se atribuye Meta, calcula la ganancia neta real (ventas de Argentina × (1 − comisión) − gasto en Meta) y el CPA real por campaña (con el `utm_id` que trae cada venta).
- **Scorecard:** cuando el buzón cubre la semana completa, la ganancia neta semanal se calcula con ventas reales; si no, con lo que reporta Meta.
- Las pruebas del botón "Probar" de Impultienda quedan marcadas como **Prueba** y no cuentan en los números.

## 7. Postventa

Sección para la asistente que contacta a las clientas después de la compra, junta feedback y testimonios y vende productos complementarios.

- **Rol "Asistente de postventa"** (Equipo → Editar → Permisos): esa persona ve **solo** Postventa. La base de datos le cierra todo lo demás (rocas, tareas, números, ideas, visión, fondos, equipo, ventas, reportes y lo que se agregue después), aunque lo pida directo a la base.
- **Ella puede:** cargar contactos (de a uno o pegando muchos), marcar el seguimiento, registrar ventas y ver sus ventas y su comisión.
- **Ella no puede:** marcar comisiones como pagadas, cambiar el porcentaje, borrar contactos o ventas, ni descargar reportes. La comisión de cada venta la pone la base con el porcentaje vigente en ese momento.
- **Vos:** cambiás el porcentaje (15% por defecto), marcás la comisión como pagada (con doble toque) y descargás el reporte semanal o toda la base en CSV para Excel.

Instalación: correr `supabase/06_postventa.sql` en el SQL Editor y subir los archivos de la app.

## 8. Lo que viene
- **Fase 3:** clientes y membresía, recordatorios en Google Calendar y tracker de hábitos de fin del día.

## Archivos
- `index.html`, `app.js`, `styles.css`: la app.
- `demo.js`: el modo prueba.
- `config.js`: vacío en el repositorio; se completa al publicar.
- `supabase/01_esquema.sql`: tablas, permisos y reglas (4 rojos, registro).
- `supabase/02_datos_iniciales.sql`: rocas, scorecard, fondos, ideas, áreas y equipo iniciales.
- `.github/workflows/publicar.yml`, `copia-de-seguridad.yml` y `analista-diario.yml`: publicación, copia diaria y analista.
- `analista/`: el analista diario de Meta Ads.
