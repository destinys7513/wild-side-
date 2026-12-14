-- ─────────────────────────────────────────────────────────────────────────────
-- Wild Side — personalización del perfil en el servidor
--
-- POR QUÉ HACE FALTA
--   La app guarda foto, banner, galería, bio, título, estado, ánimo, marco,
--   tema, acento, movimiento y orden de secciones en columnas de
--   `public.profiles`. Si esas columnas no existen, todo se queda en el
--   navegador del dueño y los demás ven su perfil por defecto ("vacío").
--
-- CÓMO SE USA
--   Pega este archivo completo en el SQL Editor de Supabase y ejecútalo.
--   Es idempotente: se puede repetir sin perder datos.
--
--   Después recarga la app con Ctrl+F5 y abre /perfil una vez: lo que ya
--   tenías elegido en este navegador se sube solo al servidor.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Columnas de personalización ----------------------------------------------
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists banner_gallery text;
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists profile_title text;
alter table public.profiles add column if not exists status_line text;
alter table public.profiles add column if not exists profile_mood text;
alter table public.profiles add column if not exists frame_id text;
alter table public.profiles add column if not exists avatar_shape text;
alter table public.profiles add column if not exists card_theme text;
alter table public.profiles add column if not exists accent_color text;
alter table public.profiles add column if not exists banner_motion text;
alter table public.profiles add column if not exists banner_decor text;
alter table public.profiles add column if not exists profile_layout text;

-- 2. Permiso para que cada persona guarde su propia personalización -----------
grant update (
  avatar_url, banner_url, banner_gallery, bio, profile_title, status_line, profile_mood,
  frame_id, avatar_shape, card_theme, accent_color, banner_motion, banner_decor, profile_layout
) on public.profiles to authenticated;

-- 3. Bucket para GIF animados y vídeos (los fondos pesados) --------------------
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

-- 4. Que la API vea las columnas nuevas sin esperar reinicio ------------------
notify pgrst, 'reload schema';
