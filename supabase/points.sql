-- ─────────────────────────────────────────────────────────────────────────────
-- Wild Side — puntos a prueba de manipulaciones
-- Ejecuta este archivo después de schema.sql. Es idempotente.
--
-- Antes, cualquier usuario autenticado podía abrir la consola y ponerse los
-- puntos que quisiera (`update profiles set puntos_totales = 999999`). Ahora los
-- puntos solo cambian mediante las funciones de este archivo y de community.sql.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Marca del último premio diario -------------------------------------------
--    Solo la escriben las funciones `security definer` de abajo.
alter table public.profiles add column if not exists last_daily_award date;

-- 2. Visita diaria: +10 puntos una vez al día, decidido por el servidor -------
--    Ya no se usa localStorage, así que borrar la clave no da puntos extra.
create or replace function public.claim_daily_points()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_last date;
  v_awarded integer := 0;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para sumar puntos.';
  end if;

  select last_daily_award into v_last
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    raise exception 'No encontramos tu perfil. Vuelve a iniciar sesión.';
  end if;

  if v_last is distinct from current_date then
    update public.profiles
       set puntos_totales = puntos_totales + 10,
           puntos_mensuales = puntos_mensuales + 10,
           last_daily_award = current_date
     where id = v_uid;

    v_awarded := 10;
  end if;

  return v_awarded;
end;
$$;

-- 3. Ajuste manual de puntos desde el panel (solo admin) ----------------------
create or replace function public.admin_set_points(
  p_usuario uuid,
  p_totales integer,
  p_mensuales integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo el administrador puede cambiar puntos.';
  end if;

  if p_usuario is null then
    raise exception 'Falta el usuario.';
  end if;

  update public.profiles
     set puntos_totales = greatest(coalesce(p_totales, 0), 0),
         puntos_mensuales = greatest(coalesce(p_mensuales, 0), 0)
   where id = p_usuario;

  if not found then
    raise exception 'Usuario no encontrado.';
  end if;
end;
$$;

-- 4. Permisos por columna ------------------------------------------------------
--    Se revoca el UPDATE de tabla completa y se concede solo lo que el usuario
--    edita de verdad (su perfil). Los puntos quedan fuera: los mueven
--    claim_daily_points, admin_set_points, cast_champion_vote y registrar_canje.
revoke update on public.profiles from authenticated;

grant update (
  tag_wild_rift, servidor, rango, partidas, kda, winrate, victorias, derrotas, stats, role
) on public.profiles to authenticated;

-- `role` sigue protegido por el trigger protect_role (nadie se hace admin solo).

grant execute on function public.claim_daily_points() to authenticated;
grant execute on function public.admin_set_points(uuid, integer, integer) to authenticated;
