import { describe, expect, it } from "vitest";
import { buildBrief, buildChecklist, briefToText, syncBrief, syncChecklist } from "@/lib/brief/draft";
import { QUESTION_BANK, selectQuestions, questionsToText, otherLetter } from "@/lib/brief/questions";
import { readiness } from "@/lib/brief/ready";
import { answerPoints, applyReply, parseReply, OTHER_UNSPECIFIED, type Answers } from "@/lib/brief/reply";
import { areaStatus, buildReview, findQuoteRange, highlightSegments, quoteExists } from "@/lib/brief/verify";

const byId = (id: string) => {
  const q = QUESTION_BANK.find((x) => x.id === id);
  if (!q) throw new Error(`no question ${id}`);
  return q;
};

// 1 deadline (one answer), 2 features (several), 3 roles & accounts (several)
const QUESTIONS = [byId("deadline"), byId("features"), byId("roles_accounts")];

const parsed = (raw: string) => {
  const r = parseReply(raw, QUESTIONS);
  if (!r.ok) throw new Error(r.errors.join(" | "));
  return r.answers;
};
const errors = (raw: string) => {
  const r = parseReply(raw, QUESTIONS);
  return r.ok ? [] : r.errors;
};
const applied = (current: Answers, raw: string) => {
  const r = applyReply(QUESTIONS, current, raw);
  if (!r.ok) throw new Error(r.errors.join(" | "));
  return r;
};

describe("quote checking", () => {
  const request = "We’d like it live by 1 June — “no later”.\nBudget:\t£2,000.";

  it("matches a quote typed with plain quotes and dashes", () => {
    expect(quoteExists(request, `we'd like it live by 1 june - "no later"`)).toBe(true);
  });

  it("matches across a line break and uneven spacing", () => {
    expect(quoteExists(request, "“no later”. Budget: £2,000")).toBe(true);
  });

  it("rejects a quote that changes a fact, and one too short to mean anything", () => {
    expect(quoteExists(request, "live by 2 June")).toBe(false);
    expect(quoteExists(request, "1")).toBe(false);
    expect(quoteExists(request, "   ")).toBe(false);
  });

  it("reports where the quote sits in the original text", () => {
    const range = findQuoteRange(request, "BUDGET: £2,000");
    expect(range && request.slice(range.start, range.end)).toBe("Budget:\t£2,000");
  });

  it("flags only the clicked point's quote as the active highlight", () => {
    const review = buildReview(request, [{ area: "budget", label: "Confirmed", value: "£2,000", quote: "Budget: £2,000" }], []);
    const active = highlightSegments(request, review.points, "budget: £2,000").filter((s) => s.active);
    expect(active.map((s) => s.text).join("")).toBe("Budget:\t£2,000");
    expect(highlightSegments(request, review.points).some((s) => s.active)).toBe(false);
    expect(highlightSegments(request, review.points, "not in the request").some((s) => s.active)).toBe(false);
  });
});

describe("question bank", () => {
  it("asks at most five questions, most important first, only for Missing or Unclear areas", () => {
    const request = "We need a site to sell our candles online, live quickly please.";
    const review = buildReview(
      request,
      [
        { area: "goal", label: "Confirmed", value: "Sell candles online", quote: "sell our candles online" },
        { area: "deadline", label: "Unclear", value: "Live quickly", quote: "live quickly" },
      ],
      ["notifications"],
    );
    const questions = selectQuestions(review);
    expect(questions.map((q) => q.id)).toEqual(["pages", "features", "content", "deadline", "acceptance_criteria"]);
  });

  it("gives every question a reason, lettered options and Other", () => {
    for (const q of QUESTION_BANK) {
      expect(q.why.length).toBeGreaterThan(10);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
    }
    const text = questionsToText(QUESTIONS);
    expect(text).toContain("1. When does it need to be live?");
    expect(text).toContain("Why it matters:");
    expect(text).toContain("A. Within 2 weeks");
    expect(text).toContain("E. Other");
  });
});

describe("reply parsing", () => {
  it('reads "1B 2AC 3D(only admins)"', () => {
    expect(parsed("1B 2AC 3D(only admins)").map((a) => [a.number, a.answer.letters, a.answer.notes, a.answer.code])).toEqual([
      [1, ["B"], {}, "1B"],
      [2, ["A", "C"], {}, "2AC"],
      [3, ["D"], { D: "only admins" }, "3D(only admins)"],
    ]);
  });

  it("accepts lower case, commas, new lines and a dot or space after the number", () => {
    expect(parsed("1b,\n2. ca; 3 D (only admins)").map((a) => a.answer.letters)).toEqual([["B"], ["A", "C"], ["D"]]);
  });

  it("keeps a note word for word, brackets and spacing inside included", () => {
    const [a] = parsed("3E(Only the 2 owners (Sam & Jo),  not staff)");
    expect(a?.answer.notes).toEqual({ E: "Only the 2 owners (Sam & Jo),  not staff" });
  });

  it("rejects an unknown question number and says which exist", () => {
    expect(errors("7B")).toEqual(["“7B”: there is no question 7. Questions run from 1 to 3."]);
  });

  it("rejects an unknown letter and says which letters exist", () => {
    expect(errors("1B 2Z")).toEqual(["“2Z”: question 2 has no option Z. Choose from A to F (F is Other)."]);
  });

  it("rejects text that is not a code, a number without a letter and an unclosed note", () => {
    expect(errors("yes 1B")[0]).toContain("“yes” isn't an answer code");
    expect(errors("2")[0]).toContain("“2” has no letter");
    expect(errors("3D(only admins")[0]).toContain("missing its closing bracket");
    expect(errors("  ")[0]).toContain("Paste the client's reply first");
  });

  it("rejects two letters for a one-answer question", () => {
    expect(errors("1AB")).toEqual(["“1AB”: question 1 takes one answer. Pick a single letter."]);
  });

  it("counts the same code written twice once, and rejects conflicting codes", () => {
    expect(parsed("1B 2AC 1B 2CA")).toHaveLength(2);
    expect(errors("1B 1C")[0]).toContain("Question 1 is answered twice");
  });
});

describe("applying a reply", () => {
  it("moves chosen answers to Confirmed and cites the reply", () => {
    const { answers } = applied({}, "1B 2AC 3D(only admins)");
    const points = answerPoints(answers);
    expect(points.every((p) => p.label === "Confirmed" && p.source === "reply")).toBe(true);
    expect(points.find((p) => p.area === "deadline")).toMatchObject({ value: "Live within 1 month of starting", quote: "1B" });
    expect(points.find((p) => p.area === "roles_accounts")).toMatchObject({
      value: "Admins sign in and manage everything. Client's note: “only admins”",
      quote: "3D(only admins)",
    });
    const review = { points, notRelevant: [] };
    expect(areaStatus("deadline", review)).toBe("Confirmed");
  });

  it("keeps Other without a note Unclear, and confirms Other with a note", () => {
    const other = otherLetter(byId("deadline"));
    const bare = answerPoints(applied({}, `1${other}`).answers);
    expect(bare).toMatchObject([{ label: "Unclear", value: OTHER_UNSPECIFIED }]);
    expect(areaStatus("deadline", { points: bare, notRelevant: [] })).toBe("Unclear");
    expect(briefToText(buildBrief(bare), { notRelevant: [] })).toContain("## Deadline\nTo be confirmed");

    const noted = answerPoints(applied({}, `1${other}(Before 12 May)`).answers);
    expect(noted).toMatchObject([{ label: "Confirmed", value: "Before 12 May" }]);
  });

  it("keeps an Other note that is only a vague word Unclear", () => {
    expect(answerPoints(applied({}, "1E(ASAP)").answers)).toMatchObject([{ label: "Unclear", value: "ASAP" }]);
  });

  it("does not duplicate anything when the same reply is pasted twice", () => {
    const reply = "1B 2AC 3D(only admins)";
    const first = applied({}, reply);
    const areas = first.changes.map((c) => c.questionId);
    const points = answerPoints(first.answers);
    const brief = syncBrief(buildBrief([]), areas, points);
    const checklist = syncChecklist(buildChecklist([]), areas, points);

    const second = applied(first.answers, reply);
    expect(second.changes.map((c) => c.kind)).toEqual(["unchanged", "unchanged", "unchanged"]);
    expect(second.answers).toEqual(first.answers);
    const again = answerPoints(second.answers);
    expect(syncBrief(brief, areas, again)).toEqual(brief);
    expect(syncChecklist(checklist, areas, again)).toEqual(checklist);
    expect(brief.features?.map((i) => i.text)).toHaveLength(2);
    expect(checklist).toHaveLength(3);
  });

  it("shows when an answer changes, and replaces its lines", () => {
    const first = applied({}, "1B 2AC");
    const brief = syncBrief(buildBrief([]), ["deadline", "features"], answerPoints(first.answers));
    const second = applied(first.answers, "1C 2AC");
    expect(second.changes).toMatchObject([
      { number: 1, kind: "changed", before: "B", after: "C" },
      { number: 2, kind: "unchanged" },
    ]);
    const next = syncBrief(brief, ["deadline"], answerPoints(second.answers));
    expect(next.deadline?.map((i) => i.text)).toEqual(["Live within 3 months of starting"]);
    expect(next.features).toEqual(brief.features);
  });

  it("leaves the user's own lines alone", () => {
    const start = buildBrief([]);
    start.deadline = [{ id: "mine", text: "Agreed by phone: 1 June", original: null, quote: null }];
    const { answers } = applied({}, "1B");
    const brief = syncBrief(start, ["deadline"], answerPoints(answers));
    expect(brief.deadline?.map((i) => i.text)).toEqual(["Agreed by phone: 1 June", "Live within 1 month of starting"]);
  });

  it("applies nothing when one code is wrong", () => {
    expect(applyReply(QUESTIONS, {}, "1B 9A")).toMatchObject({ ok: false });
  });
});

describe("ready to start", () => {
  it("lists scope, features, content owner, deadline and definition of done as blockers until confirmed", () => {
    const empty = readiness({ points: [], notRelevant: [] });
    expect(empty.map((b) => b.name)).toEqual(["Scope", "Features", "Content owner", "Deadline", "Definition of done"]);
    expect(empty.every((b) => !b.clear)).toBe(true);

    const { answers } = applied({}, "1B 2A");
    const after = readiness({ points: answerPoints(answers), notRelevant: [] });
    expect(after.filter((b) => b.clear).map((b) => b.name)).toEqual(["Features", "Deadline"]);
    expect(after.find((b) => b.id === "scope")?.open.map((o) => `${o.name}: ${o.status}`)).toEqual([
      "Goal: Missing",
      "Pages: Missing",
    ]);
  });
});
