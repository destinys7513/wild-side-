-- ─────────────────────────────────────────────────────────────────────────────
-- Wild Side — predicciones de torneo con premio y topes diarios
-- Ejecuta este archivo después de tareas-puntos.sql. Es idempotente.
--
-- Qué añade:
--   · Una predicción ganada paga 50 puntos. La primera además desbloquea el
--     marco exclusivo «Oráculo» (no se compra con puntos).
--   · Tope de 5 predicciones al día y de 3 torneos creados al día.
--   · Quien organiza un torneo no cobra predicciones de ese mismo torneo, y no
--     se puede predecir ni cambiar la predicción con el campeón ya puesto.
--     Así crear torneos con ganadores falsos no da puntos.
--   · Los puntos y los marcos los paga el servidor: el navegador no puede
--     tocar `profiles` ni `profile_unlocks`.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Columnas nuevas en las predicciones --------------------------------------
alter table public.tournament_picks
  add column if not exists acierto boolean,
  add column if not exists premiado boolean not null default false;

-- El cliente solo ve estos campos: el uuid del votante sigue privado.
grant select (tournament_id, team, acierto, premiado) on public.tournament_picks to authenticated;

-- 2. Marcos que no se compran con puntos --------------------------------------
create table if not exists public.profile_unlocks (
  usuario_id uuid not null references public.profiles (id) on delete cascade,
  id text not null,
  unlocked_at timestamptz not null default now(),
  primary key (usuario_id, id)
);

alter table public.profile_unlocks enable row level security;

drop policy if exists "unlocks read own" on public.profile_unlocks;
create policy "unlocks read own"
  on public.profile_unlocks for select
  to authenticated
  using (usuario_id = auth.uid() or public.is_admin());

-- Solo las funciones `security definer` de este archivo escriben aquí.
grant select on public.profile_unlocks to authenticated;

-- 3. Topes al crear un torneo ------------------------------------------------
--    Tres torneos al día y sin repetir título. El tope no toca al admin, que
--    puede crear los torneos oficiales del hub.
create or replace function public.tournament_prepare()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy integer := 0;
begin
  if not public.is_admin() then
    new.creado_por := auth.uid();
    new.estado := 'inscripcion';
    new.resultados := '{}'::jsonb;
    new.campeon := null;

    select count(*) into v_hoy
      from public.tournaments
     where creado_por = auth.uid()
       and created_at >= date_trunc('day', now());

    if v_hoy >= 3 then
      raise exception 'Solo puedes crear 3 torneos al día.';
    end if;

    if exists (
      select 1 from public.tournaments
       where creado_por = auth.uid()
         and lower(btrim(titulo)) = lower(btrim(new.titulo))
         and created_at >= date_trunc('day', now())
    ) then
      raise exception 'Ya tienes un torneo con ese título hoy.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists tournaments_prepare on public.tournaments;
create trigger tournaments_prepare
before insert on public.tournaments
for each row execute function public.tournament_prepare();

-- 4. Reglas de una predicción ------------------------------------------------
--    Cuenta el cupo, comprueba que el torneo siga abierto y que el equipo
--    exista. Una predicción en tu propio torneo no se acepta.
create or replace function public.pick_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_torneo public.tournaments;
  v_hoy integer := 0;
begin
  -- Las marcas internas del cierre (acierto/premiado) no pasan por aquí.
  if tg_op = 'UPDATE' and new.team is not distinct from old.team then
    return new;
  end if;

  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'No puedes predecir por otra cuenta.';
  end if;

  select * into v_torneo from public.tournaments where id = new.tournament_id;
  if not found then
    raise exception 'Ese torneo no existe.';
  end if;

  if v_torneo.campeon is not null or v_torneo.estado = 'finalizado' then
    raise exception 'Ese torneo ya terminó: no se aceptan más predicciones.';
  end if;

  if v_torneo.creado_por is not null and v_torneo.creado_por = auth.uid() and not public.is_admin() then
    raise exception 'No puedes predecir en tu propio torneo.';
  end if;

  if not (v_torneo.equipos @> to_jsonb(new.team)) then
    raise exception 'Ese equipo no juega ese torneo.';
  end if;

  if tg_op = 'INSERT' then
    select count(*) into v_hoy
      from public.tournament_picks
     where user_id = auth.uid()
       and created_at >= date_trunc('day', now());

    if v_hoy >= 5 then
      raise exception 'Solo puedes hacer 5 predicciones al día.';
    end if;
  end if;

  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists tournament_picks_guard on public.tournament_picks;
create trigger tournament_picks_guard
before insert or update on public.tournament_picks
for each row execute function public.pick_guard();

-- 5. Cierre del torneo: marcar aciertos y pagar ------------------------------
--    Paga 50 puntos por predicción acertada y abre el marco «Oráculo» la
--    primera vez. El organizador no cobra predicciones de su propio torneo y
--    cada predicción paga una sola vez (`premiado`).
create or replace function public.settle_tournament_picks()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pick record;
begin
  if new.campeon is null or new.campeon is not distinct from old.campeon then
    return new;
  end if;

  for v_pick in
    select p.user_id
      from public.tournament_picks p
     where p.tournament_id = new.id
       and p.team = new.campeon
       and not p.premiado
       and (new.creado_por is null or p.user_id <> new.creado_por)
  loop
    insert into public.profile_unlocks (usuario_id, id)
    values (v_pick.user_id, 'oraculo')
    on conflict (usuario_id, id) do nothing;

    insert into public.point_awards (usuario_id, kind, puntos, awarded_on)
    values (v_pick.user_id, 'acierto-torneo-' || new.id::text, 50, current_date)
    on conflict (usuario_id, kind, awarded_on) do nothing;

    update public.profiles
       set puntos_totales = puntos_totales + 50,
           puntos_mensuales = puntos_mensuales + 50
     where id = v_pick.user_id;

    update public.tournament_picks
       set premiado = true
     where tournament_id = new.id and user_id = v_pick.user_id;
  end loop;

  update public.tournament_picks
     set acierto = (team = new.campeon)
   where tournament_id = new.id
     and acierto is null;

  return new;
exception when others then
  -- Cerrar el cuadro nunca debe fallar por el reparto de premios.
  raise warning 'No se pudieron pagar las predicciones del torneo %: %', new.id, sqlerrm;
  return new;
end;
$$;

drop trigger if exists tournaments_settle_picks on public.tournaments;
create trigger tournaments_settle_picks
after update of campeon on public.tournaments
for each row execute function public.settle_tournament_picks();

-- 6. Estado de los cupos para la app -----------------------------------------
create or replace function public.prediction_status()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'predicciones_hoy', (
      select count(*) from public.tournament_picks
       where user_id = auth.uid() and created_at >= date_trunc('day', now())
    ),
    'torneos_hoy', (
      select count(*) from public.tournaments
       where creado_por = auth.uid() and created_at >= date_trunc('day', now())
    ),
    'aciertos', (
      select count(*) from public.tournament_picks
       where user_id = auth.uid() and acierto
    ),
    'marco', exists (
      select 1 from public.profile_unlocks
       where usuario_id = auth.uid() and id = 'oraculo'
    ),
    'tope_predicciones', 5,
    'tope_torneos', 3,
    'puntos_acierto', 50
  );
$$;

grant execute on function public.prediction_status() to authenticated;

-- 7. Que la API vea las columnas y tablas nuevas sin esperar reinicio --------
notify pgrst, 'reload schema';
