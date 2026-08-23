"use client";
import * as React from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import { BiometricVerificationModal } from "@/components/loan/BiometricVerificationModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { useBiometricLoanVerification } from "@/hooks/useBiometricLoanVerification";
import { LOAN_AMOUNT_STEP, LOAN_MAX_AMOUNT, LOAN_MAX_TERM, LOAN_MIN_AMOUNT, LOAN_MIN_TERM, simulateLoan } from "@/lib/loan-utils";
import { submitLoanRequest } from "@/lib/store";
import { formatCurrency } from "@/lib/utils";
import { loanRequestSchema } from "@/lib/validations";
import { SessionUser } from "@/types";

/** Calculadora que sólo origina préstamos después de una aprobación biométrica. */
export function LoanCalculator({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [amount, setAmount] = React.useState(300000);
  const [termMonths, setTermMonths] = React.useState(12);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const simulation = React.useMemo(() => simulateLoan(amount, termMonths), [amount, termMonths]);
  const verification = useBiometricLoanVerification({
    userEmail: user.email,
    fullName: user.fullName,
    referencePhoto: user.facialPhoto,
    verifyCapture: async (capture) => {
      const payload = { ...capture, referencePhoto: user.facialPhoto };
      const response = await fetch("/api/biometrics/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) return { approved: false };
      const result: unknown = await response.json();
      return typeof result === "object" && result !== null && "approved" in result && (result as { approved: unknown }).approved === true ? { approved: true } : { approved: false };
    },
    onApproved: async () => { setIsSubmitting(true); try { submitLoanRequest(user.id, simulation); router.push("/dashboard"); } finally { setIsSubmitting(false); } },
    n8nWebhookUrl: process.env.NEXT_PUBLIC_N8N_BIOMETRIC_WEBHOOK_URL,
  });
  async function requestLoan() { if (!loanRequestSchema.safeParse({ amount, termMonths }).success) return; try { await verification.startPassiveVerification(); } catch { return; } }
  return <div className="space-y-5"><Card><CardContent className="space-y-7"><Control label="Monto a solicitar" value={formatCurrency(amount)}><Slider min={LOAN_MIN_AMOUNT} max={LOAN_MAX_AMOUNT} step={LOAN_AMOUNT_STEP} value={amount} onChange={setAmount} ariaLabel="Monto del préstamo" /><div className="mt-1.5 flex justify-between text-[11px] text-slate-500"><span>{formatCurrency(LOAN_MIN_AMOUNT)}</span><span>{formatCurrency(LOAN_MAX_AMOUNT)}</span></div></Control><Control label="Plazo" value={`${termMonths} ${termMonths === 1 ? "cuota" : "cuotas"}`}><Slider min={LOAN_MIN_TERM} max={LOAN_MAX_TERM} step={1} value={termMonths} onChange={setTermMonths} ariaLabel="Plazo en meses" /><div className="mt-1.5 flex justify-between text-[11px] text-slate-500"><span>{LOAN_MIN_TERM} meses</span><span>{LOAN_MAX_TERM} meses</span></div></Control></CardContent></Card><Card className="border-brand-500/30 bg-gradient-to-br from-brand-600/20 to-transparent"><CardContent className="space-y-1"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-medium text-slate-300">Cuota mensual estimada</span><motion.span key={simulation.monthlyPayment} initial={{ opacity: 0.3 }} animate={{ opacity: 1 }} className="text-3xl font-bold text-white">{formatCurrency(simulation.monthlyPayment)}</motion.span></div><Row label="Tasa Nominal Anual (TNA)" value={`${(simulation.nominalAnnualRate * 100).toFixed(1)}%`} /><Row label="Costo Financiero Total (CFT)" value={`${(simulation.cft * 100).toFixed(1)}%`} tooltip="Incluye tasa de interés y costos de otorgamiento." /><Row label="Total de intereses" value={formatCurrency(simulation.totalInterest)} /><Row label="Total a devolver" value={formatCurrency(simulation.totalToPay)} strong /></CardContent></Card><Button size="lg" className="w-full" onClick={() => void requestLoan()} isLoading={isSubmitting || verification.isProcessing} disabled={verification.status === "LOCKED_MANUAL_VALIDATION" || verification.status === "PERMANENT_LOCK_MAIL_REQUIRED"}>Solicitar préstamo</Button><BiometricVerificationModal verification={verification} /></div>;
}

function Control({ label, value, children }: { label: string; value: string; children: React.ReactNode }) { return <div><div className="mb-2 flex items-baseline justify-between"><span className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span><motion.span key={value} initial={{ opacity: 0.4, y: 2 }} animate={{ opacity: 1, y: 0 }} className="text-2xl font-semibold text-white">{value}</motion.span></div>{children}</div>; }
function Row({ label, value, strong, tooltip }: { label: string; value: string; strong?: boolean; tooltip?: string }) { return <div className="flex items-center justify-between border-b border-white/5 py-2.5 last:border-none"><span className="flex items-center gap-1 text-xs text-slate-400">{label}{tooltip && <span title={tooltip}><Info className="h-3 w-3 text-slate-500" /></span>}</span><span className={`text-sm ${strong ? "font-semibold text-white" : "font-medium text-slate-300"}`}>{value}</span></div>; }
