-- ─────────────────────────────────────────────────────────────────────────────
-- Wild Side — extras del hub
--   · Foto de perfil, banner y bio
--   · Confirmación de asistencia a eventos (RSVP)
--   · Tablón "busco equipo" (LFG)
--   · Torneos internos con cuadro y predicciones
-- Pega todo este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Es idempotente: se puede volver a ejecutar sin perder datos.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Personalización del perfil ------------------------------------------------
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists bio text;
-- Estilo de la tarjeta (marcos, forma, tema, acento y movimiento del banner).
alter table public.profiles add column if not exists frame_id text;
alter table public.profiles add column if not exists avatar_shape text;
alter table public.profiles add column if not exists card_theme text;
alter table public.profiles add column if not exists accent_color text;
alter table public.profiles add column if not exists banner_motion text;
-- Decoración del banner: forma, color, velocidad y cantidad en un texto corto.
alter table public.profiles add column if not exists banner_decor text;
-- Galería de fondos: el banner principal y hasta 4 fondos que rotan con él.
alter table public.profiles add column if not exists banner_gallery text;
-- Título elegido (id del catálogo) y línea de estado bajo el nombre.
alter table public.profiles add column if not exists profile_title text;
alter table public.profiles add column if not exists status_line text;
-- Emoji de ánimo junto al nombre (id del catálogo de la app).
alter table public.profiles add column if not exists profile_mood text;
-- Orden y visibilidad de las secciones del perfil (JSON con ids de módulo).
alter table public.profiles add column if not exists profile_layout text;

grant update (
  avatar_url, banner_url, banner_gallery, bio, profile_title, status_line, profile_mood,
  frame_id, avatar_shape, card_theme, accent_color, banner_motion, banner_decor, profile_layout
) on public.profiles to authenticated;

-- 1b. Bucket para banners animados (GIF, APNG, vídeo) ------------------------
-- Las imágenes estáticas se guardan como data URL; los archivos animados se
-- suben aquí tal cual y en banner_url queda solo la URL pública.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-media',
  'profile-media',
  true,
  26214400,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'video/mp4', 'video/webm']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "profile media readable" on storage.objects;
create policy "profile media readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'profile-media');

drop policy if exists "profile media insert own" on storage.objects;
create policy "profile media insert own"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'profile-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "profile media update own" on storage.objects;
create policy "profile media update own"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'profile-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "profile media delete own" on storage.objects;
create policy "profile media delete own"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2. RSVP de eventos -----------------------------------------------------------
create table if not exists public.event_rsvps (
  event_key text not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('voy', 'quizas', 'no')),
  updated_at timestamptz not null default now(),
  primary key (event_key, user_id)
);

create index if not exists event_rsvps_key_idx on public.event_rsvps (event_key);

alter table public.event_rsvps enable row level security;

drop policy if exists "rsvp readable by everyone" on public.event_rsvps;
create policy "rsvp readable by everyone"
  on public.event_rsvps for select
  to anon, authenticated
  using (true);

drop policy if exists "rsvp insert own" on public.event_rsvps;
create policy "rsvp insert own"
  on public.event_rsvps for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "rsvp update own" on public.event_rsvps;
create policy "rsvp update own"
  on public.event_rsvps for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "rsvp delete own" on public.event_rsvps;
create policy "rsvp delete own"
  on public.event_rsvps for delete
  to authenticated
  using (user_id = auth.uid());

-- Solo se publican los totales: el uuid de quien confirma queda privado.
grant select (event_key, status) on public.event_rsvps to anon, authenticated;
grant insert, update, delete on public.event_rsvps to authenticated;

-- 3. Tablón "busco equipo" -----------------------------------------------------
create table if not exists public.lfg_posts (
  id bigint generated by default as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  username text not null default '',
  servidor text not null check (char_length(btrim(servidor)) between 1 and 40),
  rango text,
  rol text,
  horario text,
  mensaje text not null check (char_length(btrim(mensaje)) between 10 and 280),
  estado text not null default 'abierto' check (estado in ('abierto', 'cerrado')),
  created_at timestamptz not null default now()
);

create index if not exists lfg_posts_open_idx on public.lfg_posts (created_at desc) where estado = 'abierto';

-- Una sola publicación abierta por persona.
create unique index if not exists lfg_one_open_per_user
  on public.lfg_posts (user_id) where estado = 'abierto';

alter table public.lfg_posts enable row level security;

drop policy if exists "lfg readable by everyone" on public.lfg_posts;
create policy "lfg readable by everyone"
  on public.lfg_posts for select
  to anon, authenticated
  using (true);

drop policy if exists "lfg insert own" on public.lfg_posts;
create policy "lfg insert own"
  on public.lfg_posts for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "lfg update own or admin" on public.lfg_posts;
create policy "lfg update own or admin"
  on public.lfg_posts for update
  to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "lfg delete own or admin" on public.lfg_posts;
create policy "lfg delete own or admin"
  on public.lfg_posts for delete
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- El nombre y la fecha los pone el servidor, no el cliente.
create or replace function public.lfg_prepare()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  select username into v_name from public.profiles where id = new.user_id;

  if v_name is null then
    raise exception 'No encontramos tu perfil. Vuelve a iniciar sesión.';
  end if;

  new.username := v_name;
  new.servidor := btrim(new.servidor);
  new.mensaje := btrim(new.mensaje);
  new.estado := 'abierto';
  new.created_at := now();

  return new;
end;
$$;

drop trigger if exists lfg_posts_prepare on public.lfg_posts;
create trigger lfg_posts_prepare
  before insert on public.lfg_posts
  for each row execute function public.lfg_prepare();

grant select (id, username, servidor, rango, rol, horario, mensaje, estado, created_at)
  on public.lfg_posts to anon, authenticated;
grant insert, update, delete on public.lfg_posts to authenticated;

-- 4. Torneos internos ----------------------------------------------------------
create table if not exists public.tournaments (
  id bigint generated by default as identity primary key,
  titulo text not null check (char_length(btrim(titulo)) between 3 and 60),
  formato text not null default 'single' check (formato = 'single'),
  equipos jsonb not null default '[]'::jsonb,
  resultados jsonb not null default '{}'::jsonb,
  estado text not null default 'inscripcion' check (estado in ('inscripcion', 'en_curso', 'finalizado')),
  campeon text,
  fecha date,
  created_at timestamptz not null default now()
);

alter table public.tournaments enable row level security;

drop policy if exists "tournaments readable by everyone" on public.tournaments;
create policy "tournaments readable by everyone"
  on public.tournaments for select
  to anon, authenticated
  using (true);

drop policy if exists "tournaments write admin" on public.tournaments;
create policy "tournaments write admin"
  on public.tournaments for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.tournaments to anon, authenticated;
grant insert, update, delete on public.tournaments to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- 5. Predicciones por torneo ---------------------------------------------------
create table if not exists public.tournament_picks (
  tournament_id bigint not null references public.tournaments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  team text not null,
  created_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);

alter table public.tournament_picks enable row level security;

drop policy if exists "picks readable by everyone" on public.tournament_picks;
create policy "picks readable by everyone"
  on public.tournament_picks for select
  to authenticated
  using (true);

drop policy if exists "picks insert own" on public.tournament_picks;
create policy "picks insert own"
  on public.tournament_picks for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "picks update own" on public.tournament_picks;
create policy "picks update own"
  on public.tournament_picks for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "picks delete own" on public.tournament_picks;
create policy "picks delete own"
  on public.tournament_picks for delete
  to authenticated
  using (user_id = auth.uid());

-- Solo se publican el torneo y el equipo elegido; el uuid queda privado.
grant select (tournament_id, team) on public.tournament_picks to authenticated;
grant insert, update, delete on public.tournament_picks to authenticated;

-- 6. Que la API vea las columnas y tablas nuevas sin esperar reinicio ----------
notify pgrst, 'reload schema';
