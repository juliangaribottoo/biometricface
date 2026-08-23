"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { LoanCalculator } from "@/components/loan/LoanCalculator";

export default function LoanPage() {
  return (
    <AuthGuard>
      {(user) => (
        <main className="mx-auto min-h-screen max-w-md space-y-6 bg-surface px-5 pb-16 pt-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              aria-label="Volver al inicio"
              className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-lg font-semibold text-white">Simulador de préstamo</h1>
              <p className="text-xs text-slate-400">Ajustá el monto y el plazo a tu medida</p>
            </div>
          </div>

          <LoanCalculator user={user} />
        </main>
      )}
    </AuthGuard>
  );
}
