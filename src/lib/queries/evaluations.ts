import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError, FunctionsRelayError } from "@supabase/supabase-js";

import { Club } from "@/constants/club";
import { useAuth } from "@/hooks/use-auth";
import { base64ToBytes } from "@/lib/bytes";
import type { DuprConfidence } from "@/lib/dupr";
import type { LevelKey } from "@/lib/exercise-library";
import { supabase } from "@/lib/supabase";
import { BURSTS, FRAMES_PER_BURST, extractBursts, frameFileName } from "@/lib/video-frames";

// See supabase/019_video_evaluations.sql.

export type EvaluationStatus = "uploading" | "analyzing" | "draft" | "published" | "failed";
export type EvaluationSource = "drill" | "pbvision" | "manual";

export type Criterion = { label: string; score: number; comment: string };

export type EvaluationScore = {
  id?: string;
  skill: string;
  score: number;
  comment: string | null;
  criteria: Criterion[];
};

export type EvaluationItem = {
  id?: string;
  position: number;
  kind: "conseil" | "exercice";
  title: string;
  description: string | null;
  category: string | null;
  difficulty: string | null;
  exercise_id: string | null;
};

export type EvaluationSummary = {
  id: string;
  player_id: string;
  coach_id: string | null;
  source: EvaluationSource;
  drill_type: string | null;
  status: EvaluationStatus;
  dupr_estimate: number | null;
  global_level: LevelKey | null;
  error: string | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
};

export type Evaluation = EvaluationSummary & {
  frame_paths: string[];
  video_duration_s: number | null;
  context_notes: string | null;
  ai_model: string | null;
  ai_cost_usd: number | null;
  dupr_confidence: DuprConfidence | null;
  summary: string | null;
  strengths: string[];
  evaluation_scores: EvaluationScore[];
  evaluation_items: EvaluationItem[];
};

/** What the coach edits before publishing. */
export type EvaluationDraft = {
  dupr_estimate: number | null;
  dupr_confidence: DuprConfidence | null;
  global_level: LevelKey | null;
  summary: string | null;
  strengths: string[];
  scores: EvaluationScore[];
  items: EvaluationItem[];
};

export const STATUS_LABELS: Record<EvaluationStatus, string> = {
  uploading: "Envoi des images",
  analyzing: "Analyse en cours…",
  draft: "Brouillon à relire",
  published: "Publiée",
  failed: "Échec",
};

export const STATUS_COLORS: Record<EvaluationStatus, string> = {
  uploading: "#d97a00",
  analyzing: "#d97a00",
  draft: Club.red,
  published: "#1e8e5a",
  failed: "#c0392b",
};

export const EVALUATIONS_KEY = ["evaluations"];
const MEDIA_BUCKET = "evaluation-media";
const SUMMARY_COLUMNS =
  "id, player_id, coach_id, source, drill_type, status, dupr_estimate, global_level, error, created_at, updated_at, published_at";
const DETAIL_COLUMNS = `${SUMMARY_COLUMNS}, frame_paths, video_duration_s, context_notes, ai_model, ai_cost_usd,
  dupr_confidence, summary, strengths,
  evaluation_scores (id, skill, score, comment, criteria),
  evaluation_items (id, position, kind, title, description, category, difficulty, exercise_id)`;

/** An analysis that has not answered after this long was cut off by the server. */
export const ANALYSIS_STALE_MS = 8 * 60 * 1000;

function isWorking(status: EvaluationStatus | undefined) {
  return status === "uploading" || status === "analyzing";
}

/** Postgres returns numeric columns as strings. */
function normalize<T extends Partial<Evaluation>>(row: T): T {
  const toNumber = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  const out: T = { ...row, dupr_estimate: toNumber(row.dupr_estimate) };
  if ("ai_cost_usd" in row) out.ai_cost_usd = toNumber(row.ai_cost_usd);
  if ("video_duration_s" in row) out.video_duration_s = toNumber(row.video_duration_s);
  if (row.evaluation_items) out.evaluation_items = [...row.evaluation_items].sort((a, b) => a.position - b.position);
  return out;
}

// ========== COACH ==========

/** Every evaluation of the club, newest first. Refreshes while one is being analyzed. */
export function useEvaluations() {
  return useQuery({
    queryKey: EVALUATIONS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("video_evaluations")
        .select(SUMMARY_COLUMNS)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as EvaluationSummary[]).map(normalize);
    },
    refetchInterval: (query) => (query.state.data?.some((e) => isWorking(e.status)) ? 5000 : false),
  });
}

/** One evaluation with its scores and items (coach, or the player once published). */
export function useEvaluation(id: string | undefined) {
  return useQuery({
    queryKey: [...EVALUATIONS_KEY, id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("video_evaluations")
        .select(DETAIL_COLUMNS)
        .eq("id", id!)
        .single();
      if (error) throw error;
      return normalize(data as unknown as Evaluation);
    },
    refetchInterval: (query) => (isWorking(query.state.data?.status) ? 4000 : false),
  });
}

/** Every approved member of the club (players and coaches): who can be evaluated (see 020). */
export function usePlayers() {
  return useQuery({
    queryKey: ["players"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, role, full_name, avatar_photo_at, avatar_emoji, current_level, current_dupr")
        .eq("approved", true)
        .order("full_name");
      if (error) throw error;
      return data as {
        id: string;
        role: "coach" | "player";
        full_name: string | null;
        avatar_photo_at: string | null;
        avatar_emoji: string | null;
        current_level: LevelKey | null;
        current_dupr: number | null;
      }[];
    },
  });
}

export type UploadProgress = { done: number; total: number };

type NewDrillEvaluation = {
  playerId: string;
  drillType: string;
  contextNotes: string;
  videoUri: string;
  durationMs: number | null;
  onProgress?: (progress: UploadProgress) => void;
};

/**
 * Creates the evaluation, takes the bursts out of the video on the phone and
 * uploads them (the video itself stays on the phone), then starts the
 * analysis. Returns the evaluation id as soon as the analysis has started.
 */
export function useCreateDrillEvaluation() {
  const coachId = useAuth().session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ playerId, drillType, contextNotes, videoUri, durationMs, onProgress }: NewDrillEvaluation) => {
      if (!coachId) throw new Error("Vous n'êtes pas connecté");

      const { data, error } = await supabase
        .from("video_evaluations")
        .insert({
          player_id: playerId,
          coach_id: coachId,
          source: "drill",
          drill_type: drillType,
          context_notes: contextNotes.trim() || null,
          status: "uploading",
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      const evaluationId = data.id as string;

      const media = supabase.storage.from(MEDIA_BUCKET);
      const total = BURSTS * FRAMES_PER_BURST;
      const paths: string[] = [];
      onProgress?.({ done: 0, total });

      try {
        const { durationS } = await extractBursts(videoUri, durationMs ? durationMs / 1000 : null, async (frame) => {
          const path = `${playerId}/${evaluationId}/frames/${frameFileName(frame)}`;
          const upload = await media.upload(path, base64ToBytes(frame.base64), {
            contentType: "image/jpeg",
            upsert: true,
          });
          if (upload.error) throw new Error(upload.error.message);
          paths.push(path);
          onProgress?.({ done: paths.length, total });
        });

        const update = await supabase
          .from("video_evaluations")
          .update({ frame_paths: paths, video_duration_s: Math.round(durationS * 10) / 10 })
          .eq("id", evaluationId);
        if (update.error) throw new Error(update.error.message);
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        await supabase
          .from("video_evaluations")
          .update({ status: "failed", error: `Envoi des images : ${message}`, frame_paths: paths })
          .eq("id", evaluationId);
        throw new Error(message);
      }

      // The analysis runs on the server; the evaluation screen follows its
      // status. If it cannot start, the frames are safe: the coach retries
      // from the evaluation screen.
      try {
        await invokeAnalysis(evaluationId, false);
        return { id: evaluationId, analysisError: null };
      } catch (e) {
        return { id: evaluationId, analysisError: e instanceof Error ? e.message : String(e) };
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEY }),
  });
}

async function invokeAnalysis(evaluationId: string, force: boolean) {
  const { error } = await supabase.functions.invoke("analyze-drill", {
    body: { evaluation_id: evaluationId, force },
  });
  if (!error) return;
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response;
    if (response.status === 404) {
      throw new Error("la fonction analyze-drill n'est pas déployée sur cette base (voir supabase/README.md)");
    }
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? `erreur ${response.status} du serveur d'analyse`);
  }
  if (error instanceof FunctionsRelayError) {
    throw new Error("le serveur d'analyse n'a pas répondu (fonction pas déployée ou en erreur)");
  }
  throw new Error("le serveur d'analyse est injoignable. Vérifiez la connexion et réessayez.");
}

/** Starts (or, with force, restarts) the analysis of an evaluation's frames. */
export function useAnalyzeEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, force }: { id: string; force: boolean }) => invokeAnalysis(id, force),
    onSettled: () => queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEY }),
  });
}

/** An evaluation written by hand by the coach, without video. */
export function useCreateManualEvaluation() {
  const coachId = useAuth().session?.user.id;
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ playerId, drillType }: { playerId: string; drillType: string | null }) => {
      if (!coachId) throw new Error("Vous n'êtes pas connecté");
      const { data, error } = await supabase
        .from("video_evaluations")
        .insert({ player_id: playerId, coach_id: coachId, source: "manual", drill_type: drillType, status: "draft" })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEY }),
  });
}

/** Saves the coach's corrections: replaces all scores and items of the evaluation. */
export function useSaveEvaluationDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, draft }: { id: string; draft: EvaluationDraft }) => {
      const update = await supabase
        .from("video_evaluations")
        .update({
          dupr_estimate: draft.dupr_estimate,
          dupr_confidence: draft.dupr_confidence,
          global_level: draft.global_level,
          summary: draft.summary?.trim() || null,
          strengths: draft.strengths.map((s) => s.trim()).filter(Boolean),
        })
        .eq("id", id);
      if (update.error) throw new Error(update.error.message);

      const removedScores = await supabase.from("evaluation_scores").delete().eq("evaluation_id", id);
      if (removedScores.error) throw new Error(removedScores.error.message);
      if (draft.scores.length > 0) {
        const { error } = await supabase.from("evaluation_scores").insert(
          draft.scores.map((s) => ({
            evaluation_id: id,
            skill: s.skill,
            score: s.score,
            comment: s.comment?.trim() || null,
            criteria: s.criteria,
          })),
        );
        if (error) throw new Error(error.message);
      }

      const removedItems = await supabase.from("evaluation_items").delete().eq("evaluation_id", id);
      if (removedItems.error) throw new Error(removedItems.error.message);
      const items = draft.items.filter((i) => i.title.trim());
      if (items.length > 0) {
        const { error } = await supabase.from("evaluation_items").insert(
          items.map((item, position) => ({
            evaluation_id: id,
            position,
            kind: item.kind,
            title: item.title.trim(),
            description: item.description?.trim() || null,
            category: item.category,
            difficulty: item.difficulty,
            exercise_id: item.exercise_id,
          })),
        );
        if (error) throw new Error(error.message);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEY }),
  });
}

/** Sends the evaluation to the player and records the scores in their history. */
export function usePublishEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("publish_evaluation", { p_evaluation_id: id });
      if (error) throw new Error(error.message);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEY }),
        queryClient.invalidateQueries({ queryKey: ["players"] }),
      ]),
  });
}

/** Deletes the evaluation and its frames. */
export function useDeleteEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, framePaths }: { id: string; framePaths: string[] }) => {
      if (framePaths.length > 0) {
        // Frames left behind are harmless; the row is what matters.
        await supabase.storage.from(MEDIA_BUCKET).remove(framePaths);
      }
      const { error } = await supabase.from("video_evaluations").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEY }),
  });
}

// ========== PLAYER ==========

/** The signed-in player's published evaluations, newest first. */
export function useMyEvaluations() {
  const playerId = useAuth().session?.user.id;
  return useQuery({
    queryKey: [...EVALUATIONS_KEY, "mine", playerId],
    enabled: !!playerId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("video_evaluations")
        .select(DETAIL_COLUMNS)
        .eq("player_id", playerId!)
        .eq("status", "published")
        .order("published_at", { ascending: false });
      if (error) throw error;
      return (data as unknown as Evaluation[]).map(normalize);
    },
  });
}

// ========== FRAMES ==========

/** Signed links (1 hour) to some frames: the first of each burst. */
export function useFrameUrls(framePaths: string[] | undefined) {
  const firstOfBursts = (framePaths ?? []).filter((p) => /_f0_/.test(p));
  return useQuery({
    queryKey: ["evaluation-frames", firstOfBursts],
    enabled: firstOfBursts.length > 0,
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(firstOfBursts, 3600);
      if (error) throw error;
      return data.map((d) => d.signedUrl).filter((url): url is string => !!url);
    },
  });
}
