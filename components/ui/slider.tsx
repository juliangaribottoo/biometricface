"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface SliderProps {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  className?: string;
  ariaLabel: string;
}

export function Slider({ min, max, step, value, onChange, className, ariaLabel }: SliderProps) {
  const percent = ((value - min) / (max - min)) * 100;

  return (
    <div className={cn("w-full", className)}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider-thumb h-2 w-full cursor-pointer appearance-none rounded-full bg-white/10"
        style={{
          background: `linear-gradient(to right, #4a63f5 0%, #4a63f5 ${percent}%, rgba(255,255,255,0.1) ${percent}%, rgba(255,255,255,0.1) 100%)`,
        }}
      />
      <style jsx>{`
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: #ffffff;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4), 0 0 0 4px rgba(74, 99, 245, 0.35);
          cursor: pointer;
          transition: transform 0.15s ease;
        }
        input[type="range"]::-webkit-slider-thumb:hover {
          transform: scale(1.1);
        }
        input[type="range"]::-moz-range-thumb {
          width: 22px;
          height: 22px;
          border: none;
          border-radius: 9999px;
          background: #ffffff;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4), 0 0 0 4px rgba(74, 99, 245, 0.35);
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}
