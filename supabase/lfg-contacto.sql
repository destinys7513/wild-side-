-- ─────────────────────────────────────────────────────────────────────────────
-- Wild Side — contacto de Discord para "busco equipo"
--   · Columna `discord` en el perfil (enlace al perfil o nombre de usuario)
--   · El tablón solo acepta publicaciones de quien tenga Discord
-- Pega todo este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Es idempotente: se puede volver a ejecutar sin perder datos.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.profiles add column if not exists discord text;

grant update (discord) on public.profiles to authenticated;

-- Misma función de antes, con una comprobación extra: sin Discord no se publica.
create or replace function public.lfg_prepare()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_discord text;
begin
  select username, discord into v_name, v_discord from public.profiles where id = new.user_id;

  if v_name is null then
    raise exception 'No encontramos tu perfil. Vuelve a iniciar sesión.';
  end if;

  if v_discord is null or btrim(v_discord) = '' then
    raise exception 'Completa tu Discord en tu perfil para publicar.';
  end if;

  new.username := v_name;
  new.servidor := btrim(new.servidor);
  new.mensaje := btrim(new.mensaje);
  new.estado := 'abierto';
  new.created_at := now();

  return new;
end;
$$;

-- Que la API vea la columna nueva sin esperar reinicio.
notify pgrst, 'reload schema';
