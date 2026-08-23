"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { LoanSimulation } from "@/types";

interface ConfirmationModalProps {
  open: boolean;
  onClose: () => void;
  simulation: LoanSimulation | null;
  onConfirm: () => Promise<void>;
  isSubmitting: boolean;
  success: boolean;
}

export function ConfirmationModal({
  open,
  onClose,
  simulation,
  onConfirm,
  isSubmitting,
  success,
}: ConfirmationModalProps) {
  if (!simulation) return null;

  return (
    <Dialog open={open} onClose={onClose} title={success ? undefined : "Confirmá tu préstamo"}>
      {success ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center py-4 text-center"
        >
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-9 w-9" />
          </span>
          <h3 className="text-lg font-semibold text-white">¡Préstamo aprobado!</h3>
          <p className="mt-1 text-sm text-slate-400">
            Acreditamos {formatCurrency(simulation.amount)} en tu cuenta al instante.
          </p>
          <Button className="mt-6 w-full" size="lg" onClick={onClose}>
            Ir al inicio
          </Button>
        </motion.div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white/[0.03] p-4">
            <SummaryRow label="Monto solicitado" value={formatCurrency(simulation.amount)} highlight />
            <SummaryRow label="Plazo" value={`${simulation.termMonths} cuotas`} />
            <SummaryRow label="Cuota mensual" value={formatCurrency(simulation.monthlyPayment)} />
            <SummaryRow label="TNA" value={`${(simulation.nominalAnnualRate * 100).toFixed(1)}%`} />
            <SummaryRow label="CFT" value={`${(simulation.cft * 100).toFixed(1)}%`} muted />
          </div>

          <p className="text-xs leading-relaxed text-slate-500">
            Al confirmar, aceptás las condiciones del préstamo. El monto se acreditará de forma
            inmediata en tu cuenta Nova Bank. Esta es una simulación con fines demostrativos.
          </p>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={onConfirm} isLoading={isSubmitting}>
              Confirmar
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function SummaryRow({
  label,
  value,
  highlight,
  muted,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 py-2.5 last:border-none">
      <span className="text-xs text-slate-400">{label}</span>
      <span
        className={`text-sm font-semibold ${
          highlight ? "text-white" : muted ? "text-slate-400" : "text-slate-200"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
