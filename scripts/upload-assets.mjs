#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Wild Side — publica los iconos en Supabase Storage
//
//   SUPABASE_SERVICE_KEY=... node scripts/upload-assets.mjs
//   SUPABASE_SERVICE_KEY=... node scripts/upload-assets.mjs --dry-run
//
// Los PNG viven en public/items y public/runes (los descarga el sync). Aquí se
// suben al bucket público `assets`, de forma que la web los sirve desde el CDN
// y el deploy no depende de los archivos del repo. Al terminar, `image_url` se
// reescribe en la tabla `content` con la URL pública definitiva.
//
// Usa la clave service_role, no un token personal: el workflow la recibe de
// los secretos del repositorio y no caduca.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_REF = process.env.SUPABASE_PROJECT_REF ?? "msogpfwzgitkvbppcdcj";
const DRY_RUN = process.argv.includes("--dry-run");
const BUCKET = process.env.SUPABASE_ASSETS_BUCKET ?? "assets";

// Carpeta de public/ → prefijo dentro del bucket.
const FOLDERS = ["items", "runes"];

// ── entorno ──────────────────────────────────────────────────────────────────
function loadEnv() {
  const file = path.join(root, ".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key]) continue;
    process.env[key] = raw.replace(/^["']|["']$/g, "");
  }
}

function supabaseUrl() {
  const url =
    process.env.SUPABASE_URL ??
    process.env.VITE_SUPABASE_URL ??
    `https://${PROJECT_REF}.supabase.co`;
  return url.replace(/\/+$/, "");
}

function serviceKey() {
  const key =
    process.env.SUPABASE_SERVICE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE ??
    "";
  if (!key) {
    throw new Error(
      "Falta SUPABASE_SERVICE_KEY (Supabase → Project Settings → API → service_role)."
    );
  }
  return key;
}

const assetsBaseUrl = () =>
  (
    process.env.ASSETS_BASE_URL ??
    `${supabaseUrl()}/storage/v1/object/public/${BUCKET}`
  ).replace(/\/+$/, "");

// ── Storage ──────────────────────────────────────────────────────────────────
async function uploadObject(key, body, token) {
  const res = await fetch(`${supabaseUrl()}/storage/v1/object/${BUCKET}/${key}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "image/png",
      "x-upsert": "true",
      // El nombre del archivo no cambia: se puede cachear para siempre.
      "cache-control": "public, max-age=31536000, immutable",
    },
    body,
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 200);
    if (res.status === 404) {
      throw new Error(
        `el bucket "${BUCKET}" no existe (créalo como público en Storage) · ${detail}`
      );
    }
    throw new Error(`subida de ${key} → ${res.status} ${detail}`);
  }
}

// ── Tabla `content` ──────────────────────────────────────────────────────────
async function rest(pathname, { method = "GET", body, prefer } = {}) {
  const token = serviceKey();
  const res = await fetch(`${supabaseUrl()}/rest/v1/${pathname}`, {
    method,
    headers: {
      apikey: token,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body == null ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`REST ${method} ${pathname} → ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

/** Reescribe las rutas locales (`/items/x.png`) por su URL pública. */
async function rewriteUrls(kind) {
  const rows = await rest(`content?select=kind,id,data&kind=eq.${kind}&limit=5000`);
  const pending = (rows ?? []).filter((row) => String(row.data?.image_url ?? "").startsWith("/"));
  if (!pending.length) return 0;

  const base = assetsBaseUrl();
  const payload = pending.map((row) => ({
    kind: row.kind,
    id: row.id,
    data: {
      ...row.data,
      image_url: `${base}/${String(row.data.image_url).replace(/^\/+/, "")}`,
    },
    updated_at: new Date().toISOString(),
  }));

  for (let i = 0; i < payload.length; i += 100) {
    await rest("content?on_conflict=kind,id", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: payload.slice(i, i + 100),
    });
  }
  return payload.length;
}

// ── main ─────────────────────────────────────────────────────────────────────
async function main() {
  loadEnv();

  const files = FOLDERS.flatMap((folder) => {
    const dir = path.join(root, "public", folder);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((name) => name.toLowerCase().endsWith(".png"))
      .sort()
      .map((name) => ({ key: `${folder}/${name}`, file: path.join(dir, name) }));
  });

  // Sin iconos descargados no hay nada que subir: no es un fallo. Pasa cuando el
  // sync no encontró objetos ni runas nuevas y no descargó nada.
  if (files.length === 0) {
    console.log("No hay iconos nuevos que publicar. Nada que hacer.");
    return;
  }

  console.log(`→ Publicando ${files.length} iconos en Supabase Storage…`);

  if (DRY_RUN) {
    console.log(`   [dry-run] se subirían ${files.length} archivos a ${assetsBaseUrl()}`);
    console.log("   [dry-run] no se ha escrito nada.");
    return;
  }

  const token = serviceKey();
  let uploaded = 0;
  let failed = 0;
  for (const { key, file } of files) {
    try {
      await uploadObject(key, readFileSync(file), token);
      uploaded++;
      if (uploaded % 50 === 0) console.log(`   ${uploaded}/${files.length} subidos`);
    } catch (error) {
      failed++;
      console.warn(`⚠ ${error.message}`);
    }
  }
  console.log(`   ${uploaded} subidos${failed ? ` · ${failed} con error` : ""}`);

  for (const kind of FOLDERS) {
    const changed = await rewriteUrls(kind);
    console.log(`   ${kind}: ${changed} filas ahora usan la URL pública`);
  }
  console.log(`✓ Iconos disponibles en ${assetsBaseUrl()}`);

  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error(`✗ ${error.message}`);
  process.exit(1);
});
