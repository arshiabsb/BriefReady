import { AREAS, type AreaId, type Review } from "./model";
import { areaStatus } from "./verify";

/** What must be pinned down before work starts, and the areas each one rests on. */
export const BLOCKERS = [
  { id: "scope", name: "Scope", areas: ["goal", "pages"] },
  { id: "features", name: "Features", areas: ["features"] },
  { id: "content_owner", name: "Content owner", areas: ["content"] },
  { id: "deadline", name: "Deadline", areas: ["deadline"] },
  { id: "done", name: "Definition of done", areas: ["acceptance_criteria"] },
] as const satisfies readonly { id: string; name: string; areas: readonly AreaId[] }[];

export type BlockerState = {
  id: (typeof BLOCKERS)[number]["id"];
  name: string;
  clear: boolean;
  /** The areas still open, e.g. "Pages is missing". Empty when clear. */
  open: { area: AreaId; name: string; status: "Missing" | "Unclear" }[];
};

/** A blocker is clear only when every area behind it has a Confirmed fact. */
export function readiness(review: Pick<Review, "points" | "notRelevant">): BlockerState[] {
  return BLOCKERS.map((b) => {
    const open: BlockerState["open"] = [];
    for (const area of b.areas) {
      const status = areaStatus(area, review);
      if (status === "Confirmed") continue;
      open.push({
        area,
        name: AREAS.find((a) => a.id === area)?.name ?? area,
        status: status === "Unclear" ? "Unclear" : "Missing",
      });
    }
    return { id: b.id, name: b.name, clear: open.length === 0, open };
  });
}
