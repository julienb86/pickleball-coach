// Analyzes the frames of a filmed exercise with Claude and writes a draft
// evaluation (scores, DUPR estimate, tips, exercises) for the coach to check.
//
// Called by the app: supabase.functions.invoke("analyze-drill", { body: { evaluation_id, force } })
// Answers 202 at once; the analysis goes on in the background and the app
// follows video_evaluations.status (analyzing -> draft, or failed).
//
// Secrets (supabase secrets set NAME=value):
//   ANTHROPIC_API_KEY  required for a real analysis. Without it: "fixture" mode.
//   ANALYSIS_MODE      "claude" (default) or "fixture" (fake result, no cost).
//   CLAUDE_MODEL       default "claude-opus-5-5".
//   CLAUDE_EFFORT      default "high" ("medium" is faster and cheaper).
//   MAX_FRAMES         default 96: whole bursts are dropped beyond that.
//
// Runs with the coach's own rights (their JWT): row-level security applies.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { CRITERIA, SYSTEM_PROMPT, catalogText, userIntro } from "./prompt.ts";

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

const MEDIA_BUCKET = "evaluation-media";
const STALE_MS = 8 * 60 * 1000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ========== OUTPUT SCHEMA ==========
// No numeric bounds in the schema (structured outputs ignore them): values
// are clamped when saved.

const Score = z.number().describe("Note entiere de 1 a 5");

const Analysis = z.object({
  observable: z.boolean(),
  observation_quality_note: z.string(),
  principle_score: Score,
  principle_comment: z.string(),
  criteria: z.array(z.object({ label: z.string(), score: Score, comment: z.string() })),
  recurring_faults: z.array(
    z.object({ fault: z.string(), bursts: z.array(z.number()).describe("Numeros de rafale"), correction: z.string() }),
  ),
  strengths: z.array(z.string()),
  dupr_estimate: z.number().describe("Estimation DUPR, une decimale, entre 2.0 et 6.0"),
  dupr_confidence: z.enum(["faible", "moyenne", "elevee"]),
  global_level: z.enum(["debutant", "intermediaire", "avance"]),
  summary: z.string(),
  tips: z.array(z.object({ title: z.string(), description: z.string() })),
  exercises: z.array(z.object({ exercise_id: z.string(), reason: z.string() })),
});
type Analysis = z.infer<typeof Analysis>;

type CatalogExercise = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  difficulty: string | null;
};

type Frame = { path: string; burst: number; frame: number; timeMs: number };

// $ per million tokens (input, output). Unknown models are not priced.
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-opus-5": [5, 25],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-fable-5-2": [8, 40],
};

// ========== HELPERS ==========

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const clampScore = (value: number) => clamp(Math.round(value), 1, 5);

function parseFrame(path: string): Frame | null {
  const match = /b(\d+)_f(\d+)_(\d+)ms\.jpg$/.exec(path);
  if (!match) return null;
  return { path, burst: Number(match[1]), frame: Number(match[2]), timeMs: Number(match[3]) };
}

/**
 * Frames grouped by burst; whole bursts are dropped, evenly, beyond maxFrames.
 * Only frames of this evaluation's folder count: frame_paths is written by the
 * app and could point anywhere in the bucket.
 */
function groupBursts(paths: string[], folder: string, maxFrames: number): Frame[][] {
  const byBurst = new Map<number, Frame[]>();
  for (const path of paths) {
    const frame = path.startsWith(folder) ? parseFrame(path) : null;
    if (!frame) continue;
    byBurst.set(frame.burst, [...(byBurst.get(frame.burst) ?? []), frame]);
  }
  // A single oversized burst would otherwise be sent whole: maxFrames is
  // what bounds the cost of an analysis, so it holds whatever the input.
  const perBurst = Math.min(maxFrames, [...byBurst.values()].reduce((max, b) => Math.max(max, b.length), 1));
  const bursts = [...byBurst.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, frames]) => frames.sort((a, b) => a.frame - b.frame).slice(0, perBurst));

  const keep = Math.max(1, Math.floor(maxFrames / perBurst));
  if (bursts.length <= keep) return bursts;
  return Array.from({ length: keep }, (_, i) => bursts[Math.floor((i * bursts.length) / keep)]);
}

function maxFramesSetting() {
  const value = Number(Deno.env.get("MAX_FRAMES") ?? 96);
  return Number.isInteger(value) && value > 0 ? value : 96;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function clock(ms: number) {
  const s = ms / 1000;
  const minutes = Math.floor(s / 60);
  return `${String(minutes).padStart(2, "0")}:${(s - minutes * 60).toFixed(1).padStart(4, "0")}`;
}

function costUsd(model: string, usage: Record<string, number | null | undefined>) {
  const price = PRICES[model] ?? PRICES[model.replace(/-\d{8}$/, "")];
  if (!price) return null;
  const input =
    (usage.input_tokens ?? 0) +
    1.25 * (usage.cache_creation_input_tokens ?? 0) +
    0.1 * (usage.cache_read_input_tokens ?? 0);
  return Math.round(((input * price[0] + (usage.output_tokens ?? 0) * price[1]) / 1e6) * 10000) / 10000;
}

// ========== ANALYSIS ==========

async function analyzeWithClaude(input: {
  supabase: SupabaseClient;
  drillType: string;
  contextNotes: string | null;
  durationS: number | null;
  bursts: Frame[][];
  catalog: CatalogExercise[];
}) {
  const allPaths = input.bursts.flat().map((f) => f.path);
  const { data: signed, error } = await input.supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrls(allPaths, 15 * 60);
  if (error) throw new Error(`Liens des images : ${error.message}`);
  const urlOf = new Map(signed.map((s) => [s.path, s.signedUrl]));

  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    {
      type: "text",
      text: userIntro({
        drillType: input.drillType,
        contextNotes: input.contextNotes,
        durationS: input.durationS,
        burstCount: input.bursts.length,
      }),
    },
  ];
  input.bursts.forEach((burst, index) => {
    const first = burst[0].timeMs;
    const last = burst[burst.length - 1].timeMs;
    content.push({
      type: "text",
      text: `Rafale ${index + 1} — de ${clock(first)} à ${clock(last)} (${burst.length} images)`,
    });
    for (const frame of burst) {
      const url = urlOf.get(frame.path);
      if (url) content.push({ type: "image", source: { type: "url", url } });
    }
  });
  content.push({ type: "text", text: catalogText(input.catalog) });
  content.push({
    type: "text",
    text: "Analyse maintenant le joueur désigné et rends ton évaluation selon le format demandé.",
  });

  const model = Deno.env.get("CLAUDE_MODEL") ?? "claude-opus-5-5";
  const effort = (Deno.env.get("CLAUDE_EFFORT") ?? "high") as "low" | "medium" | "high" | "xhigh" | "max";
  // Server-side fallback if a safety classifier declines (not offered on Haiku).
  const fallback = model.includes("haiku")
    ? {}
    : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

  const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
  const response = await client.beta.messages.parse({
    model,
    max_tokens: 16000,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content }],
    output_config: { effort, format: betaZodOutputFormat(Analysis) },
    ...fallback,
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude a refusé d'analyser ces images. Essayez une autre vidéo.");
  }
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new Error("La réponse de Claude est incomplète. Relancez l'analyse.");
  }

  const usage = response.usage as unknown as Record<string, number | null | undefined>;
  return {
    analysis: response.parsed_output,
    model: response.model,
    usage,
    cost: costUsd(response.model, usage),
  };
}

/** A believable result without calling Claude, to test the app for free. */
function fixtureAnalysis(drillType: string, catalog: CatalogExercise[]): Analysis {
  const criteria = (CRITERIA[drillType] ?? ["Technique générale"]).slice(0, 5);
  return {
    observable: true,
    observation_quality_note: "Résultat fictif (mode test) : aucune image n'a été analysée.",
    principle_score: 3,
    principle_comment: "Exemple : geste correct à vitesse modérée, qui se dégrade quand le rythme accélère.",
    criteria: criteria.map((label, i) => ({
      label,
      score: [3, 2, 4, 3, 2][i] ?? 3,
      comment: "Exemple de commentaire (mode test).",
    })),
    recurring_faults: [
      { fault: "Exemple : raquette trop basse entre deux frappes", bursts: [2, 5, 9], correction: "Garder la tête de raquette devant la poitrine." },
    ],
    strengths: ["Bonne attitude d'équilibre", "Régularité sur les balles faciles"],
    dupr_estimate: 3.2,
    dupr_confidence: "faible",
    global_level: "intermediaire",
    summary: "Résultat fictif généré en mode test, sans appel à Claude. Configurez ANTHROPIC_API_KEY pour une vraie analyse.",
    tips: [
      { title: "Raquette devant", description: "Exemple : entre chaque coup, ramène la raquette devant toi, à hauteur de poitrine." },
      { title: "Genoux fléchis", description: "Exemple : descends avec les jambes plutôt qu'avec le dos." },
      { title: "Frappe devant", description: "Exemple : prends la balle devant ton corps, pas à côté." },
    ],
    exercises: catalog.slice(0, 4).map((e) => ({ exercise_id: e.id, reason: "Exemple (mode test)." })),
  };
}

async function saveDraft(
  supabase: SupabaseClient,
  evaluationId: string,
  drillType: string,
  analysis: Analysis,
  catalog: CatalogExercise[],
) {
  const faults = analysis.recurring_faults
    .map((f) => `• ${f.fault}${f.bursts.length ? ` (rafales ${f.bursts.join(", ")})` : ""} → ${f.correction}`)
    .join("\n");

  const removed = await Promise.all([
    supabase.from("evaluation_scores").delete().eq("evaluation_id", evaluationId),
    supabase.from("evaluation_items").delete().eq("evaluation_id", evaluationId),
  ]);
  for (const r of removed) if (r.error) throw new Error(r.error.message);

  const score = await supabase.from("evaluation_scores").insert({
    evaluation_id: evaluationId,
    skill: drillType,
    score: clampScore(analysis.principle_score),
    comment: [analysis.principle_comment, faults && `Défauts récurrents :\n${faults}`].filter(Boolean).join("\n\n"),
    criteria: analysis.criteria.map((c) => ({ label: c.label, score: clampScore(c.score), comment: c.comment })),
  });
  if (score.error) throw new Error(score.error.message);

  const byId = new Map(catalog.map((e) => [e.id, e]));
  const exercises = analysis.exercises.filter((e) => byId.has(e.exercise_id));
  const items = [
    ...analysis.tips.map((tip) => ({
      kind: "conseil",
      title: tip.title,
      description: tip.description,
      category: drillType,
      difficulty: null,
      exercise_id: null,
    })),
    ...exercises.map(({ exercise_id, reason }) => {
      const exercise = byId.get(exercise_id)!;
      return {
        kind: "exercice",
        title: exercise.title,
        description: [`Pourquoi : ${reason}`, exercise.description].filter(Boolean).join("\n\n"),
        category: exercise.category,
        difficulty: exercise.difficulty,
        exercise_id,
      };
    }),
  ].map((item, position) => ({ ...item, position, evaluation_id: evaluationId }));
  if (items.length > 0) {
    const inserted = await supabase.from("evaluation_items").insert(items);
    if (inserted.error) throw new Error(inserted.error.message);
  }

  const dupr = Math.round(clamp(analysis.dupr_estimate, 1, 8) * 10) / 10;
  const summary = analysis.observable
    ? analysis.summary
    : `⚠️ ${analysis.observation_quality_note}\n\n${analysis.summary}`;
  return { dupr, summary };
}

async function runAnalysis(supabase: SupabaseClient, evaluation: Record<string, unknown>) {
  const id = evaluation.id as string;
  try {
    const drillType = evaluation.drill_type as string;
    const folder = `${evaluation.player_id}/${id}/frames/`;
    const bursts = groupBursts(evaluation.frame_paths as string[], folder, maxFramesSetting());
    if (bursts.length === 0) throw new Error("Aucune image à analyser");

    const { data: catalog, error } = await supabase
      .from("exercises")
      .select("id, title, description, category, difficulty")
      .eq("category", drillType)
      .order("position");
    if (error) throw new Error(`Catalogue : ${error.message}`);

    const useFixture = Deno.env.get("ANALYSIS_MODE") === "fixture" || !Deno.env.get("ANTHROPIC_API_KEY");
    const result = useFixture
      ? { analysis: fixtureAnalysis(drillType, catalog), model: "fixture", usage: {}, cost: 0 }
      : await analyzeWithClaude({
          supabase,
          drillType,
          contextNotes: evaluation.context_notes as string | null,
          durationS: evaluation.video_duration_s === null ? null : Number(evaluation.video_duration_s),
          bursts,
          catalog,
        });

    const { dupr, summary } = await saveDraft(supabase, id, drillType, result.analysis, catalog);
    const update = await supabase
      .from("video_evaluations")
      .update({
        status: "draft",
        error: null,
        ai_model: result.model,
        ai_cost_usd: result.cost,
        ai_raw: {
          analysis: result.analysis,
          usage: result.usage,
          frames_sent: bursts.flat().length,
          bursts_sent: bursts.length,
        },
        dupr_estimate: dupr,
        dupr_confidence: result.analysis.dupr_confidence,
        global_level: result.analysis.global_level,
        summary,
        strengths: result.analysis.strengths,
      })
      .eq("id", id);
    if (update.error) throw new Error(update.error.message);
  } catch (e) {
    const message =
      e instanceof Anthropic.APIError
        ? `Claude (${e.status ?? "réseau"}) : ${e.message}`
        : e instanceof Error
          ? e.message
          : String(e);
    console.error("analyze-drill", id, message);
    await supabase.from("video_evaluations").update({ status: "failed", error: message }).eq("id", id);
  }
}

// ========== ENTRY POINT ==========

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Methode non autorisee" });

  const authorization = req.headers.get("Authorization");
  if (!authorization) return reply(401, { error: "Connexion requise" });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
    { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } },
  );

  const { data: userData, error: userError } = await supabase.auth.getUser(authorization.replace(/^Bearer /, ""));
  if (userError || !userData.user) return reply(401, { error: "Session expiree, reconnectez-vous" });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, approved")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profile?.role !== "coach" || !profile.approved) return reply(403, { error: "Reserve aux coachs" });

  let body: { evaluation_id?: string; force?: boolean };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "Requete invalide" });
  }
  if (typeof body?.evaluation_id !== "string" || !UUID.test(body.evaluation_id)) {
    return reply(400, { error: "evaluation_id manquant ou invalide" });
  }

  const { data: evaluation, error } = await supabase
    .from("video_evaluations")
    .select(
      "id, player_id, status, source, drill_type, frame_paths, context_notes, video_duration_s, ai_model, updated_at",
    )
    .eq("id", body.evaluation_id)
    .maybeSingle();
  // Database details stay in the logs, not in the answer.
  if (error) {
    console.error("analyze-drill", body.evaluation_id, error.message);
    return reply(500, { error: "Lecture de l'evaluation impossible, reessayez" });
  }
  if (!evaluation) return reply(404, { error: "Evaluation introuvable" });
  if (evaluation.source !== "drill" || !evaluation.drill_type) {
    return reply(400, { error: "Cette evaluation n'est pas un exercice filme" });
  }
  if (evaluation.status === "published") {
    return reply(409, { error: "Evaluation deja publiee : elle ne peut plus etre reanalysee" });
  }
  const running =
    evaluation.status === "analyzing" && Date.now() - new Date(evaluation.updated_at).getTime() < STALE_MS;
  if (running) return reply(409, { error: "Analyse deja en cours" });
  // Each analysis costs money: a second one only on an explicit "Relancer".
  if (evaluation.status === "draft" && evaluation.ai_model && !body.force) {
    return reply(409, { error: "Deja analysee : utilisez Relancer l'analyse" });
  }
  if (!evaluation.frame_paths?.length) return reply(400, { error: "Aucune image envoyee pour cette evaluation" });

  // Compare-and-set on updated_at (bumped by every write): of two calls made
  // at the same moment, only one starts a paid analysis.
  const started = await supabase
    .from("video_evaluations")
    .update({ status: "analyzing", error: null })
    .eq("id", evaluation.id)
    .eq("updated_at", evaluation.updated_at)
    .select("id");
  if (started.error) {
    console.error("analyze-drill", evaluation.id, started.error.message);
    return reply(500, { error: "Demarrage de l'analyse impossible, reessayez" });
  }
  if (started.data.length === 0) return reply(409, { error: "Analyse deja en cours" });

  EdgeRuntime.waitUntil(runAnalysis(supabase, evaluation));
  return reply(202, { status: "analyzing" });
});
