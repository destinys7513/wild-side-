// Función Edge `sync-now`: lanza el workflow de GitHub que sincroniza el
// contenido con la web oficial. El botón del panel de admin la llama.
//
// Secretos que necesita (Supabase → Project Settings → Edge Functions → Secrets):
//   GITHUB_TOKEN     token de GitHub con permiso "Actions: write" sobre el repo
//   GITHUB_REPO      destinys7513/wild-side-
//   GITHUB_WORKFLOW  sync-wildrift.yml   (opcional)
//   GITHUB_REF       main                (opcional)
//
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase sola.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "Usa POST." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const repo = Deno.env.get("GITHUB_REPO");
  const token = Deno.env.get("GITHUB_TOKEN");
  const workflow = Deno.env.get("GITHUB_WORKFLOW") ?? "sync-wildrift.yml";
  const ref = Deno.env.get("GITHUB_REF") ?? "main";

  if (!url || !serviceKey) return json({ ok: false, error: "Falta la configuración de Supabase." }, 500);
  if (!repo || !token) {
    const missing = [!repo ? "GITHUB_REPO" : null, !token ? "GITHUB_TOKEN" : null]
      .filter(Boolean)
      .join(" y ");
    return json({ ok: false, error: `Falta el secreto ${missing} en la función.` }, 500);
  }

  const auth = req.headers.get("Authorization") ?? "";
  const jwt = auth.replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ ok: false, error: "Inicia sesión." }, 401);

  const admin = createClient(url, serviceKey);
  const { data: userData, error: userError } = await admin.auth.getUser(jwt);
  if (userError || !userData.user) return json({ ok: false, error: "Sesión no válida." }, 401);

  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (profile?.role !== "admin") return json({ ok: false, error: "Solo el admin." }, 403);

  const dispatch = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        "User-Agent": "WildSideHub",
      },
      body: JSON.stringify({ ref }),
    }
  );

  if (!dispatch.ok) {
    const text = await dispatch.text();
    return json(
      { ok: false, error: `GitHub respondió ${dispatch.status}: ${text.slice(0, 200)}` },
      502
    );
  }

  return json({ ok: true, message: "Sincronización lanzada. Tarda un par de minutos." });
});
