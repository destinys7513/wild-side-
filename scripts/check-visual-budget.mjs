#!/usr/bin/env node
/**
 * Regla anti-saturación (bloque 5).
 *
 * Cuenta lo que cuesta pintar y falla si el hub pasa del presupuesto. Así una
 * idea nueva no puede añadir animaciones caras sin que alguien lo vea.
 *
 * Uso: npm run check:visual
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const srcDir = join(root, "src");

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(srcDir);
const css = readFileSync(join(srcDir, "index.css"), "utf8");
// Los comentarios explican la técnica; no cuentan como código.
const cssCode = css.replace(/\/\*[\s\S]*?\*\//g, "");
const tsx = files.filter((f) => f.endsWith(".tsx"));

function count(text, pattern) {
  return (text.match(pattern) ?? []).length;
}

function countAll(pattern) {
  let total = 0;
  const hits = [];
  for (const file of tsx) {
    // El propio componente declara la prop: no cuenta como uso.
    if (file.endsWith("visual/Card.tsx")) continue;
    const text = readFileSync(file, "utf8");
    const n = count(text, pattern);
    if (n > 0) {
      hits.push({ file: relative(root, file), n });
      total += n;
    }
  }
  return { total, hits };
}

const checks = [];

// 1. Nada de `filter: blur()`: se repinta en cada frame y hundía la portada.
checks.push({
  name: "sin filter: blur() en CSS",
  pass: count(cssCode, /(?<!backdrop-)filter:\s*blur\(/g) === 0,
  detail: "usa máscaras radiales en su lugar",
});

// 2. La hoja respeta a quien pide menos movimiento.
checks.push({
  name: "bloque prefers-reduced-motion",
  pass: /prefers-reduced-motion:\s*reduce/.test(cssCode),
  detail: "hace falta al menos uno",
});

// 3. Presupuesto de animaciones declaradas en CSS.
const animations = count(cssCode, /^\s*animation(?:-name)?:/gm);
checks.push({
  name: "animaciones en index.css ≤ 40",
  pass: animations <= 40,
  detail: `hay ${animations}`,
});

// 4. Un solo borde giratorio siempre encendido: es lo más caro de pintar.
const alwaysBeam = countAll(/data-beam="always"|beam="always"/g);
checks.push({
  name: "bordes giratorios encendidos ≤ 1",
  pass: alwaysBeam.total <= 1,
  detail: alwaysBeam.hits.map((h) => `${h.file}:${h.n}`).join(", ") || "ninguno",
});

// 5. Las tarjetas con foco del ratón no llevan `filter` ni `backdrop-filter` extra.
const heavyCards = countAll(/card-has-spot[^"]*backdrop-blur/g);
checks.push({
  name: "sin desenfoque dentro de tarjetas con foco",
  pass: heavyCards.total === 0,
  detail: "el foco ya es un degradado barato",
});

let failed = 0;
for (const check of checks) {
  const mark = check.pass ? "PASS" : "FAIL";
  if (!check.pass) failed += 1;
  console.log(`${mark}  ${check.name} — ${check.detail}`);
}

console.log(`\n${checks.length - failed}/${checks.length} reglas dentro del presupuesto.`);
process.exit(failed === 0 ? 0 : 1);
