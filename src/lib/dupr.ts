// DUPR estimate (2.0 to 5.5+) and the club's three levels, used by the
// video evaluations. Same thresholds as the prompt of the analyze-drill Edge
// Function (supabase/functions/analyze-drill/prompt.ts): change both together.

import { LEVELS, PRINCIPLES, type LevelKey } from "@/lib/exercise-library";

export type DuprConfidence = "faible" | "moyenne" | "elevee";

export const CONFIDENCE_LABELS: Record<DuprConfidence, string> = {
  faible: "Confiance faible",
  moyenne: "Confiance moyenne",
  elevee: "Confiance élevée",
};

/** < 3.0 débutant, 3.0 to 3.9 intermédiaire, 4.0 and more avancé. */
export function levelFromDupr(dupr: number): LevelKey {
  if (dupr < 3) return "debutant";
  if (dupr < 4) return "intermediaire";
  return "avance";
}

export function levelLabel(level: string | null | undefined): string | null {
  return LEVELS.find((l) => l.key === level)?.label ?? null;
}

export function principleLabel(key: string | null | undefined): string {
  return PRINCIPLES.find((p) => p.key === key)?.label ?? key ?? "";
}

export function formatDupr(dupr: number | string | null | undefined): string | null {
  if (dupr === null || dupr === undefined || dupr === "") return null;
  const value = Number(dupr);
  return Number.isFinite(value) ? value.toFixed(1) : null;
}

/** Text typed by the coach ("3,5" or "3.5") to a DUPR value, or null if invalid. */
export function parseDupr(text: string): number | null {
  const value = Number(text.trim().replace(",", "."));
  if (!Number.isFinite(value) || value < 1 || value > 8) return null;
  return Math.round(value * 10) / 10;
}
