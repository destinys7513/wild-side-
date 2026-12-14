-- ─────────────────────────────────────────────────────────────────────────────
-- Wild Side — comunidad: votos del meta
-- Pega todo este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Es idempotente: se puede volver a ejecutar sin perder datos.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Votos del ranking de campeones -------------------------------------------
--    Un voto por usuario y parche. Volver a votar cambia el pick, no suma otro.
create table if not exists public.champion_votes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  patch text not null,
  champion_id integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, patch)
);

create index if not exists champion_votes_patch_idx
  on public.champion_votes (patch, champion_id);

alter table public.champion_votes enable row level security;

-- 2. Lectura pública del ranking (sin exponer quién votó a quién) --------------
create or replace function public.champion_ranking(p_patch text)
returns table (champion_id integer, votos bigint)
language sql
stable
security definer
set search_path = public
as $$
  select v.champion_id, count(*)::bigint as votos
  from public.champion_votes v
  where v.patch = p_patch
  group by v.champion_id
  order by votos desc, v.champion_id asc;
$$;

-- 3. Mi voto en el parche actual ----------------------------------------------
create or replace function public.my_champion_vote(p_patch text)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select v.champion_id
  from public.champion_votes v
  where v.user_id = auth.uid() and v.patch = p_patch;
$$;

-- 4. Votar: registra/cambia el voto y da 5 puntos la primera vez por parche ---
create or replace function public.cast_champion_vote(p_patch text, p_champion integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_prev integer;
  v_points integer := 0;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para votar.';
  end if;

  if coalesce(btrim(p_patch), '') = '' or char_length(p_patch) > 40 then
    raise exception 'Falta el parche del voto.';
  end if;

  if p_champion is null or p_champion <= 0 then
    raise exception 'Campeón no válido.';
  end if;

  -- El parche tiene que existir: si no, se podían inventar nombres de parche
  -- y ganar 5 puntos con cada uno tantas veces como se quisiera.
  if not exists (
    select 1 from public.content
    where kind = 'patches' and btrim(data ->> 'version') = btrim(p_patch)
  ) then
    raise exception 'Ese parche no existe en el meta.';
  end if;

  if not exists (
    select 1 from public.content where kind = 'champions' and id = p_champion
  ) then
    raise exception 'Ese campeón no existe en el meta.';
  end if;

  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'No encontramos tu perfil. Vuelve a iniciar sesión.';
  end if;

  select champion_id into v_prev
  from public.champion_votes
  where user_id = v_uid and patch = p_patch;

  if v_prev is null then
    insert into public.champion_votes (user_id, patch, champion_id)
    values (v_uid, p_patch, p_champion);

    update public.profiles
       set puntos_totales = puntos_totales + 5,
           puntos_mensuales = puntos_mensuales + 5
     where id = v_uid;

    v_points := 5;
  elsif v_prev <> p_champion then
    update public.champion_votes
       set champion_id = p_champion, created_at = now()
     where user_id = v_uid and patch = p_patch;
  end if;

  return v_points;
end;
$$;

-- 5. Permisos ------------------------------------------------------------------
--    Los votos solo se leen por las funciones de arriba: nadie ve los uuid.
grant execute on function public.champion_ranking(text) to anon, authenticated;
grant execute on function public.my_champion_vote(text) to authenticated;
grant execute on function public.cast_champion_vote(text, integer) to authenticated;
grant usage, select on all sequences in schema public to authenticated;
