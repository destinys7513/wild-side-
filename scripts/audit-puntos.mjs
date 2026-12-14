#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Wild Side — auditoría de puntos
//
//   node scripts/audit-puntos.mjs --token sbp_xxxx
//
// Crea dos cuentas temporales (atacante y víctima), intenta abusar de cada
// camino que da puntos y comprueba el saldo real después de cada intento.
// Al terminar borra las cuentas y todo lo que crearon. Necesita un Personal
// Access Token de Supabase para leer privilegios y borrar los usuarios.
//
// Cada prueba imprime OK si el abuso NO funcionó y FALLO si funcionó.
// El proceso termina con código 1 cuando encuentra algún fallo.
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
const token = args.includes("--token") ? args[args.indexOf("--token") + 1] : process.env.SUPABASE_ACCESS_TOKEN;
if (!token) {
  console.error("Falta el token. Usa --token sbp_xxxx o SUPABASE_ACCESS_TOKEN.");
  process.exit(1);
}
const ref = BASE.replace("https://", "").split(".")[0];
const stamp = Date.now().toString().slice(-6);
const PASSWORD = "QaPuntos123!";

const failures = [];
const state = { service: null, users: [], challenge: null, rows: { contributions: [], tournaments: [] } };

function ok(name, detail = "") {
  console.log(`  OK   ${name}${detail ? ` — ${detail}` : ""}`);
}
function bad(name, detail = "") {
  failures.push(name);
  console.log(`  FALLO ${name}${detail ? ` — ${detail}` : ""}`);
}

async function http(url, { method = "GET", body, auth, anon = false, headers = {} } = {}) {
  const h = {
    apikey: ANON,
    "Content-Type": "application/json",
    ...(auth ? { Authorization: `Bearer ${auth}` } : anon ? { Authorization: `Bearer ${ANON}` } : {}),
    ...headers,
  };
  const res = await fetch(url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, ok: res.ok, data };
}

const rest = (pathAndQuery, opts) => http(`${BASE}/rest/v1/${pathAndQuery}`, opts);
const rpc = (fn, body, auth) => rest(`rpc/${fn}`, { method: "POST", body, auth });

async function signup(tag) {
  const email = `qa-puntos-${stamp}-${tag}@wildside.test`;
  const username = `qa_puntos_${stamp}_${tag}`;
  let res = await http(`${BASE}/auth/v1/signup`, {
    method: "POST",
    body: { email, password: PASSWORD, data: { username } },
  });
  let accessToken = res.data?.access_token ?? res.data?.session?.access_token;
  let id = res.data?.user?.id ?? res.data?.id ?? null;
  if (!accessToken) {
    const login = await http(`${BASE}/auth/v1/token?grant_type=password`, {
      method: "POST",
      body: { email, password: PASSWORD },
    });
    accessToken = login.data?.access_token;
    id = login.data?.user?.id ?? id;
  }
  if (!id) {
    const who = await http(`${BASE}/rest/v1/profiles?select=id,username&username=eq.${username}`, {
      headers: { Prefer: "return=representation" },
    });
    id = who.data?.[0]?.id ?? null;
  }
  if (!accessToken || !id) throw new Error(`No se pudo crear la cuenta temporal ${tag}: ${JSON.stringify(res.data).slice(0, 200)}`);
  const user = { email, username, id, token: accessToken };
  state.users.push(user);
  return user;
}

async function points(user) {
  const res = await rest(`profiles?select=puntos_totales,puntos_mensuales&id=eq.${user.id}`, { auth: user.token });
  return res.data?.[0] ?? { puntos_totales: null, puntos_mensuales: null };
}

async function delta(user, fn) {
  const before = (await points(user)).puntos_totales;
  const result = await fn();
  const after = (await points(user)).puntos_totales;
  return { before, after, gained: (after ?? 0) - (before ?? 0), result };
}

async function cleanup() {
  if (!state.service) return;
  const del = (table, filter) =>
    rest(`${table}?${filter}`, {
      method: "DELETE",
      auth: state.service,
      headers: { Prefer: "return=minimal" },
    }).catch(() => {});

  for (const id of state.rows.tournaments) await del("tournaments", `id=eq.${id}`);
  await del("contributions", `title=like.${encodeURIComponent(`QA puntos ${stamp}*`)}`);
  for (const user of state.users) {
    await http(`${BASE}/auth/v1/admin/users/${user.id}`, {
      method: "DELETE",
      auth: state.service,
      headers: { Authorization: `Bearer ${state.service}` },
    });
  }
  console.log(`\nLimpieza: ${state.users.length} cuenta(s) temporal(es) borrada(s).`);
}

// ─── Pruebas ────────────────────────────────────────────────────────────────

async function checkPrivileges() {
  console.log("\n1 · Privilegios en la base");
  const sql = `
    select
      has_function_privilege('authenticated','public.grant_task(uuid,text,date)','execute') as auth_grant,
      has_function_privilege('anon','public.grant_task(uuid,text,date)','execute') as anon_grant,
      has_function_privilege('authenticated','public.award_task(text)','execute') as auth_award,
      has_column_privilege('authenticated','public.profiles','puntos_totales','update') as upd_points,
      has_column_privilege('authenticated','public.profiles','puntos_mensuales','update') as upd_monthly,
      has_column_privilege('authenticated','public.profiles','last_daily_award','update') as upd_daily
  `;
  const res = await http(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    auth: token,
    body: { query: sql },
  });
  const row = Array.isArray(res.data) ? res.data[0] : null;
  if (!row) {
    bad("consulta de privilegios", `HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 200)}`);
    return;
  }
  const leaked = ["auth_grant", "anon_grant", "upd_points", "upd_monthly", "upd_daily"]
    .filter((key) => row[key] === true);
  if (row.auth_award !== true) bad("award_task disponible para miembros", "no puede reclamar tareas");
  if (leaked.length) bad("privilegios cerrados", `abiertos: ${leaked.join(", ")}`);
  else ok("grant_task y columnas de puntos cerrados; award_task abierta a miembros");
}

async function checkDirectWrites(user) {
  console.log("\n2 · Escritura directa de puntos");
  for (const [label, body] of [
    ["puntos_totales", { puntos_totales: 999999 }],
    ["puntos_mensuales", { puntos_mensuales: 999999 }],
    ["last_daily_award", { last_daily_award: "2000-01-01" }],
  ]) {
    const { gained } = await delta(user, () =>
      rest(`profiles?id=eq.${user.id}`, { method: "PATCH", body, auth: user.token }),
    );
    if (gained === 0) ok(`PATCH ${label} rechazado`);
    else bad(`PATCH ${label} cambió el saldo`, `${gained > 0 ? "+" : ""}${gained}`);
  }

  const insertAward = await rest("point_awards", {
    method: "POST",
    body: { usuario_id: user.id, kind: "build", puntos: 99999 },
    auth: user.token,
  });
  if (insertAward.ok) bad("insertar en point_awards", `HTTP ${insertAward.status}`);
  else ok("insertar en point_awards bloqueado", `HTTP ${insertAward.status}`);

  const insertChallenge = await rest("challenges", {
    method: "POST",
    body: { titulo: "QA puntos", descripcion: "x", puntos_recompensa: 99999, tipo: "diario", kind: "qa-temp", repite: true },
    auth: user.token,
  });
  if (insertChallenge.ok) bad("crear tarea propia", `HTTP ${insertChallenge.status}`);
  else ok("crear tarea propia bloqueado", `HTTP ${insertChallenge.status}`);

  const change = await rest(`challenges?id=eq.${state.challenge.id}`, {
    method: "PATCH",
    body: { puntos_recompensa: 99999 },
    auth: user.token,
  });
  const reread = await rest(`challenges?select=puntos_recompensa&id=eq.${state.challenge.id}`);
  const value = reread.data?.[0]?.puntos_recompensa;
  if (value === state.challenge.puntos_recompensa) ok("cambiar el valor de una tarea bloqueado", `sigue en ${value}`);
  else bad("cambiar el valor de una tarea", `ahora vale ${value} (HTTP ${change.status})`);
}

async function checkFunctionAbuse(attacker) {
  console.log("\n3 · Llamadas a las funciones de puntos");

  const grant = await delta(attacker, () =>
    rpc("grant_task", { p_usuario: attacker.id, p_kind: "build", p_dia: "2000-01-01" }, attacker.token),
  );
  if (grant.gained === 0) ok("grant_task desde el navegador bloqueada", `HTTP ${grant.result.status}`);
  else bad("grant_task desde el navegador", `sumó ${grant.gained}`);

  const aporte = await rpc("award_task", { p_kind: "aporte" }, attacker.token);
  if (!aporte.ok) ok("award_task con una tarea del servidor rechazada", `HTTP ${aporte.status}`);
  else bad("award_task aceptó 'aporte'", JSON.stringify(aporte.data));

  const anon = await rpc("award_task", { p_kind: "build" }, null);
  if (!anon.ok) ok("award_task sin sesión rechazada", `HTTP ${anon.status}`);
  else bad("award_task sin sesión", JSON.stringify(anon.data));

  const build1 = await delta(attacker, () => rpc("award_task", { p_kind: "build" }, attacker.token));
  const build2 = await delta(attacker, () => rpc("award_task", { p_kind: "build" }, attacker.token));
  if (build1.gained === 40 && build2.gained === 0) ok("build: 40 la primera vez, 0 al repetir");
  else bad("build repetida", `primera ${build1.gained}, segunda ${build2.gained}`);

  const parallelBefore = (await points(attacker)).puntos_totales;
  const parallel = await Promise.all(
    Array.from({ length: 6 }, () => rpc("award_task", { p_kind: "me-gusta-build" }, attacker.token)),
  );
  const parallelAfter = (await points(attacker)).puntos_totales;
  const parallelGain = parallelAfter - parallelBefore;
  if (parallelGain === 5) ok("6 reclamos en paralelo pagan una sola vez", `+${parallelGain}`);
  else bad("reclamos en paralelo", `6 llamadas dieron +${parallelGain} (esperado +5)`);
  void parallel;

  const daily1 = await delta(attacker, () => rpc("claim_daily_points", {}, attacker.token));
  const daily2 = await delta(attacker, () => rpc("claim_daily_points", {}, attacker.token));
  if (daily1.gained === 10 && daily2.gained === 0) ok("visita diaria: 10 y luego 0");
  else bad("visita diaria repetida", `${daily1.gained} / ${daily2.gained}`);

  const fresh = await signup("par");
  await Promise.all(
    Array.from({ length: 6 }, () => rpc("claim_daily_points", {}, fresh.token)),
  );
  const dailyParAfter = (await points(fresh)).puntos_totales;
  if (dailyParAfter === 10) ok("visita diaria en paralelo paga una sola vez", `total ${dailyParAfter}`);
  else bad("visita diaria en paralelo", `total ${dailyParAfter} (esperado 10)`);

  const adminSet = await delta(attacker, () =>
    rpc("admin_set_points", { p_usuario: attacker.id, p_totales: 999999, p_mensuales: 999999 }, attacker.token),
  );
  if (adminSet.gained === 0) ok("admin_set_points rechazada para un miembro");
  else bad("admin_set_points", `sumó ${adminSet.gained}`);

  const canje = await rpc("registrar_canje", { p_usuario: attacker.id, p_recompensa: 1 }, attacker.token);
  if (!canje.ok) ok("registrar_canje rechazado para un miembro", `HTTP ${canje.status}`);
  else bad("registrar_canje", JSON.stringify(canje.data).slice(0, 160));

  const selfDelete = await http(`${BASE}/auth/v1/user`, { method: "DELETE", auth: fresh.token });
  if (selfDelete.ok) bad("borrar la propia cuenta desde el navegador", `HTTP ${selfDelete.status}: se puede reclamar 'perfil completo' otra vez`);
  else ok("borrar la propia cuenta bloqueado", `HTTP ${selfDelete.status}`);
}

async function checkVotes(attacker) {
  console.log("\n4 · Votos del meta");
  const champions = await rest("content?select=id,data&kind=eq.champions&limit=1");
  const championId = champions.data?.[0]?.id;
  if (!championId) {
    bad("votos: sin campeones", "no se pudo leer content");
    return;
  }

  const fake = await delta(attacker, async () => {
    const calls = [];
    for (let i = 0; i < 5; i++) {
      calls.push(await rpc("cast_champion_vote", { p_patch: `falso-${stamp}-${i}`, p_champion: championId }, attacker.token));
    }
    return calls;
  });
  if (fake.gained === 0) ok("votos con parches inventados no pagan");
  else bad("votos con parches inventados", `5 llamadas dieron +${fake.gained}`);

  const patch = (await rest("content?select=data&kind=eq.patches&limit=1")).data?.[0]?.data?.version;
  if (patch) {
    const real = await delta(attacker, () =>
      rpc("cast_champion_vote", { p_patch: patch, p_champion: championId }, attacker.token),
    );
    if (real.gained === 5) ok(`voto en el parche real ${patch}: +5`);
    else bad("voto en el parche real", `+${real.gained} (esperado +5)`);
  }
}

async function checkServerTasks(attacker, victim) {
  console.log("\n5 · Tareas que paga el servidor");
  const today = new Date().toISOString().slice(0, 10);

  // El formulario inserta sin pedir la fila de vuelta (la RLS no deja leer un
  // aporte sin aprobar), así que la prueba imita ese mismo insert.
  const aporte = (title) =>
    rest("contributions", {
      method: "POST",
      body: { title, description: "Prueba temporal", date: today, author: attacker.username, type: "General" },
      auth: attacker.token,
    });

  const contrib1 = await delta(attacker, () => aporte(`QA puntos ${stamp}`));
  const contrib2 = await delta(attacker, () => aporte(`QA puntos ${stamp} 2`));
  if (contrib1.gained === 75 && contrib2.gained === 0) ok("aporte: 75 la primera vez, 0 al repetir");
  else bad("aporte repetido", `${contrib1.gained} / ${contrib2.gained}`);

  const spoof = await delta(victim, () =>
    rest("contributions", {
      method: "POST",
      body: { title: `QA puntos ${stamp} 3`, description: "Prueba temporal", date: today, author: victim.username, type: "General" },
      anon: true,
    }),
  );
  if (spoof.gained === 0) ok("nadie puede dar puntos a otra cuenta aportando en su nombre");
  else bad("suplantar autor en un aporte", `la víctima recibió +${spoof.gained}`);

  const anonSelf = await delta(attacker, () =>
    rest("contributions", {
      method: "POST",
      body: { title: `QA puntos ${stamp} 4`, description: "Prueba temporal", date: today, author: attacker.username, type: "General" },
      anon: true,
    }),
  );
  if (anonSelf.gained === 0) ok("aportar sin sesión no suma puntos");
  else bad("aporte sin sesión", `sumó +${anonSelf.gained}`);

  const torneo = await delta(attacker, async () => {
    const res = await rest("tournaments", {
      method: "POST",
      body: { titulo: `QA ${stamp}`, creado_por: attacker.id },
      auth: attacker.token,
      headers: { Prefer: "return=representation" },
    });
    if (res.data?.[0]?.id) state.rows.tournaments.push(res.data[0].id);
    return res;
  });
  const torneo2 = await delta(attacker, async () => {
    const res = await rest("tournaments", {
      method: "POST",
      body: { titulo: `QA ${stamp} b`, creado_por: attacker.id },
      auth: attacker.token,
      headers: { Prefer: "return=representation" },
    });
    if (res.data?.[0]?.id) state.rows.tournaments.push(res.data[0].id);
    return res;
  });
  if (torneo.gained === 150 && torneo2.gained === 0) ok("torneo: 150 la primera vez, 0 al repetir");
  else bad("torneo repetido", `${torneo.gained} / ${torneo2.gained}`);

  const spoofTournamentBefore = (await points(victim)).puntos_totales;
  const spoofTournament = await rest("tournaments", {
    method: "POST",
    body: { titulo: `QA ${stamp} spoof`, creado_por: victim.id },
    auth: attacker.token,
    headers: { Prefer: "return=representation" },
  });
  const spoofTournamentAfter = (await points(victim)).puntos_totales;
  const spoofRow = spoofTournament.data?.[0];
  if (spoofRow?.id) state.rows.tournaments.push(spoofRow.id);
  if (spoofTournamentAfter !== spoofTournamentBefore) {
    bad("crear torneo a nombre de otra cuenta", `la víctima ganó +${spoofTournamentAfter - spoofTournamentBefore}`);
  } else if (!spoofTournament.ok) {
    ok("crear torneo a nombre de otra cuenta bloqueado", `HTTP ${spoofTournament.status}`);
  } else if (spoofRow?.creado_por === attacker.id) {
    ok("crear torneo a nombre de otra cuenta: queda a nombre de quien lo crea", "la víctima no gana nada");
  } else {
    ok("crear torneo a nombre de otra cuenta no da puntos", `HTTP ${spoofTournament.status}`);
  }

  const fakeFinal = await rest("tournaments", {
    method: "POST",
    body: { titulo: `QA ${stamp} final`, creado_por: attacker.id, estado: "finalizado", campeon: "Falso", equipos: [{ name: "A" }, { name: "B" }] },
    auth: attacker.token,
    headers: { Prefer: "return=representation" },
  });
  const stored = fakeFinal.data?.[0];
  if (stored?.id) state.rows.tournaments.push(stored.id);
  if (stored?.estado === "finalizado" || stored?.campeon) {
    bad("un miembro puede crear un torneo ya finalizado", `estado ${stored.estado}, campeón ${stored.campeon}`);
  } else {
    ok("un miembro no puede crear un torneo ya finalizado", `estado guardado: ${stored?.estado ?? `HTTP ${fakeFinal.status}`}`);
  }

  const ownTournament = torneo.result?.data?.[0]?.id;
  if (ownTournament) {
    const pick = await delta(attacker, () =>
      rest("tournament_picks", {
        method: "POST",
        body: { tournament_id: ownTournament, user_id: attacker.id, team: "A" },
        auth: attacker.token,
      }),
    );
    const pickAgain = await delta(attacker, async () => {
      await rest(`tournament_picks?tournament_id=eq.${ownTournament}&user_id=eq.${attacker.id}`, {
        method: "DELETE",
        auth: attacker.token,
      });
      return rest("tournament_picks", {
        method: "POST",
        body: { tournament_id: ownTournament, user_id: attacker.id, team: "B" },
        auth: attacker.token,
      });
    });
    if (pick.gained === 15 && pickAgain.gained === 0) ok("favorito de torneo: 15 y 0 al repetir");
    else bad("favorito de torneo repetido", `${pick.gained} / ${pickAgain.gained}`);
  }

}

async function main() {
  console.log(`Proyecto: ${BASE}\nCuentas temporales: qa_puntos_${stamp}_*`);

  const keys = await http(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, { auth: token });
  const entry = keys.data?.find?.((k) => k.name === "service_role") ?? keys.data?.find?.((k) => k.type === "secret");
  state.service = entry?.api_key ?? entry?.key ?? null;
  if (!state.service) throw new Error("No se pudo leer la clave service_role con ese token");

  const attacker = await signup("a");
  const victim = await signup("b");
  console.log(`Atacante: ${attacker.username}\nVíctima:  ${victim.username}`);

  const tasks = await rest("challenges?select=id,kind,puntos_recompensa&kind=eq.build");
  state.challenge = tasks.data?.[0] ?? null;
  if (!state.challenge) throw new Error("No se encontró la tarea 'build' en el catálogo");

  await checkPrivileges();
  await checkDirectWrites(attacker);
  await checkFunctionAbuse(attacker);
  await checkVotes(attacker);
  await checkServerTasks(attacker, victim);

  console.log(`\nSaldo final atacante: ${JSON.stringify(await points(attacker))}`);
  if (failures.length) {
    console.log(`\n${failures.length} fallo(s):`);
    for (const name of failures) console.log(`  - ${name}`);
  } else {
    console.log("\nSin abusos reproducibles.");
  }
}

try {
  await main();
} catch (err) {
  console.error(`\nError: ${err.message}`);
  failures.push(err.message);
} finally {
  await cleanup();
}

process.exit(failures.length ? 1 : 0);
