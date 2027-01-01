import { z } from "zod";
import { AREA_IDS, type AreaId, type Point } from "./model";
import { QUESTION_BANK, letterAt, otherLetter, type Question } from "./questions";
import { hasVagueWord } from "./verify";

export const MAX_REPLY_LENGTH = 2000;
export const MAX_NOTE_LENGTH = 200;
export const OTHER_UNSPECIFIED = "Other, but the client didn't say what";

export const answerSchema = z.object({
  /** Chosen letters, in alphabetical order, without repeats. */
  letters: z.array(z.string().regex(/^[A-Z]$/)).max(26),
  /** The client's notes, word for word, by letter. */
  notes: z.record(z.string(), z.string().max(MAX_NOTE_LENGTH)),
  /** The code as the client wrote it, cited as the source. */
  code: z.string().max(MAX_REPLY_LENGTH),
});
export type Answer = z.infer<typeof answerSchema>;

export const answersSchema = z.partialRecord(z.enum(AREA_IDS), answerSchema);
export type Answers = z.infer<typeof answersSchema>;

type Pick_ = { letter: string; note: string | null };
type RawCode = { number: number; picks: Pick_[]; code: string };

const EXAMPLE = "Write the question number, then the letter or letters, like 1B or 2AC.";

/** Reads the codes out of the reply text without judging them against the questions. */
function scan(raw: string): { codes: RawCode[]; errors: string[] } {
  const codes: RawCode[] = [];
  const errors: string[] = [];
  const n = raw.length;
  let i = 0;
  while (i < n) {
    if (/[\s,;]/.test(raw[i] ?? "")) {
      i++;
      continue;
    }
    const start = i;
    const digits = /^\d+/.exec(raw.slice(i))?.[0];
    if (digits === undefined) {
      const junk = /^[^\s,;]+/.exec(raw.slice(i))?.[0] ?? raw.slice(i);
      i += Math.max(junk.length, 1);
      errors.push(`“${junk}” isn't an answer code. ${EXAMPLE}`);
      continue;
    }
    i += digits.length;
    // "1B", "1 B", "1.B" and "1: B" all read the same.
    const gap = /^[ \t]*[.:][ \t]*|^[ \t]+/.exec(raw.slice(i))?.[0] ?? "";
    if (/^[A-Za-z]/.test(raw.slice(i + gap.length))) i += gap.length;

    const picks: Pick_[] = [];
    let broken = false;
    while (i < n && /[A-Za-z]/.test(raw[i] ?? "")) {
      const letter = (raw[i] ?? "").toUpperCase();
      i++;
      let note: string | null = null;
      const space = /^[ \t]*/.exec(raw.slice(i))?.[0] ?? "";
      if (raw[i + space.length] === "(") {
        const open = i + space.length;
        let depth = 1;
        let j = open + 1;
        while (j < n && depth > 0) {
          if (raw[j] === "(") depth++;
          else if (raw[j] === ")") depth--;
          j++;
        }
        if (depth > 0) {
          errors.push(`“${raw.slice(start).trim()}”: the note is missing its closing bracket.`);
          i = n;
          broken = true;
          break;
        }
        const inner = raw.slice(open + 1, j - 1).trim();
        note = inner === "" ? null : inner;
        i = j;
      }
      picks.push({ letter, note });
    }
    if (broken) continue;
    if (picks.length === 0) {
      errors.push(`“${digits}” has no letter after the question number. ${EXAMPLE}`);
      continue;
    }
    codes.push({ number: Number(digits), picks, code: raw.slice(start, i).trim() });
  }
  return { codes, errors };
}

function sameAnswer(a: Answer, b: Answer): boolean {
  if (a.letters.length !== b.letters.length) return false;
  return a.letters.every((l, i) => l === b.letters[i] && (a.notes[l] ?? "") === (b.notes[l] ?? ""));
}

export type ParsedAnswer = { number: number; questionId: AreaId; answer: Answer };
export type ParseResult = { ok: true; answers: ParsedAnswer[] } | { ok: false; errors: string[] };

/**
 * Turns a reply such as "1B 2AC 3D(only admins)" into answers to the numbered
 * questions. Any code that doesn't fit rejects the whole reply, so nothing is
 * half applied. The same code written twice counts once.
 */
export function parseReply(raw: string, questions: Question[]): ParseResult {
  if (raw.trim() === "") {
    return { ok: false, errors: [`Paste the client's reply first. ${EXAMPLE}`] };
  }
  if (raw.length > MAX_REPLY_LENGTH) {
    return {
      ok: false,
      errors: [`That reply is ${raw.length.toLocaleString("en")} characters. Keep only the codes, up to ${MAX_REPLY_LENGTH.toLocaleString("en")} characters.`],
    };
  }
  if (questions.length === 0) {
    return { ok: false, errors: ["There are no open questions to answer."] };
  }

  const { codes, errors } = scan(raw);
  const byQuestion = new Map<AreaId, ParsedAnswer>();

  for (const c of codes) {
    const question = questions[c.number - 1];
    if (c.number < 1 || question === undefined) {
      const range = questions.length === 1 ? "There is only question 1" : `Questions run from 1 to ${questions.length}`;
      errors.push(`“${c.code}”: there is no question ${c.number}. ${range}.`);
      continue;
    }
    const other = otherLetter(question);
    const unknown = [...new Set(c.picks.map((p) => p.letter).filter((l) => l > other))];
    if (unknown.length > 0) {
      errors.push(
        `“${c.code}”: question ${c.number} has no option ${unknown.join(" or ")}. Choose from A to ${other} (${other} is Other).`,
      );
      continue;
    }
    const notes: Record<string, string> = {};
    const letters = new Set<string>();
    let tooLong = false;
    for (const p of c.picks) {
      letters.add(p.letter);
      if (p.note === null) continue;
      if (p.note.length > MAX_NOTE_LENGTH) tooLong = true;
      notes[p.letter] = p.note;
    }
    if (tooLong) {
      errors.push(`“${c.code.slice(0, 40)}…”: keep each note to ${MAX_NOTE_LENGTH} characters or fewer.`);
      continue;
    }
    if (!question.multi && letters.size > 1) {
      errors.push(`“${c.code}”: question ${c.number} takes one answer. Pick a single letter.`);
      continue;
    }
    const answer: Answer = { letters: [...letters].sort(), notes, code: c.code };
    const earlier = byQuestion.get(question.id);
    if (earlier && !sameAnswer(earlier.answer, answer)) {
      errors.push(
        `Question ${c.number} is answered twice with different answers (“${earlier.answer.code}” and “${c.code}”). Keep one.`,
      );
      continue;
    }
    if (!earlier) byQuestion.set(question.id, { number: c.number, questionId: question.id, answer });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, answers: [...byQuestion.values()].sort((a, b) => a.number - b.number) };
}

/** "B", "A, C" or "D (“only admins”)": how an answer is shown to the user. */
export function describeAnswer(answer: Answer): string {
  return answer.letters.map((l) => (answer.notes[l] ? `${l} (“${answer.notes[l]}”)` : l)).join(", ");
}

export type AnswerChange = {
  number: number;
  questionId: AreaId;
  kind: "new" | "changed" | "unchanged";
  before: string | null;
  after: string;
};

export type ApplyResult =
  | { ok: true; answers: Answers; changes: AnswerChange[] }
  | { ok: false; errors: string[] };

/**
 * Applies a reply on top of the answers already held. Answers are kept one per
 * question, so applying the same reply again changes nothing.
 */
export function applyReply(questions: Question[], current: Answers, raw: string): ApplyResult {
  const parsed = parseReply(raw, questions);
  if (!parsed.ok) return parsed;
  const answers: Answers = { ...current };
  const changes: AnswerChange[] = [];
  for (const p of parsed.answers) {
    const before = current[p.questionId];
    const kind = !before ? "new" : sameAnswer(before, p.answer) ? "unchanged" : "changed";
    if (kind !== "unchanged") answers[p.questionId] = p.answer;
    changes.push({
      number: p.number,
      questionId: p.questionId,
      kind,
      before: before ? describeAnswer(before) : null,
      after: describeAnswer(p.answer),
    });
  }
  return { ok: true, answers, changes };
}

/**
 * The points an answer adds. A chosen option is Confirmed and cites the reply.
 * "Other" is Confirmed only with a note, which is kept word for word; a note
 * that rests on a vague word stays Unclear like any other point.
 */
export function answerPoints(answers: Answers): Point[] {
  const out: Point[] = [];
  for (const q of QUESTION_BANK) {
    const a = answers[q.id];
    if (!a) continue;
    const other = otherLetter(q);
    for (const letter of a.letters) {
      const note = a.notes[letter] ?? "";
      const base = { id: `a-${q.id}-${letter}`, area: q.id, quote: a.code, source: "reply" as const };
      if (letter === other) {
        if (note === "") out.push({ ...base, label: "Unclear", value: OTHER_UNSPECIFIED });
        else out.push({ ...base, label: hasVagueWord(note) ? "Unclear" : "Confirmed", value: note });
        continue;
      }
      const option = q.options.find((_, i) => letterAt(i) === letter);
      if (!option) continue;
      out.push({
        ...base,
        label: "Confirmed",
        value: note === "" ? option.fact : `${option.fact}. Client's note: “${note}”`,
      });
    }
  }
  return out;
}
