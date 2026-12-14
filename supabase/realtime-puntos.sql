-- ─────────────────────────────────────────────────────────────────────────────
-- Wild Side — clasificación en vivo y ordenada por puntos totales
-- Ejecuta este archivo después de points.sql y policies.sql. Es idempotente.
--
-- Dos cambios:
--   1. La tabla `profiles` entra en Realtime. Sin esto, el tablón solo veía los
--      puntos de la última carga y cada jugador veía cifras distintas.
--   2. `leaderboard()` ordena por puntos totales: el rango sale del total, así
--      que el tablón ya no mezcla el total con los puntos del mes.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Realtime sobre los perfiles ---------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end
$$;

-- Las filas que ya existían se publican al completo en cada cambio.
alter table public.profiles replica identity full;

-- 2. Clasificación por puntos totales ----------------------------------------
create or replace function public.leaderboard()
returns table (username text, puntos_mensuales integer, puntos_totales integer)
language sql
stable
security definer
set search_path = public
as $$
  select p.username, p.puntos_mensuales, p.puntos_totales
  from public.profiles p
  order by p.puntos_totales desc, p.puntos_mensuales desc, p.username asc
  limit 10;
$$;

grant execute on function public.leaderboard() to anon, authenticated;
