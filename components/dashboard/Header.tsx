"use client";

import { useRouter } from "next/navigation";
import { LogOut, Sparkles } from "lucide-react";
import { logoutUser } from "@/lib/store";
import { SessionUser } from "@/types";

export function Header({ user }: { user: SessionUser }) {
  const router = useRouter();

  const initials = user.fullName
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");

  return (
    <header className="flex items-center justify-between px-1 py-2">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 shadow-glow">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
        <span className="text-sm font-semibold text-white">Nova Bank</span>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">
          {initials || "U"}
        </div>
        <button
          onClick={() => {
            logoutUser();
            router.replace("/");
          }}
          aria-label="Cerrar sesión"
          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
