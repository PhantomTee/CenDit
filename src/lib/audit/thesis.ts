/**
 * Thesis Strength. A Centaur Audit computation, not a Centaur field.
 * Strength = 50% backer quality + 20% backer breadth + 15% status + 15% importance.
 */
import type { Band } from "./score";

export type ThesisStatusKey = "active" | "emerging" | "stale" | "invalidated" | "target_hit" | "expired" | "played_out";

export const STRENGTH_WEIGHTS = { backerQuality: 0.5, breadth: 0.2, status: 0.15, importance: 0.15 } as const;
export const BREADTH_FULL_AT = 10;
export const IMPORTANCE_FULL_AT = 200;
export const STATUS_FACTOR: Record<ThesisStatusKey, number> = {
  active: 1,
  emerging: 0.8,
  target_hit: 0.6,
  stale: 0.4,
  played_out: 0.3,
  expired: 0.2,
  invalidated: 0,
};

export interface BackerScore {
  score: number | null;
  band: Band | null;
}

export interface ThesisStrength {
  value: number;
  label: "Strong" | "Moderate" | "Weak";
  parts: { label: string; factor: number; weight: number; points: number; detail: string }[];
  scoredBackers: number;
  passingBackers: number;
}

export function thesisStrength(
  backers: BackerScore[],
  backerCount: number,
  status: ThesisStatusKey,
  importance: number,
): ThesisStrength {
  const scored = backers.filter((b): b is { score: number; band: Band } => typeof b.score === "number" && b.band !== null);
  const passing = scored.filter((b) => b.band === "Pass").length;
  // Unscored backers count as 50 so missing data neither helps nor sinks the thesis.
  const qualityFactor = backers.length
    ? backers.reduce((s, b) => s + (typeof b.score === "number" ? b.score : 50), 0) / backers.length / 100
    : 0.5;
  const breadthFactor = Math.min(1, backerCount / BREADTH_FULL_AT);
  const statusFactor = STATUS_FACTOR[status] ?? 0;
  const importanceFactor = Math.min(1, Math.log(1 + Math.max(0, importance)) / Math.log(1 + IMPORTANCE_FULL_AT));
  const parts = [
    {
      label: "Backer quality",
      factor: qualityFactor,
      weight: STRENGTH_WEIGHTS.backerQuality,
      detail: `Mean Audit Score of ${backers.length} backers, ${scored.length} scored, unscored counted as 50`,
    },
    { label: "Backer breadth", factor: breadthFactor, weight: STRENGTH_WEIGHTS.breadth, detail: `${backerCount} backers, full at ${BREADTH_FULL_AT}` },
    { label: "Status", factor: statusFactor, weight: STRENGTH_WEIGHTS.status, detail: `${status} = ${statusFactor}` },
    {
      label: "Importance",
      factor: importanceFactor,
      weight: STRENGTH_WEIGHTS.importance,
      detail: `ln(1 + ${Math.round(importance * 100) / 100}) / ln(1 + ${IMPORTANCE_FULL_AT}), capped at 1`,
    },
  ].map((p) => ({ ...p, points: Math.round(p.factor * p.weight * 1000) / 10 }));
  const value = Math.round(parts.reduce((s, p) => s + p.factor * p.weight, 0) * 1000) / 10;
  return {
    value,
    label: value >= 65 ? "Strong" : value >= 40 ? "Moderate" : "Weak",
    parts,
    scoredBackers: scored.length,
    passingBackers: passing,
  };
}
