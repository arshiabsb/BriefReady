import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TBC, areaName, checklistToText, isUserText, type ChecklistItem } from "@/lib/brief/draft";
import { CopyButton, LineInput, Pill, Sheet, UserPill } from "./bits";

export function ChecklistPanel({
  items,
  onChange,
}: {
  items: ChecklistItem[];
  onChange: (next: ChecklistItem[]) => void;
}) {
  const [focusId, setFocusId] = useState<string | null>(null);
  const patch = (id: string, change: Partial<ChecklistItem>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...change } : i)));

  return (
    <Sheet>
      <header className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <h2 className="font-display text-2xl leading-tight">Deliverables checklist</h2>
          <p className="text-sm text-muted-foreground">Built from confirmed pages, features and the like.</p>
        </div>
        <CopyButton label="Copy checklist" getText={() => checklistToText(items)} />
      </header>

      <div className="px-5 py-4">
        {items.length === 0 && <p className="px-2 py-1 text-[15px] italic text-muted-foreground">{TBC}</p>}
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2">
              <Checkbox
                className="mt-2"
                checked={item.done}
                aria-label={`Done: ${item.text || "new deliverable"}`}
                onCheckedChange={(v) => patch(item.id, { done: v === true })}
              />
              <div className="min-w-0">
                <LineInput
                  value={item.text}
                  label="Deliverable"
                  autoFocus={focusId === item.id}
                  className={item.done ? "text-muted-foreground line-through" : ""}
                  onChange={(text) => patch(item.id, { text })}
                />
                <div className="flex flex-wrap gap-1.5 px-2">
                  {item.area && <Pill className="bg-muted text-muted-foreground">{areaName(item.area)}</Pill>}
                  {isUserText(item) && <UserPill />}
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove deliverable"
                onClick={() => onChange(items.filter((i) => i.id !== item.id))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3 text-muted-foreground"
          onClick={() => {
            const id = crypto.randomUUID();
            setFocusId(id);
            onChange([...items, { id, text: "", original: null, quote: null, done: false, area: null }]);
          }}
        >
          <Plus />
          Add deliverable
        </Button>
      </div>
    </Sheet>
  );
}
