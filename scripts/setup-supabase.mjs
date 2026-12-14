#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Wild Side — configuración automática de Supabase
//
//   Opción A (todo automático, necesita un Personal Access Token):
//     node scripts/setup-supabase.mjs --token sbp_xxxxxxxx
//
//   Opción B (si ya tienes las claves a mano):
//     node scripts/setup-supabase.mjs --url https://xxx.supabase.co --anon-key eyJ...
//
// Con la opción A el script: ejecuta supabase/schema.sql, copia la URL y la
// publishable/anon key, escribe .env.local y configura Site URL + Redirect URLs.
// ─────────────────────────────────────────────────────────────────────────────
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV_FILE = path.join(root, ".env.local");
const SCHEMA_FILE = path.join(root, "supabase", "schema.sql");
const API = "https://api.supabase.com/v1";

const LOCAL = "http://localhost:5173";
const PROD = "https://wild-rift-two.vercel.app";
const REDIRECTS = [
  `${LOCAL}/login`,
  `${LOCAL}/reset-password`,
  `${PROD}/login`,
  `${PROD}/reset-password`,
];

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const token = flag("--token") ?? process.env.SUPABASE_ACCESS_TOKEN;
const urlArg = flag("--url");
const anonArg = flag("--anon-key");
const refArg = flag("--ref");

async function api(pass, endpoint, init = {}) {
  const res = await fetch(`${API}${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${pass}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data);
    throw new Error(`${init.method ?? "GET"} ${endpoint} → HTTP ${res.status}: ${detail}`);
  }
  return data;
}

async function writeEnv(supabaseUrl, anonKey) {
  const header = [
    "# Wild Side — claves públicas de Supabase (seguras de tener en el cliente).",
    "# Generado por scripts/setup-supabase.mjs",
  ].join("\n");
  await writeFile(
    ENV_FILE,
    `${header}\nVITE_SUPABASE_URL=${supabaseUrl}\nVITE_SUPABASE_ANON_KEY=${anonKey}\n`,
    "utf8",
  );
}

async function verify(supabaseUrl, anonKey) {
  const health = await fetch(`${supabaseUrl}/auth/v1/health`, { headers: { apikey: anonKey } });
  console.log(`  auth/v1/health        → ${health.status}`);

  const rest = await fetch(`${supabaseUrl}/rest/v1/profiles?select=username&limit=1`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  });
  const body = await rest.text();
  console.log(`  rest/v1/profiles      → ${rest.status} ${body.slice(0, 120)}`);
  if (rest.status === 404) {
    console.log("  ⚠ Falta el esquema: ejecuta supabase/schema.sql en el SQL Editor.");
  }
  return health.ok && rest.ok;
}

// Divide un script SQL en sentencias sueltas (respeta $$ ... $$ y las comillas).
function splitStatements(sql) {
  const stmts = [];
  let buf = "";
  let inDollar = false;
  let inSingle = false;
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const two = sql.slice(i, i + 2);
    if (!inSingle && two === "$$") {
      inDollar = !inDollar;
      buf += two;
      i += 2;
      continue;
    }
    if (!inDollar && ch === "'") {
      if (inSingle && sql[i + 1] === "'") {
        buf += "''";
        i += 2;
        continue;
      }
      inSingle = !inSingle;
      buf += ch;
      i += 1;
      continue;
    }
    if (!inDollar && !inSingle && two === "--") {
      const nl = sql.indexOf("\n", i);
      const end = nl === -1 ? sql.length : nl;
      buf += sql.slice(i, end);
      i = end;
      continue;
    }
    if (!inDollar && !inSingle && ch === ";") {
      buf += ch;
      stmts.push(buf.trim());
      buf = "";
      i += 1;
      continue;
    }
    buf += ch;
    i += 1;
  }
  if (buf.trim()) stmts.push(buf.trim());
  return stmts.filter((s) => s.replace(/--[^\n]*/g, "").replace(/;/g, "").trim().length > 0);
}

async function fullSetup(pass) {
  const projects = await api(pass, "/projects");
  if (!Array.isArray(projects) || projects.length === 0) {
    throw new Error("La cuenta no tiene proyectos Supabase. Crea uno en https://supabase.com/dashboard/new");
  }
  let project = refArg
    ? projects.find((p) => p.ref === refArg || p.id === refArg)
    : projects.length === 1
      ? projects[0]
      : projects[0];
  if (!project) throw new Error(`No encuentro el proyecto ${refArg}. Disponibles: ${projects.map((p) => p.ref).join(", ")}`);

  if (projects.length > 1 && !refArg) {
    console.log(`Hay ${projects.length} proyectos; uso "${project.name}" (${project.ref}).`);
    console.log(`  otros: ${projects.filter((p) => p.ref !== project.ref).map((p) => `${p.name} (${p.ref})`).join(", ")}`);
  }
  const ref = project.ref;
  const supabaseUrl = `https://${ref}.supabase.co`;
  console.log(`\nProyecto: ${project.name}  (${ref})`);

  console.log("\n1/4 · Ejecutando supabase/schema.sql…");
  const schema = await readFile(SCHEMA_FILE, "utf8");
  try {
    await api(pass, `/projects/${ref}/database/query`, {
      method: "POST",
      body: JSON.stringify({ query: schema }),
    });
  } catch (err) {
    console.log(`  el script completo falló (${err.message.slice(0, 90)}); reintento sentencia por sentencia…`);
    const stmts = splitStatements(schema);
    for (const [n, stmt] of stmts.entries()) {
      try {
        await api(pass, `/projects/${ref}/database/query`, {
          method: "POST",
          body: JSON.stringify({ query: stmt }),
        });
      } catch (inner) {
        throw new Error(`sentencia ${n + 1}/${stmts.length} falló: ${inner.message.slice(0, 200)}`);
      }
    }
    console.log(`  aplicadas ${stmts.length} sentencias.`);
  }
  console.log("  esquema aplicado (tablas profiles + support_requests, RLS, triggers).");

  console.log("\n2/4 · Configurando autenticación (Site URL + Redirect URLs)…");
  await api(pass, `/projects/${ref}/config/auth`, {
    method: "PATCH",
    body: JSON.stringify({
      site_url: LOCAL,
      uri_allow_list: REDIRECTS.join(","),
      mailer_autoconfirm: true,
    }),
  });
  console.log(`  site_url=${LOCAL}`);
  REDIRECTS.forEach((u) => console.log(`  + ${u}`));
  console.log("  Confirm email desactivado (registro con sesión inmediata).");

  console.log("\n3/4 · Leyendo claves públicas…");
  let anonKey = null;
  try {
    const keys = await api(pass, `/projects/${ref}/api-keys?reveal=true`);
    const found =
      keys.find((k) => k.type === "publishable") ??
      keys.find((k) => typeof k.api_key === "string" && k.api_key.startsWith("sb_publishable")) ??
      keys.find((k) => k.name === "anon");
    anonKey = found?.api_key ?? found?.key ?? null;
  } catch (err) {
    console.log(`  no pude leerlas por API (${err.message.slice(0, 120)})`);
  }
  if (!anonKey) {
    console.log(`\n  👉 Cópialas a mano en ${ENV_FILE}:`);
    console.log(`     VITE_SUPABASE_URL=${supabaseUrl}`);
    console.log("     VITE_SUPABASE_ANON_KEY=<Settings → API Keys → publishable key>");
    return false;
  }

  await writeEnv(supabaseUrl, anonKey);
  console.log(`  .env.local escrito (URL ${supabaseUrl}, clave ${anonKey.slice(0, 12)}…)`);

  console.log("\n4/4 · Verificando…");
  const ok = await verify(supabaseUrl, anonKey);
  return ok;
}

async function main() {
  if (token) {
    const ok = await fullSetup(token);
    console.log(ok ? "\n✅ Supabase configurado." : "\n⚠ Configuración incompleta: revisa los mensajes de arriba.");
    process.exit(ok ? 0 : 1);
  }
  if (urlArg && anonArg) {
    await writeEnv(urlArg.replace(/\/+$/, ""), anonArg);
    console.log(`.env.local escrito. Verificando ${urlArg}…`);
    const ok = await verify(urlArg.replace(/\/+$/, ""), anonArg);
    process.exit(ok ? 0 : 1);
  }
  console.log(`Uso:
  node scripts/setup-supabase.mjs --token sbp_xxx
  node scripts/setup-supabase.mjs --url https://xxx.supabase.co --anon-key eyJ...

El token se crea en https://supabase.com/dashboard/account/tokens`);
  process.exit(1);
}

main().catch((err) => {
  console.error(`\n❌ ${err.message}`);
  process.exit(1);
});
