"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, icon, rightElement, ...props }, ref) => {
    return (
      <div className="w-full">
        <div className="relative">
          {icon && (
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
              {icon}
            </span>
          )}
          <input
            ref={ref}
            className={cn(
              "h-12 w-full rounded-xl border bg-white/[0.03] px-4 text-sm text-white placeholder:text-slate-500",
              "outline-none transition-colors duration-150",
              "focus:border-brand-400 focus:bg-white/[0.05] focus:ring-1 focus:ring-brand-400/50",
              error ? "border-red-500/60" : "border-white/10",
              icon && "pl-11",
              rightElement && "pr-11",
              className
            )}
            aria-invalid={!!error}
            {...props}
          />
          {rightElement && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              {rightElement}
            </span>
          )}
        </div>
        {error && (
          <p className="mt-1.5 text-xs font-medium text-red-400" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";
