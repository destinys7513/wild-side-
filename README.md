# Wild Side — Wild Rift Companion App

Aplicación estática (offline-first) para la comunidad **Wild Side** de *Wild Rift*. Guía del meta, parches, calendario de eventos y sistema de puntos.

## Características

- **Offline-First**: el contenido (parches, meta, puntos locales) se almacena en `localStorage`
- **Cuentas reales**: registro, login y recuperación con Supabase Auth (ver más abajo)
- **Auto-actualización**: `scripts/sync-wildrift.mjs` sincroniza parches, eventos, campeones, objetos y runas desde la web oficial de Wild Rift y desde Liquipedia
- **Sistema de Puntos**: retos, recompensas, redenciones y leaderboard
- **Meta Content**: tier lists de campeones, items, runas y builds
- **Actualizaciones & Calendario**: historial de parches y eventos
- **Ficha de campeón**: cada campeón tiene su página con build recomendada, objetos de su rol, runas y los parches en los que aparece
- **Ranking de la comunidad**: un voto por cuenta y parche; convive con el tier del admin y da 5 puntos la primera vez que votas
- **Buscador global**: Ctrl/⌘ + K para saltar a campeones, objetos, runas, parches, eventos, miembros y páginas
- **Mi campeón**: sigue campeones y la home te avisa cuando aparecen en un parche; la campana reúne menciones y cambios de parche
- **Perfil público**: cada miembro tiene `/perfil/:usuario`, con foto, banner, bio, rango, estadísticas y progreso
- **Herramientas del meta**: comparador de campeones y builds guardadas en el navegador
- **Hub social**: guías aprobadas, tablón "busco equipo", torneos con cuadro y predicciones
- **Calendario útil**: horas, lugar, filtros, próximo evento con cuenta atrás y confirmación de asistencia
- **PWA**: instalable y con shell offline en producción
- **Panel Admin**: CRUD completo de todos los contenidos, más el estado de la sincronización automática

## Stack

React 19 · TypeScript · Vite 7 · Tailwind 4 · Radix UI · wouter · Zod

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # Verificación de tipos
npm run build      # Build → dist/public/
```

## Autenticación (Supabase)

Las cuentas viven en Supabase (Postgres + Auth), no en `localStorage`: funcionan igual en cualquier dispositivo y navegador, y sobreviven a limpiar la caché.

### Puesta en marcha (una sola vez)

1. Crea un proyecto en https://supabase.com/dashboard/new
2. **SQL Editor** → pega y ejecuta, en este orden, `supabase/schema.sql`, `supabase/content.sql`, `supabase/policies.sql`, `supabase/community.sql`, `supabase/points.sql`, `supabase/hub-extras.sql`, `supabase/lfg-contacto.sql`, `supabase/tareas-puntos.sql`, `supabase/predicciones.sql`, `supabase/realtime-puntos.sql` y `supabase/sync-runs.sql`
3. **Project Settings → API** → copia `Project URL` y `anon public key`
4. Rellena `.env.local`:

   ```env
   VITE_SUPABASE_URL=https://tuproyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

5. **Authentication → Sign In / Providers → Email**: desactiva `Confirm email` si no quieres que cada registro dependa de un correo (el SMTP por defecto de Supabase es muy limitado).

6. **Authentication → URL Configuration**:
   - `Site URL`: `http://localhost:5173` (y luego la URL de producción)
   - `Redirect URLs`: `http://localhost:5173/login`, `http://localhost:5173/reset-password`, `https://wild-rift-two.vercel.app/login`, `https://wild-rift-two.vercel.app/reset-password`
7. Regístrate desde `/login` **antes que nadie**: la primera cuenta creada recibe el rol `admin` automáticamente, las siguientes entran como `member`. Para ascender a alguien después:

   ```sql
   update public.profiles set role = 'admin' where username = 'TU_USUARIO';
   ```

8. En Vercel: **Settings → Environment Variables** → añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, y redeploy.

### Qué incluye

- Registro con email + usuario + contraseña (sin auto-registro al fallar el login)
- Sesión persistente con refresco de token y sincronización entre pestañas
- Recuperación por email (`/reset-password`)
- Recuperación asistida: solicitud de soporte desde el login y pestaña **Soporte** en el panel admin, donde puedes enviar el enlace o marcarla resuelta
- Roles reales (`admin` / `member`) protegidos por RLS: nadie puede auto-ascenderse
- Perfiles y estadísticas en la nube, editables por el admin

## Actualizar contenido (web oficial de Wild Rift)

```bash
SUPABASE_SERVICE_KEY=... npm run sync               # actualiza todo
npm run sync -- --dry-run                            # ver el plan sin escribir (solo lee)
SUPABASE_SERVICE_KEY=... npm run sync -- --only=patches
SUPABASE_SERVICE_KEY=... npm run sync -- --force     # ignora la huella de la última lectura
```

Lee las páginas oficiales de Riot (`news/game-updates` y `champions`), extrae los datos estructurados y los guarda en Supabase:

- **Parches**: todas las notas de parche publicadas (versión, fecha, resumen oficial).
- **Eventos**: el feed de noticias de los últimos 180 días alimenta el calendario.
- **Traducción**: los resúmenes y titulares se traducen al español (usa `--no-translate` para conservarlos en inglés).
- **Campeones**: el roster real de Wild Rift con su arte oficial (retira campeones que no existen en el juego).
- **Objetos**: Riot no publica una API de objetos de Wild Rift, así que se leen de [Liquipedia](https://liquipedia.net/wildrift/Portal:Items): nombre, coste y estadísticas son reales; el rol se deduce de las estadísticas y el tier/winrate son estimaciones que el admin puede ajustar. Los iconos se descargan a `public/items/` (Liquipedia responde 403 al enlazarlos desde la web) y `scripts/upload-assets.mjs` los publica en el bucket público `assets` de Supabase Storage, así el deploy no depende de los PNG del repo y el coste se puede corregir desde el panel de admin.
- **Runas**: el árbol actual (9 piedras angulares y 24 secundarias de Dominación, Determinación e Inspiración) se lee de [Portal:Runes](https://liquipedia.net/wildrift/Portal:Runes) con su senda, ranura y descripción; los iconos se descargan a `public/runes/` y se sirven desde el mismo bucket.
- **Nombres en español**: se usan los oficiales de Riot que publica CommunityDragon (`en_gb` → `es_es`); lo que es exclusivo de Wild Rift (encantamientos, runas propias) se traduce automáticamente y se guarda junto al `name_en`.

Es idempotente: empareja por versión, por URL de origen y por nombre, y solo escribe las filas que cambiaron. Si la fuente no cambió desde la última pasada, no traduce ni escribe nada.

### Funciona solo

El workflow `.github/workflows/sync-wildrift.yml` lo ejecuta **cada día a las 06:00 UTC** y también a mano desde la pestaña **Actions** de GitHub. Necesita estos secretos del repositorio (Settings → Secrets and variables → Actions):

- `SUPABASE_SERVICE_KEY`: la clave `service_role` del proyecto (Project Settings → API). Sustituye al token personal `SUPABASE_PAT`, que ya no se usa para sincronizar. Es el único secreto obligatorio: con ella el bot lee y escribe, y toma la URL del proyecto del código.

Cada pasada guarda una fila en `sync_runs` (SQL: `supabase/sync-runs.sql`). La pestaña **Sincronización** de `/admin` muestra la última pasada, cuántos elementos añadió, actualizó y retiró, y avisa si el bot lleva más de 48 horas parado.

### Botón «Sincronizar ahora»

El botón del panel llama a la función Edge `sync-now`, que lanza el mismo workflow en GitHub al momento. Para activarlo:

1. `supabase functions deploy sync-now` (con la CLI de Supabase).
2. Añade los secretos de la función: `GITHUB_TOKEN` (token con permiso **Actions: write** en el repo) y `GITHUB_REPO` (`destinys7513/wild-side-`). Opcional: `GITHUB_WORKFLOW` y `GITHUB_REF`.

Sin la función desplegada, el panel sigue mostrando el estado y el bot sigue corriendo a diario; solo el botón devuelve un aviso.

## Votos y buscador

Todo esto vive en `supabase/community.sql` (idempotente):

- **Votos**: `champion_votes` guarda un voto por usuario y parche. El ranking se lee con la función `champion_ranking(patch)` (no expone los uuid) y se emite con `cast_champion_vote(patch, campeón)`, que suma 5 puntos solo la primera vez.
- **Buscador**: `Ctrl`/`⌘` + `K` en cualquier página; también con el botón de la barra superior. Indexa campeones, objetos, runas, parches, eventos y miembros.

## Extras del hub

`supabase/hub-extras.sql` (idempotente) añade el resto de funciones sociales. La app funciona sin él, pero estas funciones solo guardan datos cuando se ejecuta:

- **Perfil**: columnas `avatar_url`, `banner_url` y `bio`. La foto y el banner se reducen en el navegador (WebP/JPEG) antes de guardarse; si faltan las columnas, la personalización se conserva en este dispositivo.
- **Estilo del perfil**: columnas `frame_id`, `avatar_shape`, `card_theme`, `accent_color`, `banner_motion` y `banner_decor` (marco del avatar, forma, tema de la tarjeta, color de acento, movimiento y decoración del banner). Son ids cortos: no ocupan espacio ni requieren subir imágenes. El movimiento (`off`/`soft`/`intense`) es del perfil, no del archivo: se aplica a cualquier banner o foto que se suba después y manda sobre la preferencia de animaciones del sistema; "Quieto" es la forma de apagarlo.
- **Decoración del banner**: `banner_decor` guarda `forma|color|velocidad|cantidad` (por ejemplo `aurora|auto|2|2`). Son capas CSS sobre el banner, no imágenes: 11 formas de serie y un creador en el panel del perfil para combinarlas. El catálogo vive en `src/lib/bannerDecor.ts`; añadir una forma nueva es añadir una entrada y sus capas en `BannerDecoration.tsx`.
- **Bucket `profile-media`**: lo crea el mismo archivo y guarda los banners animados (GIF/APNG/WebP animado) y los vídeos cortos en bucle. Las imágenes estáticas siguen usando data URL; sin bucket, esos formatos avisan en vez de fallar en silencio.
- **RSVP de eventos**: `event_rsvps` guarda `voy` / `quizas` / `no` por usuario y evento. Solo se publican los totales; el uuid de cada persona queda privado.
- **Busco equipo**: `lfg_posts` con una publicación abierta por persona, el nombre puesto por trigger y caducidad visual a los 14 días. `supabase/lfg-contacto.sql` añade la columna `discord` al perfil y el trigger rechaza publicar sin ella: el tablón solo se abre con ese contacto y cada tarjeta muestra el Discord para escribir a la persona.
- **Torneos**: `tournaments` guarda equipos y resultados en `jsonb`; el cuadro se genera en el cliente (`buildBracket`) y el admin marca cada ganador. `tournament_picks` guarda la predicción de cada usuario. Cualquier miembro con sesión puede crear un torneo (`creado_por`); editar resultados y borrar sigue siendo del admin. Las predicciones acertadas pagan puntos y dan un marco exclusivo: ver **Predicciones de torneo**.

## Tareas de puntos

`supabase/tareas-puntos.sql` (idempotente) convierte `challenges` en el catálogo de tareas: cada una tiene `kind`, los puntos y si se repite. `point_awards` guarda qué cobró cada persona, con una fila por tarea y día, así repetir la acción no da puntos extra.

- **Las paga el servidor solo**: aporte a la comunidad (75), torneo creado (150), favorito en un torneo (15) y perfil completo (200, una sola vez).
- **Las pide la app**: crear una build (40), dar me gusta a una build (5) y seguir un campeón (10). `award_task(kind)` acepta solo esas tres y el tope de una vez al día lo pone el servidor.
- `grant_task()` no se puede llamar desde el navegador: solo la usan los triggers y `award_task()`.
- **Votos**: `cast_champion_vote()` solo paga si el parche existe en `content`; con nombres de parche inventados no da puntos.
- **Aportes**: el premio va solo a quien firma el aporte con su propia sesión; sin sesión, o firmando por otra persona, no suma.
- **Torneos**: cualquier miembro puede crear uno, pero nace en `inscripcion` y sin campeón ni resultados; eso lo pone el servidor.
- `supabase/realtime-puntos.sql` añade `profiles` a Realtime y ordena el tablón por puntos totales.

## Predicciones de torneo

`supabase/predicciones.sql` (idempotente) paga las predicciones acertadas y pone los topes que frenan el farmeo de puntos.

- **Premio**: cada predicción acertada paga 50 puntos al cerrar el cuadro (cuando el admin pone campeón). La primera además abre el marco exclusivo **Oráculo**, que no se compra con puntos: `profile_unlocks` guarda quién lo ganó y la galería lo pinta con candado hasta entonces.
- **Topes**: 5 predicciones al día por persona y 3 torneos creados al día. Los dos los comprueba el servidor (`pick_guard` y `tournament_prepare`), no la pantalla.
- **Antifarmeo**: quien organiza un torneo no cobra predicciones de ese mismo torneo, la predicción se cierra cuando hay campeón y no se puede cambiar después, el equipo tiene que jugar ese torneo y no se puede repetir el mismo título el mismo día.
- **Estados**: `tournament_picks.acierto` y `premiado` dejan ver en `/torneos` si la predicción acertó y si ya cobró. `prediction_status()` devuelve los cupos del día para la cabecera de la página.

Para comprobar los puntos después de tocar el SQL:

```bash
node scripts/audit-puntos.mjs --token sbp_xxxx
```

Crea dos cuentas temporales (`atacante` y `víctima`), intenta editar puntos a mano, reclamar tareas en paralelo, inventar parches, firmar aportes por otra cuenta y crear torneos ya terminados. Imprime `OK`/`FALLO` por prueba, borra las cuentas y las filas que creó, y termina con código 1 si algún abuso funciona.

Los avisos de la campana (parches de tus campeones) y las guías reutilizan datos que ya existen, sin tablas nuevas.

## Deploy

Vercel (auto-deploy desde la rama `main`):

```bash
vercel deploy --prod
```

URL: https://wild-rift-two.vercel.app

Repositorio: https://github.com/destinys7513/wild-side-

## Especificación (Spec Kit)

Los documentos de especificación viven en `.specify/memory/` (constitution, spec, plan, data-model, tasks, contracts).
