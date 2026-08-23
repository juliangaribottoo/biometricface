import * as React from "react";
import { cn } from "@/lib/utils";

type Tone = "success" | "neutral" | "brand" | "warning";

const toneStyles: Record<Tone, string> = {
  success: "bg-emerald-500/15 text-emerald-400",
  neutral: "bg-white/10 text-slate-300",
  brand: "bg-brand-500/15 text-brand-300",
  warning: "bg-amber-500/15 text-amber-400",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium",
        toneStyles[tone],
        className
      )}
      {...props}
    />
  );
}
