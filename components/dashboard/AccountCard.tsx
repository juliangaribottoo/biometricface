"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { formatAccountNumber, formatCurrency, maskAccountNumber } from "@/lib/utils";
import { SessionUser } from "@/types";

export function AccountCard({ user }: { user: SessionUser }) {
  const [showAccount, setShowAccount] = React.useState(false);
  const [showBalance, setShowBalance] = React.useState(true);
  const [copied, setCopied] = React.useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(user.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-600 via-brand-700 to-surface-card p-6 shadow-premium"
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />

      <div className="relative">
        <p className="text-xs font-medium uppercase tracking-wide text-white/60">
          Saldo disponible
        </p>

        <div className="mt-1.5 flex items-center gap-2">
          <span className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {showBalance ? formatCurrency(user.balance) : "••••••"}
          </span>
          <button
            onClick={() => setShowBalance(!showBalance)}
            aria-label={showBalance ? "Ocultar saldo" : "Mostrar saldo"}
            className="rounded-full p-1.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            {showBalance ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>
        </div>

        <div className="mt-6 flex items-center justify-between rounded-2xl bg-black/20 px-4 py-3 backdrop-blur">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-white/50">
              Número de cuenta
            </p>
            <p className="mt-0.5 font-mono text-sm text-white">
              {showAccount ? formatAccountNumber(user.accountNumber) : maskAccountNumber(user.accountNumber)}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowAccount(!showAccount)}
              aria-label={showAccount ? "Ocultar número de cuenta" : "Mostrar número de cuenta"}
              className="rounded-full p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              {showAccount ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            <button
              onClick={handleCopy}
              aria-label="Copiar número de cuenta"
              className="rounded-full p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
