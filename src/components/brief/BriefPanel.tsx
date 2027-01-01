import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AREAS, type AreaId } from "@/lib/brief/model";
import { TBC, briefToText, isUserText, type Brief, type BriefItem, type StoredReview } from "@/lib/brief/draft";
import { areaStatus } from "@/lib/brief/verify";
import { CopyButton, LineInput, Sheet, StatusPill, UserPill } from "./bits";

export function BriefPanel({
  review,
  brief,
  onChange,
}: {
  review: StoredReview;
  brief: Brief;
  onChange: (next: Brief) => void;
}) {
  const [focusId, setFocusId] = useState<string | null>(null);

  const setItems = (area: AreaId, items: BriefItem[]) => onChange({ ...brief, [area]: items });

  return (
    <Sheet>
      <header className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <h2 className="font-display text-2xl leading-tight">Brief</h2>
          <p className="text-sm text-muted-foreground">
            Only confirmed facts are filled in. Edit any line or add your own.
          </p>
        </div>
        <CopyButton label="Copy brief" getText={() => briefToText(brief, review)} />
      </header>

      <div className="divide-y divide-border">
        {AREAS.map((area) => {
          const items = brief[area.id] ?? [];
          const status = areaStatus(area.id, review);
          const unclear = review.points.filter((p) => p.area === area.id && p.label === "Unclear");
          return (
            <div key={area.id} data-testid={`area-${area.id}`} className="px-5 py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h3 className="text-sm font-semibold">{area.name}</h3>
                <StatusPill status={status} />
                <span className="text-xs text-muted-foreground">{area.hint}</span>
              </div>

              <div className="mt-2 space-y-1">
                {items.length === 0 && <p className="px-2 py-1 text-[15px] italic text-muted-foreground">{TBC}</p>}
                {items.map((item) => {
                  const user = isUserText(item);
                  return (
                    <div key={item.id}>
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1">
                        <LineInput
                          value={item.text}
                          label={`${area.name} line`}
                          autoFocus={focusId === item.id}
                          onChange={(text) => setItems(area.id, items.map((i) => (i.id === item.id ? { ...i, text } : i)))}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${area.name} line`}
                          onClick={() => setItems(area.id, items.filter((i) => i.id !== item.id))}
                        >
                          <X />
                        </Button>
                      </div>
                      <div className="px-2">
                        {user ? (
                          <UserPill />
                        ) : (
                          item.quote && (
                            <p className="font-mono text-xs leading-5 text-muted-foreground">“{item.quote}”</p>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {unclear.length > 0 && (
                <ul className="mt-3 space-y-1.5 rounded-md bg-unclear-soft/60 px-3 py-2">
                  {unclear.map((p) => (
                    <li key={p.id} className="text-sm leading-5 text-foreground">
                      <span className="font-medium text-unclear">Unclear: </span>
                      {p.value}
                      <span className="block font-mono text-xs text-muted-foreground">“{p.quote}”</span>
                    </li>
                  ))}
                </ul>
              )}
              {status === "Missing" && (
                <p className="mt-2 px-2 text-sm text-missing">Not mentioned in the request. Ask the client.</p>
              )}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-2 text-muted-foreground"
                onClick={() => {
                  const id = crypto.randomUUID();
                  setFocusId(id);
                  setItems(area.id, [...items, { id, text: "", original: null, quote: null }]);
                }}
              >
                <Plus />
                Add to {area.name}
              </Button>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
