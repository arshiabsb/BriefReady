import { useState } from "react";
import { Check, CornerDownRight, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AreaId } from "@/lib/brief/model";
import { letterAt, otherLetter, questionsToText, type Question } from "@/lib/brief/questions";
import { MAX_REPLY_LENGTH, type Answers, type ApplyResult } from "@/lib/brief/reply";
import { cn } from "@/lib/utils";
import { CopyButton, Pill, Sheet } from "./bits";

const KIND_LABEL = { new: "New", changed: "Changed", unchanged: "No change" } as const;
const KIND_STYLE = {
  new: "bg-confirmed-soft text-confirmed",
  changed: "bg-unclear-soft text-unclear",
  unchanged: "bg-muted text-muted-foreground",
} as const;

export function QuestionsPanel({
  questions,
  answers,
  onApply,
  onRemove,
}: {
  questions: Question[];
  answers: Answers;
  onApply: (raw: string) => ApplyResult;
  onRemove: (id: AreaId) => void;
}) {
  const [reply, setReply] = useState("");
  const [result, setResult] = useState<ApplyResult | null>(null);

  return (
    <Sheet>
      <header className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <h2 className="font-display text-2xl leading-tight">Questions for the client</h2>
          <p className="text-sm text-muted-foreground">
            {questions.length === 0
              ? "Nothing to ask: every area is confirmed in the request."
              : "The most important gaps first. Copy them, send them, then paste the reply below."}
          </p>
        </div>
        {questions.length > 0 && <CopyButton label="Copy questions" getText={() => questionsToText(questions)} />}
      </header>

      {questions.length > 0 && (
        <>
          <ol className="divide-y divide-border">
            {questions.map((q, index) => {
              const answer = answers[q.id];
              const other = otherLetter(q);
              const options = [...q.options.map((o, i) => ({ letter: letterAt(i), text: o.text })), { letter: other, text: "Other" }];
              return (
                <li key={q.id} data-testid={`question-${index + 1}`} className="px-5 py-4">
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
                    <span className="font-display text-2xl leading-7 text-muted-foreground">{index + 1}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="text-[15px] font-semibold leading-7">{q.text}</h3>
                        {answer && <Pill className="bg-confirmed-soft text-confirmed">Answered</Pill>}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">Why it matters: </span>
                        {q.why}
                      </p>
                      <ul className="mt-2 space-y-1">
                        {options.map((o) => {
                          const chosen = answer?.letters.includes(o.letter) ?? false;
                          const note = answer?.notes[o.letter];
                          return (
                            <li
                              key={o.letter}
                              className={cn(
                                "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2 rounded-md px-2 py-1 text-sm leading-5",
                                chosen && "bg-confirmed-soft/70",
                              )}
                            >
                              <span className="font-mono text-xs font-semibold leading-5">{o.letter}</span>
                              <span className="min-w-0">
                                {o.text}
                                {chosen && note && (
                                  <span className="block font-mono text-xs text-muted-foreground">Note: “{note}”</span>
                                )}
                                {chosen && o.letter === other && !note && (
                                  <span className="block text-xs text-unclear">
                                    No note given, so this stays unclear. Ask what they mean.
                                  </span>
                                )}
                              </span>
                              {chosen && <Check className="size-4 text-confirmed" aria-label="Chosen" />}
                            </li>
                          );
                        })}
                      </ul>
                      <p className="mt-1 px-2 text-xs text-muted-foreground">
                        {q.multi ? "Several letters allowed." : "One letter only."}
                      </p>
                      {answer && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="mt-1 text-muted-foreground"
                          aria-label={`Remove answer to question ${index + 1}`}
                          onClick={() => {
                            onRemove(q.id);
                            setResult(null);
                          }}
                        >
                          <X />
                          Remove answer
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <form
            className="space-y-2 border-t border-border px-5 py-4"
            onSubmit={(e) => {
              e.preventDefault();
              setResult(onApply(reply));
            }}
          >
            <label htmlFor="reply" className="block text-sm font-semibold">
              Client's reply
            </label>
            <p id="reply-help" className="text-sm text-muted-foreground">
              Question number, then letters, with an optional note in brackets:{" "}
              <span className="font-mono text-xs text-foreground">1B 2AC 3D(only admins)</span>
            </p>
            <textarea
              id="reply"
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              aria-describedby="reply-help"
              aria-invalid={result !== null && !result.ok}
              maxLength={MAX_REPLY_LENGTH * 2}
              rows={2}
              placeholder="1B 2AC 3D(only admins)"
              className={cn(
                "field-sizing-content block min-h-16 w-full resize-y rounded-md border border-input bg-background px-3 py-2 font-mono text-sm leading-6 placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring",
                result !== null && !result.ok && "border-destructive",
              )}
            />
            <Button type="submit">
              <CornerDownRight />
              Apply reply
            </Button>

            {result !== null && !result.ok && (
              <div role="alert" className="rounded-md border border-destructive/40 bg-missing-soft px-3 py-2">
                <p className="flex gap-2 text-sm font-medium text-foreground">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-missing" />
                  Nothing was applied. Fix {result.errors.length === 1 ? "this" : "these"} and apply again:
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-9 text-sm text-foreground">
                  {result.errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            )}

            {result !== null && result.ok && (
              <div role="status" className="rounded-md bg-muted px-3 py-2" data-testid="reply-result">
                <p className="text-sm font-medium">
                  {result.changes.every((c) => c.kind === "unchanged")
                    ? "Already applied. Nothing changed."
                    : "Reply applied. Confirmed answers are now in the brief."}
                </p>
                <ul className="mt-1 space-y-1">
                  {result.changes.map((c) => (
                    <li key={c.questionId} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <Pill className={KIND_STYLE[c.kind]}>{KIND_LABEL[c.kind]}</Pill>
                      <span className="min-w-0">
                        Question {c.number}:{" "}
                        {c.kind === "changed" ? (
                          <>
                            <span className="text-muted-foreground line-through">{c.before}</span> → {c.after}
                          </>
                        ) : (
                          c.after
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>
        </>
      )}
    </Sheet>
  );
}
