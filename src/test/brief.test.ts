import { describe, expect, it } from "vitest";
import { MAX_REQUEST_LENGTH, validateRequestText } from "@/lib/brief/model";
import { areaStatus, buildReview, quoteExists, verifyPoints } from "@/lib/brief/verify";
import { buildBrief, buildChecklist, briefToText, checklistToText } from "@/lib/brief/draft";

const REQUEST = `We need a booking site for our yoga studio.
Budget is   £2,000. It should look modern. Launch by 1 June.`;

const point = (area: string, label: string, value: string, quote: string) => ({ area, label, value, quote });

describe("quote check", () => {
  it("finds a quote whatever its case and spacing", () => {
    expect(quoteExists(REQUEST, "budget is £2,000")).toBe(true);
    expect(quoteExists(REQUEST, "BOOKING SITE for our\n\nyoga   studio")).toBe(true);
  });

  it("rejects a quote that is not in the request", () => {
    expect(quoteExists(REQUEST, "Budget is £5,000")).toBe(false);
  });

  it("drops points whose quote is not in the request, and malformed points", () => {
    const { points, dropped } = verifyPoints(REQUEST, [
      point("budget", "Confirmed", "£2,000", "Budget is £2,000"),
      point("audience", "Confirmed", "Young professionals", "aimed at young professionals"),
      point("not_an_area", "Confirmed", "x", "booking site"),
      { area: "goal" },
    ]);
    expect(points.map((p) => p.area)).toEqual(["budget"]);
    expect(dropped).toBe(3);
  });
});

describe("vague words", () => {
  it.each(["modern", "simple", "ASAP", "quickly", "user-friendly"])("marks %s as Unclear", (word) => {
    const request = `The site should be ${word} for everyone who visits it.`;
    const { points } = verifyPoints(request, [point("design", "Confirmed", `A ${word} site`, `should be ${word}`)]);
    expect(points[0]?.label).toBe("Unclear");
  });

  it("lists the vague words found in the request", () => {
    expect(buildReview(REQUEST, [], []).vagueWords).toEqual(["modern"]);
  });
});

describe("area status", () => {
  const review = buildReview(
    REQUEST,
    [
      point("budget", "Confirmed", "£2,000", "Budget is £2,000"),
      point("design", "Confirmed", "Modern look", "It should look modern"),
    ],
    ["notifications", "budget", "deadline"],
  );

  it("marks relevant areas with no point as Missing", () => {
    expect(areaStatus("audience", review)).toBe("Missing");
    expect(areaStatus("deadline", review)).toBe("Missing");
  });

  it("reports the other statuses", () => {
    expect(areaStatus("budget", review)).toBe("Confirmed");
    expect(areaStatus("design", review)).toBe("Unclear");
    expect(areaStatus("notifications", review)).toBe("Not relevant");
  });
});

describe("brief and checklist", () => {
  const { points } = verifyPoints(REQUEST, [
    point("budget", "Confirmed", "£2,000", "Budget is £2,000"),
    point("design", "Unclear", "Modern look", "It should look modern"),
    point("features", "Confirmed", "Online booking", "booking site"),
  ]);
  const none = { notRelevant: [] };

  it("uses only Confirmed facts and writes To be confirmed for the rest", () => {
    const text = briefToText(buildBrief(points), none);
    expect(text).toContain("## Budget\n- £2,000");
    expect(text).toContain("## Design\nTo be confirmed");
    expect(text).toContain("## Audience\nTo be confirmed");
    expect(text).not.toContain("Modern look");
  });

  it("labels lines the user wrote or changed as Added by user", () => {
    const brief = buildBrief(points);
    brief.budget = [{ id: "b", text: "£2,500", original: "£2,000", quote: null }];
    brief.audience = [{ id: "a", text: "Local beginners", original: null, quote: null }];
    const text = briefToText(brief, none);
    expect(text).toContain("- £2,500 (Added by user)");
    expect(text).toContain("- Local beginners (Added by user)");
    expect(text).not.toContain("Online booking (Added by user)");
  });

  it("keeps the user's lines when the request is reviewed again", () => {
    const first = buildBrief(points);
    first.audience = [{ id: "a", text: "Local beginners", original: null, quote: null }];
    const second = buildBrief(points, first);
    expect(second.audience?.map((i) => i.text)).toEqual(["Local beginners"]);
    expect(second.budget).toHaveLength(1);
  });

  it("builds deliverables from Confirmed points only", () => {
    expect(checklistToText(buildChecklist(points))).toBe(
      "# Deliverables checklist\n\n- [ ] Features: Online booking",
    );
    expect(checklistToText(buildChecklist([]))).toContain("To be confirmed");
  });
});

describe("request validation", () => {
  it("rejects empty, too short and over 5000 characters", () => {
    expect(validateRequestText("   \n ")?.code).toBe("empty");
    expect(validateRequestText("Need a site")?.code).toBe("too_short");
    expect(validateRequestText("a".repeat(MAX_REQUEST_LENGTH + 1))?.code).toBe("too_long");
    expect(MAX_REQUEST_LENGTH).toBe(5000);
  });

  it("accepts a request of exactly 5000 characters", () => {
    expect(validateRequestText("a".repeat(5000))).toBeNull();
  });
});

describe("review rate limit", () => {
  it("allows 5 reviews a minute per visitor, then blocks until the minute passes", async () => {
    const { takeSlot } = await import("@/lib/brief/rate-limit");
    const store = new Map<string, number[]>();
    for (let i = 0; i < 5; i++) expect(takeSlot(store, "1.1.1.1", 1000 + i).allowed).toBe(true);
    expect(takeSlot(store, "1.1.1.1", 2000)).toEqual({ allowed: false, retryAfterSeconds: 59 });
    expect(takeSlot(store, "2.2.2.2", 2000).allowed).toBe(true);
    expect(takeSlot(store, "1.1.1.1", 61_001).allowed).toBe(true);
  });
});
