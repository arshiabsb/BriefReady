import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { USER_LABEL } from "@/lib/brief/draft";
import type { AreaStatus } from "@/lib/brief/verify";

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  }
}

export function CopyButton({ label, getText }: { label: string; getText: () => string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        const ok = await writeClipboard(getText());
        if (!ok) {
          toast.error("Couldn't copy. Select the text and copy it by hand.");
          return;
        }
        setCopied(true);
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? "Copied" : label}
    </Button>
  );
}

const STATUS_STYLE: Record<AreaStatus, string> = {
  Confirmed: "bg-confirmed-soft text-confirmed",
  Unclear: "bg-unclear-soft text-unclear",
  Missing: "bg-missing-soft text-missing",
  "Not relevant": "bg-muted text-muted-foreground",
};

export function Pill({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusPill({ status }: { status: AreaStatus }) {
  return <Pill className={STATUS_STYLE[status]}>{status}</Pill>;
}

export function UserPill() {
  return <Pill className="bg-user-soft text-user">{USER_LABEL}</Pill>;
}

export function Sheet({
  className,
  children,
  ...rest
}: {
  className?: string;
  children: React.ReactNode;
  "data-testid"?: string;
}) {
  return (
    <section className={cn("rounded-lg border border-border bg-card shadow-sheet", className)} {...rest}>
      {children}
    </section>
  );
}

/** A single editable line that grows with its text. */
export function LineInput({
  value,
  onChange,
  label,
  autoFocus,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  autoFocus: boolean;
  className?: string;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      autoFocus={autoFocus}
      rows={1}
      placeholder="Write what you agreed…"
      className={cn(
        "field-sizing-content block min-h-8 w-full resize-none rounded-md border border-transparent bg-transparent px-2 py-1 text-[15px] leading-6 text-foreground placeholder:text-muted-foreground hover:border-border focus-visible:border-input focus-visible:bg-background focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring",
        className,
      )}
    />
  );
}
