import { z } from "zod";
import { AREAS, AREA_IDS, areaSchema, reviewSchema, type AreaId, type Point, type Review } from "./model";
import { answersSchema } from "./reply";

export const TBC = "To be confirmed";
export const USER_LABEL = "Added by user";
export const DRAFT_KEY = "briefready:draft:v1";

const itemSchema = z.object({
  id: z.string(),
  text: z.string(),
  /** The Confirmed fact this line started as; null when the user wrote it. */
  original: z.string().nullable(),
  quote: z.string().nullable(),
  /** The reply code this line came from, when the client answered a question. */
  reply: z.string().optional(),
});
export type BriefItem = z.infer<typeof itemSchema>;

const checkSchema = itemSchema.extend({ done: z.boolean(), area: areaSchema.nullable() });
export type ChecklistItem = z.infer<typeof checkSchema>;

const briefSchema = z.partialRecord(z.enum(AREA_IDS), z.array(itemSchema));
export type Brief = z.infer<typeof briefSchema>;

export const draftSchema = z.object({
  text: z.string(),
  review: reviewSchema.extend({ reviewedText: z.string() }).nullable(),
  brief: briefSchema,
  checklist: z.array(checkSchema),
  answers: answersSchema.default({}),
});
export type Draft = z.infer<typeof draftSchema>;
export type StoredReview = NonNullable<Draft["review"]>;

/** True for a line the user wrote or changed: it gets the "Added by user" label. */
export function isUserText(item: Pick<BriefItem, "text" | "original">): boolean {
  return item.original === null || item.text.trim() !== item.original.trim();
}

function keepUserItems<T extends BriefItem>(items: T[]): T[] {
  return items
    .filter((i) => isUserText(i) && i.text.trim() !== "")
    .map((i) => {
      const { reply: _reply, ...rest } = i;
      return {
        ...rest,
        // A changed AI line gets a fresh id so it cannot clash with the next review's lines.
        id: i.original === null ? i.id : `u-${crypto.randomUUID()}`,
        original: null,
        quote: null,
      } as T;
    });
}

function toItem(p: Point, prefix: string): BriefItem {
  const base = { id: `${prefix}-${p.id}`, text: p.value, original: p.value };
  return p.source === "reply" ? { ...base, quote: null, reply: p.quote } : { ...base, quote: p.quote };
}

/**
 * Brings the lines that came from one question's answer in step with the
 * current answer, without touching any other line. Running it twice with the
 * same answer changes nothing. A line the user rewrote is kept as theirs.
 */
function syncAnswerItems<T extends BriefItem>(items: T[], prefix: string, fresh: T[]): T[] {
  const freshById = new Map(fresh.map((i) => [i.id, i]));
  const present = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!item.id.startsWith(prefix)) {
      out.push(item);
      continue;
    }
    const next = freshById.get(item.id);
    if (next) {
      present.add(item.id);
      out.push(isUserText(item) ? item : { ...item, ...next, id: item.id });
    } else {
      out.push(...keepUserItems([item]));
    }
  }
  return [...out, ...fresh.filter((i) => !present.has(i.id))];
}

const DELIVERABLE = new Set<AreaId>(AREAS.filter((a) => a.deliverable).map((a) => a.id));

function toCheck(p: Point, done: boolean): ChecklistItem {
  return { ...toItem(p, "c"), area: p.area, done };
}

/** Updates the brief for the questions whose answers changed. `points` are all current answer points. */
export function syncBrief(brief: Brief, areas: AreaId[], points: Point[]): Brief {
  const next: Brief = { ...brief };
  for (const area of areas) {
    const fresh = points.filter((p) => p.area === area && p.label === "Confirmed").map((p) => toItem(p, "b"));
    next[area] = syncAnswerItems(brief[area] ?? [], `b-a-${area}-`, fresh);
  }
  return next;
}

export function syncChecklist(items: ChecklistItem[], areas: AreaId[], points: Point[]): ChecklistItem[] {
  let next = items;
  for (const area of areas) {
    const fresh = points
      .filter((p) => p.area === area && p.label === "Confirmed" && DELIVERABLE.has(area))
      .map((p) => toCheck(p, false));
    next = syncAnswerItems(next, `c-a-${area}-`, fresh).map((i) => {
      // A line refreshed from the answer keeps its own tick.
      const before = items.find((b) => b.id === i.id);
      return before ? { ...i, done: before.done } : i;
    });
  }
  return next;
}

/** Brief lines come only from Confirmed points. Lines the user wrote survive a repeat review. */
export function buildBrief(points: Point[], previous: Brief = {}): Brief {
  const brief: Brief = {};
  for (const area of AREAS) {
    const confirmed: BriefItem[] = points
      .filter((p) => p.area === area.id && p.label === "Confirmed")
      .map((p) => toItem(p, "b"));
    brief[area.id] = [...confirmed, ...keepUserItems(previous[area.id] ?? [])];
  }
  return brief;
}

export function buildChecklist(points: Point[], previous: ChecklistItem[] = []): ChecklistItem[] {
  const wasDone = new Set(previous.filter((i) => i.done).map((i) => i.text.trim().toLowerCase()));
  const confirmed: ChecklistItem[] = points
    .filter((p) => p.label === "Confirmed" && DELIVERABLE.has(p.area))
    .map((p) => toCheck(p, wasDone.has(p.value.trim().toLowerCase())));
  return [...confirmed, ...keepUserItems(previous)];
}

export function countUserItems(brief: Brief, checklist: ChecklistItem[]): number {
  let n = keepUserItems(checklist).length;
  for (const area of AREAS) n += keepUserItems(brief[area.id] ?? []).length;
  return n;
}

function line(item: Pick<BriefItem, "text" | "original">): string {
  return `${item.text.trim()}${isUserText(item) ? ` (${USER_LABEL})` : ""}`;
}

export function areaName(id: AreaId): string {
  return AREAS.find((a) => a.id === id)?.name ?? id;
}

export function briefToText(brief: Brief, review: Pick<Review, "notRelevant">): string {
  const out: string[] = ["# Project brief", ""];
  for (const area of AREAS) {
    const items = (brief[area.id] ?? []).filter((i) => i.text.trim() !== "");
    if (items.length === 0 && review.notRelevant.includes(area.id)) continue;
    out.push(`## ${area.name}`);
    if (items.length === 0) out.push(TBC);
    else for (const i of items) out.push(`- ${line(i)}`);
    out.push("");
  }
  return out.join("\n").trim();
}

export function checklistToText(items: ChecklistItem[]): string {
  const filled = items.filter((i) => i.text.trim() !== "");
  const out: string[] = ["# Deliverables checklist", ""];
  if (filled.length === 0) out.push(TBC);
  for (const i of filled) {
    const prefix = i.area ? `${areaName(i.area)}: ` : "";
    out.push(`- [${i.done ? "x" : " "}] ${prefix}${line(i)}`);
  }
  return out.join("\n").trim();
}
