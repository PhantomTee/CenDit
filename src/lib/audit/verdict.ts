/**
 * Rule-based verdict sentences. No language model, no invented facts:
 * every phrase is chosen by a fixed rule from the score result and raw inputs.
 */
import type { AuditInput, AuditResult, FlagCode } from "./score";

export interface Verdict {
  headline: string;
  sentences: string[];
  /** Reason codes named in the verdict, in order. */
  reasons: FlagCode[];
}

const REASON_ORDER: FlagCode[] = [
  "small_sample",
  "low_coverage",
  "outlier_dependence",
  "one_direction",
  "single_asset",
  "negative_median",
  "window_contradiction",
  "evidence_weak",
  "low_win_rate",
  "negative_sharpe",
];

const pct = (x: number | null | undefined): string => (typeof x === "number" ? `${Math.round(x * 10) / 10}%` : "unavailable");

export function reasonPhrase(code: FlagCode, input: AuditInput): string {
  const w = input.windows[input.window];
  switch (code) {
    case "small_sample":
      return `small sample (${w.scored ?? "unknown"} scored positions)`;
    case "low_coverage":
      return `low coverage (${typeof w.coverageRatio === "number" ? Math.round(w.coverageRatio * 100) + "%" : "unavailable"} of sampled positions scored)`;
    case "negative_median":
      return `negative ${input.window} median (${pct(w.medianReturnPct)})`;
    case "outlier_dependence":
      return `outlier dependence (average ${pct(w.meanReturnPct)} versus median ${pct(w.medianReturnPct)})`;
    case "window_contradiction":
      return "1D, 7D and 30D medians disagree in sign";
    case "single_asset":
      return `single-asset dependence (${pct(input.topAssetSharePct)} in one asset)`;
    case "one_direction":
      return `one-direction record (${pct(Math.max(input.longSharePct ?? 0, input.shortSharePct ?? 0))} ${
        (input.longSharePct ?? 0) >= (input.shortSharePct ?? 0) ? "long" : "short"
      })`;
    case "evidence_weak":
      return "weak source evidence (most events assumed, retrospective, auto-generated or unlinked)";
    case "low_win_rate":
      return `low win rate (${pct(w.winRatePct)})`;
    case "negative_sharpe":
      return "Sharpe ratio at or below zero";
    default:
      return code;
  }
}

const signed = (x: number | null | undefined): string => (typeof x === "number" ? `${x > 0 ? "+" : ""}${Math.round(x * 10) / 10}%` : "unavailable");

/**
 * One plain-English line for the shareable Audit Card, picked by fixed rules: the first fired
 * reason in REASON_ORDER, worded for someone who has never seen a score breakdown.
 */
export function plainVerdict(result: AuditResult, input: AuditInput): string {
  const w = input.windows[input.window];
  const first = REASON_ORDER.find((c) => result.flags.includes(c));
  switch (first) {
    case "small_sample":
      return `Only ${w.scored ?? 0} scored calls in ${input.window}. Too few to trust yet.`;
    case "low_coverage":
      return `Only ${typeof w.coverageRatio === "number" ? Math.round(w.coverageRatio * 100) + "%" : "a few"} of its ${input.window} calls could be scored.`;
    case "outlier_dependence":
      return `A few big wins carry the record. The typical ${input.window} call made ${signed(w.medianReturnPct)}.`;
    case "one_direction": {
      const long = (input.longSharePct ?? 0) >= (input.shortSharePct ?? 0);
      return `${pct(Math.max(input.longSharePct ?? 0, input.shortSharePct ?? 0))} of calls are ${long ? "long" : "short"}. The record rides one market direction.`;
    }
    case "single_asset":
      return `${pct(input.topAssetSharePct)} of calls are on one asset.`;
    case "negative_median":
      return `The typical ${input.window} call lost money (median ${signed(w.medianReturnPct)}).`;
    case "window_contradiction":
      return "Short-term and longer-term results point in different directions.";
    case "evidence_weak":
      return "Most calls lack a clear, linked source post.";
    case "low_win_rate":
      return `Only ${pct(w.winRatePct)} of ${input.window} calls were winners.`;
    case "negative_sharpe":
      return "The gains do not make up for the swings.";
    default:
      return result.band === "Pass"
        ? "Clears every check: sample, coverage, consistency, concentration and evidence."
        : "Scores low across several checks. The receipt shows each one.";
  }
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function buildVerdict(result: AuditResult, input: AuditInput): Verdict {
  const reasons = REASON_ORDER.filter((c) => result.flags.includes(c));
  const firedFails = result.hardFails.filter((r) => r.fired);
  const firedCautions = result.hardCautions.filter((r) => r.fired);
  const sentences: string[] = [];

  let headline: string;
  if (result.band === "Fail") headline = `Fails the audit with ${result.score} of 100.`;
  else if (result.band === "Caution") headline = `Caution, ${result.score} of 100.`;
  else headline = `Passes the audit with ${result.score} of 100.`;

  if (firedFails.length) sentences.push(`Hard fail: ${joinList(firedFails.map((r) => r.label.toLowerCase()))}.`);
  if (firedCautions.length && result.band !== "Fail")
    sentences.push(`Capped at Caution: ${joinList(firedCautions.map((r) => r.label.toLowerCase()))}.`);

  if (reasons.length) {
    // Every fired reason is named. Nothing is hidden behind "plus N more".
    const named = reasons.map((c) => reasonPhrase(c, input));
    sentences.push(`${result.band === "Pass" ? "Watch for" : "Downgraded for"} ${joinList(named)}.`);
  } else {
    sentences.push("No downgrade flag fired: sample, coverage, returns, consistency, concentration and evidence all clear their thresholds.");
  }

  const estimated = result.components.flatMap((c) => c.parts.filter((p) => p.estimated).map((p) => p.label.toLowerCase()));
  if (estimated.length) sentences.push(`Scored at half because unavailable: ${joinList(estimated)}.`);

  return { headline, sentences, reasons };
}
