import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { BriefPanel } from "@/components/brief/BriefPanel";
import { ChecklistPanel } from "@/components/brief/ChecklistPanel";
import { RequestPanel } from "@/components/brief/RequestPanel";
import { Pill, Sheet, StatusPill } from "@/components/brief/bits";
import { AREAS, validateRequestText } from "@/lib/brief/model";
import {
  DRAFT_KEY,
  briefToText,
  buildBrief,
  buildChecklist,
  checklistToText,
  countUserItems,
  draftSchema,
  type Brief,
  type ChecklistItem,
  type StoredReview,
} from "@/lib/brief/draft";
import { SAMPLE_REQUEST } from "@/lib/brief/sample";
import { areaStatus } from "@/lib/brief/verify";
import { reviewRequest } from "@/lib/review.functions";
import { CopyButton } from "@/components/brief/bits";

const DESCRIPTION =
  "Paste a client's website or app request. BriefReady shows what is confirmed, unclear and missing, and drafts an editable brief and deliverables checklist.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BriefReady — turn a client request into a clear brief" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "BriefReady — turn a client request into a clear brief" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const GENERIC_FAILURE = "The review couldn't be completed. Your text is safe — check your connection and try again.";

function Index() {
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [review, setReview] = useState<StoredReview | null>(null);
  const [brief, setBrief] = useState<Brief>({});
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [inputError, setInputError] = useState<string | null>(null);
  const [showHighlights, setShowHighlights] = useState(true);
  const latest = useRef({ brief, checklist });
  latest.current = { brief, checklist };

  // Restore the saved draft once, in the browser.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      const parsed = raw ? draftSchema.safeParse(JSON.parse(raw)) : null;
      if (parsed?.success) {
        setText(parsed.data.text);
        setReview(parsed.data.review);
        setBrief(parsed.data.brief);
        setChecklist(parsed.data.checklist);
      }
    } catch {
      // An unreadable draft is ignored.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ text, review, brief, checklist }));
    } catch {
      // Storage can be full or blocked; the app still works without it.
    }
  }, [loaded, text, review, brief, checklist]);

  const callReview = useServerFn(reviewRequest);
  const mutation = useMutation({
    mutationFn: (request: string) => callReview({ data: { text: request } }),
    onSuccess: (result, request) => {
      if (!result.ok) return;
      const kept = countUserItems(latest.current.brief, latest.current.checklist);
      setReview({
        points: result.points,
        notRelevant: result.notRelevant,
        vagueWords: result.vagueWords,
        dropped: result.dropped,
        reviewedText: request.trim(),
      });
      setBrief(buildBrief(result.points, latest.current.brief));
      setChecklist(buildChecklist(result.points, latest.current.checklist));
      setShowHighlights(true);
      if (kept > 0) toast.success(`Review updated. Kept ${kept} of your own ${kept === 1 ? "line" : "lines"}.`);
    },
  });

  const failure = mutation.isError
    ? GENERIC_FAILURE
    : mutation.data && !mutation.data.ok
      ? mutation.data.message
      : null;

  const startReview = () => {
    if (mutation.isPending) return;
    const problem = validateRequestText(text);
    setInputError(problem?.message ?? null);
    if (problem) {
      mutation.reset();
      setShowHighlights(false);
      return;
    }
    mutation.mutate(text);
  };

  const loadSample = () => {
    const before = text;
    setText(SAMPLE_REQUEST);
    setInputError(null);
    setShowHighlights(false);
    if (before.trim() !== "" && before !== SAMPLE_REQUEST) {
      toast("Sample loaded", { action: { label: "Undo", onClick: () => setText(before) } });
    }
  };

  const startOver = () => {
    setText("");
    setReview(null);
    setBrief({});
    setChecklist([]);
    setInputError(null);
    mutation.reset();
  };

  const counts = { Confirmed: 0, Unclear: 0, Missing: 0, "Not relevant": 0 };
  if (review) for (const area of AREAS) counts[areaStatus(area.id, review)]++;
  const hasDraft = text !== "" || review !== null;

  return (
    <div className="min-h-screen bg-background" data-ready={loaded}>
      <header className="border-b border-border">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/favicon.svg" alt="" width={32} height={32} className="size-8 shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-2xl leading-none">BriefReady</p>
              <p className="truncate text-xs text-muted-foreground">
                {loaded && hasDraft ? "Draft saved on this device" : "From client request to clear brief"}
              </p>
            </div>
          </div>
          {hasDraft && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm">
                  Start over
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear this draft?</AlertDialogTitle>
                  <AlertDialogDescription>
                    The request, the brief and the checklist saved on this device will be removed.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep draft</AlertDialogCancel>
                  <AlertDialogAction onClick={startOver}>Clear draft</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="max-w-3xl">
          <h1 className="font-display text-4xl leading-[1.05] sm:text-5xl">
            What did the client{" "}
            <span className="bg-linear-to-t from-marker from-40% to-transparent to-40% italic">actually</span> ask for?
          </h1>
          <p className="mt-3 text-base text-muted-foreground">
            Paste their request and review it. Every fact is backed by an exact quote — nothing is invented, and
            whatever isn't pinned down stays “To be confirmed”.
          </p>
        </div>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="lg:sticky lg:top-6">
            <RequestPanel
              text={text}
              onText={(v) => {
                setText(v);
                if (inputError) setInputError(null);
              }}
              review={review}
              showHighlights={showHighlights}
              onShowHighlights={setShowHighlights}
              pending={mutation.isPending}
              inputError={inputError}
              failure={failure}
              onReview={startReview}
              onRetry={startReview}
              onSample={loadSample}
            />
          </div>

          <div className="min-w-0 space-y-6">
            {review ? (
              <>
                <Sheet className="px-5 py-4">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <div className="flex min-w-0 flex-wrap gap-2" data-testid="summary">
                      <Pill className="bg-confirmed-soft text-confirmed">{counts.Confirmed} confirmed</Pill>
                      <Pill className="bg-unclear-soft text-unclear">{counts.Unclear} unclear</Pill>
                      <Pill className="bg-missing-soft text-missing">{counts.Missing} missing</Pill>
                      {counts["Not relevant"] > 0 && (
                        <Pill className="bg-muted text-muted-foreground">{counts["Not relevant"]} not relevant</Pill>
                      )}
                    </div>
                    <CopyButton
                      label="Copy all"
                      getText={() => `${briefToText(brief, review)}\n\n${checklistToText(checklist)}`}
                    />
                  </div>
                  {review.vagueWords.length > 0 && (
                    <p className="mt-3 text-sm text-foreground">
                      <span className="font-medium text-unclear">Vague wording: </span>
                      {review.vagueWords.join(", ")}. Treated as unclear — ask what it means in practice.
                    </p>
                  )}
                  {review.dropped > 0 && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {review.dropped} {review.dropped === 1 ? "point was" : "points were"} left out because the quote
                      wasn't found in the request.
                    </p>
                  )}
                </Sheet>
                <BriefPanel review={review} brief={brief} onChange={setBrief} />
                <ChecklistPanel items={checklist} onChange={setChecklist} />
              </>
            ) : (
              <Sheet className="px-5 py-6">
                <h2 className="font-display text-2xl leading-tight">Your brief will appear here</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  After a review, each of these areas is marked so you know what to ask before you quote.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <StatusPill status="Confirmed" />
                  <StatusPill status="Unclear" />
                  <StatusPill status="Missing" />
                </div>
                <ul className="mt-5 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {AREAS.map((area) => (
                    <li key={area.id} className="border-b border-dashed border-border pb-2">
                      <p className="text-sm font-medium">{area.name}</p>
                      <p className="text-xs text-muted-foreground">{area.hint}</p>
                    </li>
                  ))}
                </ul>
              </Sheet>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
