-- ─────────────────────────────────────────────────────────────────────────────
-- Wild Side — permisos que faltaban para que el panel y el leaderboard funcionen
-- Pega este archivo en el SQL Editor y ejecútalo una vez (es idempotente).
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. El admin puede editar el perfil de cualquier miembro ----------------------
--    Sin esto, guardar puntos o estadísticas de otro usuario fallaba en silencio
--    porque la única política de UPDATE era "auth.uid() = id".
drop policy if exists "profiles update by admin" on public.profiles;
create policy "profiles update by admin"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Leaderboard público -------------------------------------------------------
--    La tabla profiles solo es legible por usuarios autenticados. Esta función
--    expone únicamente nombre y puntos, para que la clasificación se vea también
--    sin iniciar sesión.
create or replace function public.leaderboard()
returns table (username text, puntos_mensuales integer, puntos_totales integer)
language sql
stable
security definer
set search_path = public
as $$
  select p.username, p.puntos_mensuales, p.puntos_totales
  from public.profiles p
  order by p.puntos_mensuales desc, p.puntos_totales desc, p.username asc
  limit 10;
$$;

grant execute on function public.leaderboard() to anon, authenticated;
