-- Enfrentamientos publicados por el equipo del hub.
-- Viven en la tabla `content` con kind = 'matchups': no hace falta tabla nueva
-- y se publican con el mismo flujo que el resto del contenido.
--
-- data = { champion, patch, counters: [{ champion, reason, source }] }
-- `champion` y `counters[].champion` son nombres tal como aparecen en la tier list.
--
-- La app los lee con fetchMatchups() (src/lib/matchups.ts). Si un campeón no
-- tiene fila, el comparador sigue usando las sugerencias calculadas del parche.

-- Ejemplo listo para pegar en el editor SQL de Supabase.
-- Cambia los nombres y los motivos por los del parche en curso.

insert into public.content (kind, id, data, created_at, updated_at)
values
  (
    'matchups',
    9001,
    '{
      "champion": "Akali",
      "patch": "7.2",
      "counters": [
        { "champion": "Ahri", "reason": "Rango y presión temprana", "source": "equipo" },
        { "champion": "Lux", "reason": "Control a distancia y empuje de oleada", "source": "equipo" },
        { "champion": "Galio", "reason": "Aguanta el burst y entra al combate", "source": "equipo" }
      ]
    }'::jsonb,
    now(),
    now()
  )
on conflict (kind, id) do update
set data = excluded.data,
    updated_at = now();

-- Comprobar que se leen bien:
-- select id, data from public.content where kind = 'matchups' order by id;
