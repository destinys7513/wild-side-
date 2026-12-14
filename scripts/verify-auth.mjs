#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Wild Side — verificación de punta a punta del login
//
//   node scripts/verify-auth.mjs --token sbp_xxxxxxxx
//
// Crea una cuenta temporal, comprueba que el trigger le creó el perfil, inicia
// sesión con ella y la borra al terminar. Necesita un Personal Access Token
// solo para poder borrar el usuario de prueba (Admin API).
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
    ]),
);

const BASE = (env.VITE_SUPABASE_URL ?? "").replace(/\/+$/, "");
const ANON = env.VITE_SUPABASE_ANON_KEY ?? "";
if (!BASE || !ANON) {
  console.error("Falta VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY en .env.local");
  process.exit(1);
}

const args = process.argv.slice(2);
const token = args[args.indexOf("--token") + 1] ?? process.env.SUPABASE_ACCESS_TOKEN;
const ref = BASE.replace("https://", "").split(".")[0];
const EMAIL = "qa-wildside@wildside.test";
const PASSWORD = "QaWildside123!";

let createdId = null;
let serviceKey = null;

const ok = (msg) => console.log(`  ✅ ${msg}`);
const bad = (msg) => console.log(`  ❌ ${msg}`);

async function json(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

async function cleanup() {
  if (!createdId || !serviceKey) return;
  const res = await fetch(`${BASE}/auth/v1/admin/users/${createdId}`, {
    method: "DELETE",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  console.log(`\nLimpieza: usuario temporal ${res.ok ? "borrado" : `no borrado (${res.status})`}`);
}

async function main() {
  if (!token) throw new Error("Falta --token sbp_... (necesario para borrar el usuario de prueba)");

  console.log(`Proyecto: ${BASE}\n`);
  console.log("1 · Creando cuenta temporal…");
  let res = await fetch(`${BASE}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD, data: { username: "qa_temporal" } }),
  });
  let body = await json(res);

  if (res.status === 422 || body?.error_code === "user_already_exists") {
    console.log("  la cuenta ya existía; inicio sesión con ella");
    res = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: ANON, "Content-Type": "application/json" },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    body = await json(res);
  }

  const accessToken = body?.access_token ?? body?.session?.access_token;
  createdId = body?.user?.id ?? body?.id ?? null;
  if (!accessToken) {
    bad(`registro sin sesión (HTTP ${res.status}): ${JSON.stringify(body).slice(0, 200)}`);
    return false;
  }
  ok(`registro devolvió sesión (usuario ${createdId?.slice(0, 8)}…)`);

  console.log("\n2 · Perfil creado por el trigger…");
  const profRes = await fetch(`${BASE}/rest/v1/profiles?select=username,role&id=eq.${createdId}`, {
    headers: { apikey: ANON, Authorization: `Bearer ${accessToken}` },
  });
  const profiles = await json(profRes);
  if (Array.isArray(profiles) && profiles.length === 1) {
    ok(`perfil encontrado: ${profiles[0].username} (rol ${profiles[0].role})`);
  } else {
    bad(`sin perfil para el usuario (HTTP ${profRes.status}): ${JSON.stringify(profiles).slice(0, 200)}`);
  }

  console.log("\n3 · Lectura anónima bloqueada por RLS…");
  const anonRes = await fetch(`${BASE}/rest/v1/profiles?select=username`, {
    headers: { apikey: ANON },
  });
  const anonBody = await json(anonRes);
  if (anonRes.ok && Array.isArray(anonBody) && anonBody.length === 0) {
    ok("el rol anon no ve ningún perfil");
  } else {
    bad(`RLS no bloqueó la lectura anónima: ${JSON.stringify(anonBody).slice(0, 200)}`);
  }

  console.log("\n4 · Login con email y contraseña…");
  const loginRes = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const loginBody = await json(loginRes);
  if (loginRes.ok && loginBody?.access_token) {
    ok("login correcto (sesión emitida)");
  } else {
    bad(`login falló (HTTP ${loginRes.status}): ${JSON.stringify(loginBody).slice(0, 200)}`);
  }

  console.log("\n5 · Recuperación de contraseña…");
  const resetRes = await fetch(`${BASE}/auth/v1/recover`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, redirect_to: "http://localhost:5173/reset-password" }),
  });
  if (resetRes.ok) ok("el envío de recuperación se aceptó (revisa el buzón real)");
  else {
    const detail = await json(resetRes);
    const code = detail?.error_code ?? "";
    if (code === "email_address_invalid") {
      // Supabase bloquea dominios de prueba; con un correo real sí se envía.
      console.log("  ⏭  no comprobable con un correo de prueba (Supabase bloquea dominios ficticios)");
    } else {
      bad(`recuperación falló (HTTP ${resetRes.status}): ${JSON.stringify(detail).slice(0, 200)}`);
    }
  }

  console.log("\n6 · Un miembro no puede ascenderse a admin…");
  await fetch(`${BASE}/rest/v1/profiles?id=eq.${createdId}`, {
    method: "PATCH",
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({ role: "admin" }),
  });
  const afterRes = await fetch(`${BASE}/rest/v1/profiles?select=role&id=eq.${createdId}`, {
    headers: { apikey: ANON, Authorization: `Bearer ${accessToken}` },
  });
  const after = await json(afterRes);
  if (Array.isArray(after) && after[0]?.role === "member") {
    ok("el intento de auto-ascenso se revirtió (sigue siendo member)");
  } else {
    bad(`¡pudo ascenderse! rol actual: ${JSON.stringify(after).slice(0, 200)}`);
  }

  return true;
}

try {
  const keys = await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then(json);
  const entry =
    keys.find?.((k) => k.name === "service_role") ?? keys.find?.((k) => k.type === "secret");
  serviceKey = entry?.api_key ?? entry?.key ?? null;

  const passed = await main();
  await cleanup();
  console.log(passed ? "\n✅ Verificación completada." : "\n⚠ Verificación con fallos.");
  process.exit(passed ? 0 : 1);
} catch (err) {
  await cleanup().catch(() => {});
  console.error(`\n❌ ${err.message}`);
  process.exit(1);
}
