"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface TabsProps {
  value: string;
  onValueChange: (value: string) => void;
  tabs: { value: string; label: string }[];
  className?: string;
}

export function Tabs({ value, onValueChange, tabs, className }: TabsProps) {
  return (
    <div
      role="tablist"
      className={cn(
        "relative grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1",
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onValueChange(tab.value)}
            className={cn(
              "relative z-10 rounded-lg py-2.5 text-sm font-medium transition-colors duration-200",
              active ? "text-white" : "text-slate-400 hover:text-slate-200"
            )}
          >
            {active && (
              <motion.span
                layoutId="tabs-pill"
                className="absolute inset-0 -z-10 rounded-lg bg-brand-500 shadow-glow"
                transition={{ type: "spring", duration: 0.5 }}
              />
            )}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
