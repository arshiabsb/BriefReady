import { CircleCheck, CircleDashed } from "lucide-react";
import type { Review } from "@/lib/brief/model";
import type { Question } from "@/lib/brief/questions";
import { readiness } from "@/lib/brief/ready";
import { Pill, Sheet } from "./bits";

export function ReadyPanel({
  review,
  questions,
}: {
  review: Pick<Review, "points" | "notRelevant">;
  questions: Question[];
}) {
  const states = readiness(review);
  const blocked = states.filter((s) => !s.clear).length;

  return (
    <Sheet data-testid="ready-panel">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl leading-tight">Ready to start?</h2>
          <p className="text-sm text-muted-foreground">
            {blocked === 0
              ? "Yes. Scope, features, content owner, deadline and definition of done are all confirmed."
              : "Not yet. Settle these before you quote or begin."}
          </p>
        </div>
        {blocked === 0 ? (
          <Pill className="bg-confirmed-soft text-confirmed">Ready</Pill>
        ) : (
          <Pill className="bg-missing-soft text-missing">
            {blocked} {blocked === 1 ? "blocker" : "blockers"}
          </Pill>
        )}
      </header>
      <ul className="divide-y divide-border">
        {states.map((s) => (
          <li
            key={s.id}
            data-testid={`blocker-${s.id}`}
            data-clear={s.clear}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 px-5 py-3"
          >
            {s.clear ? (
              <CircleCheck className="mt-0.5 size-5 text-confirmed" aria-hidden />
            ) : (
              <CircleDashed className="mt-0.5 size-5 text-missing" aria-hidden />
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold">{s.name}</p>
              {s.clear ? (
                <p className="text-sm text-muted-foreground">Confirmed</p>
              ) : (
                <ul className="text-sm text-foreground">
                  {s.open.map((o) => {
                    const number = questions.findIndex((q) => q.id === o.area) + 1;
                    return (
                      <li key={o.area}>
                        Blocker: {o.name} is {o.status === "Missing" ? "missing" : "unclear"}.{" "}
                        <span className="text-muted-foreground">
                          {number > 0 ? `Question ${number} settles it.` : "Ask the client, or add it to the brief notes."}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
