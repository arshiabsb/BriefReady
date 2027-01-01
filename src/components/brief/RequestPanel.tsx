import { useEffect, useMemo, useRef } from "react";
import { FileText, Loader2, Pencil, RotateCcw, ShieldAlert, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_REQUEST_LENGTH } from "@/lib/brief/model";
import type { StoredReview } from "@/lib/brief/draft";
import { highlightSegments } from "@/lib/brief/verify";
import { cn } from "@/lib/utils";
import { CopyButton, Sheet } from "./bits";

const MARK = {
  plain: "",
  confirmed: "rounded-xs bg-confirmed-soft text-foreground",
  unclear: "rounded-xs bg-unclear-soft text-foreground",
} as const;
const ACTIVE_MARK = "rounded-xs bg-marker text-foreground outline-2 outline-offset-1 outline-foreground/60";

export function RequestPanel({
  text,
  onText,
  review,
  showHighlights,
  onShowHighlights,
  active,
  pending,
  inputError,
  failure,
  onReview,
  onRetry,
  onSample,
}: {
  text: string;
  onText: (v: string) => void;
  review: StoredReview | null;
  showHighlights: boolean;
  onShowHighlights: (v: boolean) => void;
  /** The quote of the point the user clicked; a new object each click so it scrolls into view again. */
  active: { quote: string } | null;
  pending: boolean;
  inputError: string | null;
  failure: string | null;
  onReview: () => void;
  onRetry: () => void;
  onSample: () => void;
}) {
  const over = text.length > MAX_REQUEST_LENGTH;
  const changed = review !== null && review.reviewedText !== text.trim();
  const highlights = review !== null && showHighlights && !changed;
  const segments = useMemo(
    () => (review ? highlightSegments(review.reviewedText, review.points, active?.quote ?? null) : []),
    [review, active],
  );
  const firstActive = segments.findIndex((s) => s.active);
  const activeRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (highlights && active) activeRef.current?.scrollIntoView({ block: "center" });
  }, [highlights, active]);

  return (
    <Sheet>
      <header className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <h2 className="font-display text-2xl leading-tight">Client request</h2>
          <p className="text-sm text-muted-foreground">The original, word for word.</p>
        </div>
        <div className="flex gap-2">
          {text.trim() !== "" && <CopyButton label="Copy" getText={() => text} />}
          <Button type="button" variant="outline" size="sm" onClick={onSample} disabled={pending}>
            <FileText />
            Load sample
          </Button>
        </div>
      </header>

      <div className="space-y-3 px-5 py-4">
        <p role="note" className="flex gap-2 rounded-md bg-unclear-soft/70 px-3 py-2 text-sm leading-5 text-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-unclear" />
          <span>
            <strong className="font-semibold">Don't paste personal data.</strong> The text is sent to an AI service
            for review. Remove names, emails, phone numbers and anything confidential first.
          </span>
        </p>

        {highlights ? (
          <div>
            <div
              data-testid="highlighted-request"
              className="max-h-[60vh] min-h-64 overflow-y-auto whitespace-pre-wrap rounded-md border border-border bg-background px-3 py-2 text-[15px] leading-7"
            >
              {segments.map((s, i) =>
                s.kind === "plain" && !s.active ? s.text : (
                  <mark
                    key={i}
                    ref={i === firstActive ? activeRef : null}
                    data-active={s.active}
                    className={cn(MARK[s.kind], s.active && ACTIVE_MARK)}
                  >
                    {s.text}
                  </mark>
                ),
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-xs bg-confirmed-soft" /> Confirmed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-xs bg-unclear-soft" /> Unclear or vague
              </span>
              {firstActive !== -1 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-3 rounded-xs bg-marker" /> Selected quote
                </span>
              )}
            </div>
          </div>
        ) : (
          <div>
            <label htmlFor="request" className="sr-only">
              Client request
            </label>
            <textarea
              id="request"
              value={text}
              onChange={(e) => onText(e.target.value)}
              disabled={pending}
              aria-invalid={inputError !== null || over}
              aria-describedby="request-count"
              placeholder="Paste the email, message or notes the client sent you…"
              className={cn(
                "block min-h-72 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-[15px] leading-7 placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60",
                (inputError !== null || over) && "border-destructive",
              )}
            />
            <p
              id="request-count"
              className={cn("mt-1 text-right font-mono text-xs", over ? "text-destructive" : "text-muted-foreground")}
            >
              {text.length.toLocaleString("en")} / {MAX_REQUEST_LENGTH.toLocaleString("en")}
            </p>
          </div>
        )}

        {inputError && (
          <p role="alert" className="flex gap-2 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            {inputError}
          </p>
        )}

        {failure && !pending && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-missing-soft px-3 py-3">
            <p className="text-sm text-foreground">{failure}</p>
            <Button type="button" size="sm" variant="outline" className="mt-2" onClick={onRetry}>
              <RotateCcw />
              Try again
            </Button>
          </div>
        )}

        {changed && !pending && (
          <p className="text-sm text-unclear">
            The request has changed since the last review. Review again to update the brief — your own lines are kept.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="lg" onClick={onReview} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {pending ? "Reviewing…" : review ? "Review again" : "Review"}
          </Button>
          {highlights && (
            <Button type="button" variant="ghost" onClick={() => onShowHighlights(false)} disabled={pending}>
              <Pencil />
              Edit request
            </Button>
          )}
          {review !== null && !showHighlights && !changed && (
            <Button type="button" variant="ghost" onClick={() => onShowHighlights(true)} disabled={pending}>
              Show highlights
            </Button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
