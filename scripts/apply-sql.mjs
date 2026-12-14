#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Wild Side — aplica un archivo .sql a la base de datos del proyecto.
//
//   SUPABASE_ACCESS_TOKEN=sbp_xxxx node scripts/apply-sql.mjs supabase/hub-extras.sql
//   node scripts/apply-sql.mjs --token sbp_xxxx supabase/hub-extras.sql
//
// Necesita un Personal Access Token de Supabase (cuenta → Account → Access
// Tokens). La clave pública del cliente no puede crear tablas.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = Object.fromEntries(
  readFileSync(path.join(root, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((line) => line.includes("=") && !line.trim().startsWith("#"))
    .map((line) => [
      line.slice(0, line.indexOf("=")).trim(),
      line.slice(line.indexOf("=") + 1).trim(),
    ])
);

const BASE = (env.VITE_SUPABASE_URL ?? "").replace(/\/+$/, "");
if (!BASE) {
  console.error("Falta VITE_SUPABASE_URL en .env.local");
  process.exit(1);
}
const ref = BASE.replace("https://", "").split(".")[0];

const args = process.argv.slice(2);
const token = args.includes("--token")
  ? args[args.indexOf("--token") + 1]
  : process.env.SUPABASE_ACCESS_TOKEN ?? process.env.SUPABASE_PAT;
const fileArg = args.find((arg) => arg.endsWith(".sql")) ?? "supabase/hub-extras.sql";

if (!token) {
  console.error("Falta el token. Usa --token sbp_xxxx o SUPABASE_ACCESS_TOKEN.");
  process.exit(1);
}

const file = path.resolve(root, fileArg);
const sql = readFileSync(file, "utf8");
console.log(`Aplicando ${path.relative(root, file)} (${sql.length} caracteres) en ${ref}…`);

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ query: sql }),
});

const text = await res.text();
if (!res.ok) {
  console.error(`Error ${res.status}: ${text.slice(0, 600)}`);
  process.exit(1);
}

console.log("SQL aplicado sin errores.");
console.log(text.slice(0, 400));
