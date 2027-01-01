import {
  aiPointSchema,
  OPTIONAL_AREA_IDS,
  areaSchema,
  type AreaId,
  type Point,
  type Review,
} from "./model";

/** Words that say nothing measurable. A point resting on one is never Confirmed. */
const VAGUE_PATTERN = /\b(modern|simple|asap|quickly|user[-\s]?friendly)\b/gi;

const MIN_QUOTE_CHARS = 3;

export type Range = { start: number; end: number };

/**
 * Lower-cases the text and removes all whitespace, keeping for every remaining
 * character the index it came from. Typographic quotes and dashes are
 * straightened so a quote typed with plain ones still matches.
 */
export function normalizeWithMap(text: string): { norm: string; map: number[] } {
  const chars: string[] = [];
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const raw = text[i] ?? "";
    if (/[\s\u200B\uFEFF]/.test(raw)) continue;
    const straight = raw
      .replace(/[\u2018\u2019\u201A\u2032]/, "'")
      .replace(/[\u201C\u201D\u201E\u2033]/, '"')
      .replace(/[\u2013\u2014]/, "-");
    const lower = straight.toLowerCase();
    for (let j = 0; j < lower.length; j++) {
      chars.push(lower[j] ?? "");
      map.push(i);
    }
  }
  return { norm: chars.join(""), map };
}

/** Where the quote sits in the request, ignoring case and spacing; null when it is not there. */
export function findQuoteRange(request: string, quote: string): Range | null {
  const needle = normalizeWithMap(quote).norm;
  if (needle.length < MIN_QUOTE_CHARS) return null;
  const { norm, map } = normalizeWithMap(request);
  const at = norm.indexOf(needle);
  if (at === -1) return null;
  const start = map[at];
  const last = map[at + needle.length - 1];
  if (start === undefined || last === undefined) return null;
  return { start, end: last + 1 };
}

export function quoteExists(request: string, quote: string): boolean {
  return findQuoteRange(request, quote) !== null;
}

export function findVagueRanges(text: string): (Range & { word: string })[] {
  const out: (Range & { word: string })[] = [];
  for (const m of text.matchAll(VAGUE_PATTERN)) {
    out.push({ start: m.index, end: m.index + m[0].length, word: m[0] });
  }
  return out;
}

export function findVagueWords(text: string): string[] {
  const seen = new Set<string>();
  for (const r of findVagueRanges(text)) {
    seen.add(r.word.toLowerCase().replace(/\s+/g, "-").replace("userfriendly", "user-friendly"));
  }
  return [...seen];
}

export function hasVagueWord(text: string): boolean {
  return findVagueRanges(text).length > 0;
}

/**
 * Turns whatever the AI returned into points we can trust:
 * - anything that is not a well-formed point is dropped,
 * - a point whose quote is not in the request is dropped,
 * - a point that rests on a vague word is marked Unclear.
 */
export function verifyPoints(
  request: string,
  candidates: unknown[],
): { points: Point[]; dropped: number } {
  const points: Point[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const candidate of candidates) {
    const parsed = aiPointSchema.safeParse(candidate);
    if (!parsed.success || !quoteExists(request, parsed.data.quote)) {
      dropped++;
      continue;
    }
    const p = parsed.data;
    const key = `${p.area}|${normalizeWithMap(p.value).norm}|${normalizeWithMap(p.quote).norm}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const vague = hasVagueWord(p.value) || hasVagueWord(p.quote);
    points.push({ ...p, label: vague ? "Unclear" : p.label, id: `p${points.length + 1}`, source: "request" });
  }
  return { points, dropped };
}

export function buildReview(request: string, candidates: unknown[], notRelevant: unknown[]): Review {
  const { points, dropped } = verifyPoints(request, candidates);
  const covered = new Set(points.map((p) => p.area));
  const skip: AreaId[] = [];
  for (const raw of notRelevant) {
    const parsed = areaSchema.safeParse(raw);
    if (!parsed.success) continue;
    const id = parsed.data;
    if (OPTIONAL_AREA_IDS.includes(id) && !covered.has(id) && !skip.includes(id)) skip.push(id);
  }
  return { points, notRelevant: skip, vagueWords: findVagueWords(request), dropped };
}

export type AreaStatus = "Confirmed" | "Unclear" | "Missing" | "Not relevant";

export function areaStatus(area: AreaId, review: Pick<Review, "points" | "notRelevant">): AreaStatus {
  const own = review.points.filter((p) => p.area === area);
  if (own.some((p) => p.label === "Confirmed")) return "Confirmed";
  if (own.length > 0) return "Unclear";
  if (review.notRelevant.includes(area)) return "Not relevant";
  return "Missing";
}

export type Segment = { text: string; kind: "plain" | "confirmed" | "unclear"; active: boolean };

/**
 * Splits the request into runs to colour: quotes behind Confirmed and Unclear
 * points, and vague words. The run behind `activeQuote`, the point the user
 * clicked, is flagged active.
 */
export function highlightSegments(request: string, points: Point[], activeQuote: string | null = null): Segment[] {
  const marks = new Uint8Array(request.length);
  const active = new Uint8Array(request.length);
  const chosen = activeQuote === null ? null : findQuoteRange(request, activeQuote);
  if (chosen) active.fill(1, chosen.start, chosen.end);
  for (const p of points) {
    if (p.source === "reply") continue;
    const r = findQuoteRange(request, p.quote);
    if (!r) continue;
    const v = p.label === "Unclear" ? 2 : 1;
    for (let i = r.start; i < r.end; i++) marks[i] = Math.max(marks[i] ?? 0, v);
  }
  for (const r of findVagueRanges(request)) {
    for (let i = r.start; i < r.end; i++) marks[i] = 2;
  }
  const kinds = ["plain", "confirmed", "unclear"] as const;
  const out: Segment[] = [];
  let from = 0;
  for (let i = 1; i <= request.length; i++) {
    if (i === request.length || marks[i] !== marks[from] || active[i] !== active[from]) {
      out.push({
        text: request.slice(from, i),
        kind: kinds[marks[from] ?? 0] ?? "plain",
        active: active[from] === 1,
      });
      from = i;
    }
  }
  return out;
}
