import { z } from "zod";

export type Range = { start: number; end: number };

/** Index 0 is Sunday. An empty day is closed. Minutes are counted from midnight. */
export const weekInput = z.array(z.array(z.object({ start: z.int().min(0).max(1440), end: z.int().min(0).max(1440) })).max(6)).length(7);

/** What is wrong with one day's hours, or null. Used by the form and checked again on the server. */
export function dayProblem(ranges: Range[]) {
  if (ranges.some((r) => r.start >= r.end)) return "The start has to be earlier than the end.";
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  if (sorted.some((r, i) => i > 0 && r.start < sorted[i - 1].end)) return "These times overlap. Change one of them or remove it.";
  return null;
}
