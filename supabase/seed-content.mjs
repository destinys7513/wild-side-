// Copia el contenido de public/data.json a las tablas compartidas de Supabase.
// Uso:  SUPABASE_PAT=... node supabase/seed-content.mjs
// Es idempotente: reemplaza el contenido de cada sección.

import { readFileSync } from "node:fs";

const PROJECT_REF = "msogpfwzgitkvbppcdcj";
const PAT = process.env.SUPABASE_PAT;
if (!PAT) {
  console.error("Falta SUPABASE_PAT en el entorno.");
  process.exit(1);
}

const data = JSON.parse(readFileSync(new URL("../public/data.json", import.meta.url), "utf8"));

const sqlString = (value) => `'${String(value).replace(/'/g, "''")}'`;
const sqlJson = (value) => `${sqlString(JSON.stringify(value))}::jsonb`;

const statements = ["begin;"];

const KINDS = ["patches", "events", "champions", "items", "builds"];

for (const kind of KINDS) {
  const rows = Array.isArray(data[kind]) ? data[kind] : [];
  statements.push(`delete from public.content where kind = ${sqlString(kind)};`);
  rows.forEach((row, index) => {
    const { id, ...rest } = row;
    const stamp = `now() - interval '${index} seconds'`;
    statements.push(
      `insert into public.content (kind, id, data, created_at, updated_at) values (${sqlString(kind)}, ${Number(id)}, ${sqlJson(rest)}, ${stamp}, ${stamp});`
    );
  });
  console.log(`${kind}: ${rows.length}`);
}

const rewards = Array.isArray(data.rewards) ? data.rewards : [];
statements.push("delete from public.rewards;");
rewards.forEach((row) => {
  statements.push(
    `insert into public.rewards (id, titulo, descripcion, costo_puntos, imagen_url, activa, created_at) values (${Number(
      row.id
    )}, ${sqlString(row.titulo ?? "")}, ${sqlString(row.descripcion ?? "")}, ${Number(row.costoPuntos ?? 0)}, ${
      row.imagenUrl ? sqlString(row.imagenUrl) : "null"
    }, ${row.activa === false ? "false" : "true"}, ${sqlString(row.createdAt ?? new Date().toISOString())});`
  );
});
statements.push(
  "select setval(pg_get_serial_sequence('public.rewards', 'id'), coalesce((select max(id) from public.rewards), 1));"
);

const challenges = Array.isArray(data.challenges) ? data.challenges : [];
statements.push("delete from public.challenges;");
challenges.forEach((row) => {
  statements.push(
    `insert into public.challenges (id, titulo, descripcion, puntos_recompensa, tipo, created_at) values (${Number(
      row.id
    )}, ${sqlString(row.titulo ?? "")}, ${sqlString(row.descripcion ?? "")}, ${Number(
      row.puntosRecompensa ?? 0
    )}, ${sqlString(row.tipo ?? "diario")}, ${sqlString(row.createdAt ?? new Date().toISOString())});`
  );
});
statements.push(
  "select setval(pg_get_serial_sequence('public.challenges', 'id'), coalesce((select max(id) from public.challenges), 1));"
);

statements.push("commit;");

const sql = statements.join("\n");

const response = await fetch(`https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`, {
  method: "POST",
  headers: { Authorization: `Bearer ${PAT}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query: sql }),
});

const body = await response.text();
console.log(`rewards: ${rewards.length} · retos: ${challenges.length}`);
console.log(`HTTP ${response.status}: ${body.slice(0, 500)}`);
process.exit(response.ok ? 0 : 1);
