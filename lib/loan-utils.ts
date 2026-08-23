import { LoanSimulation } from "@/types";

export const LOAN_MIN_AMOUNT = 50000;
export const LOAN_MAX_AMOUNT = 3000000;
export const LOAN_AMOUNT_STEP = 10000;

export const LOAN_MIN_TERM = 3;
export const LOAN_MAX_TERM = 60;

/**
 * Tasa Nominal Anual (TNA) por tramos de plazo, a modo de simulación.
 * A mayor plazo, mayor riesgo asumido por la entidad -> mayor tasa.
 */
export function getNominalAnnualRate(termMonths: number): number {
  if (termMonths <= 6) return 0.62;
  if (termMonths <= 12) return 0.68;
  if (termMonths <= 24) return 0.75;
  if (termMonths <= 36) return 0.82;
  return 0.88;
}

/** Costo de otorgamiento simulado, usado para el cálculo del CFT. */
const ORIGINATION_FEE_RATE = 0.015;

/**
 * Calcula la cuota mensual mediante el sistema francés de amortización:
 * cuota = P * [ r(1+r)^n ] / [ (1+r)^n - 1 ]
 * donde r es la tasa mensual y n la cantidad de cuotas.
 */
export function simulateLoan(amount: number, termMonths: number): LoanSimulation {
  const nominalAnnualRate = getNominalAnnualRate(termMonths);
  const monthlyRate = nominalAnnualRate / 12;

  const factor = Math.pow(1 + monthlyRate, termMonths);
  const monthlyPayment = (amount * (monthlyRate * factor)) / (factor - 1);

  const totalToPay = monthlyPayment * termMonths;
  const totalInterest = totalToPay - amount;

  // CFT (Costo Financiero Total): tasa efectiva anual que incluye
  // el costo de otorgamiento además de los intereses del sistema francés.
  const originationFee = amount * ORIGINATION_FEE_RATE;
  const effectiveMonthlyCost =
    (totalToPay + originationFee - amount) / amount / termMonths;
  const cft = (Math.pow(1 + effectiveMonthlyCost, 12) - 1);

  return {
    amount,
    termMonths,
    nominalAnnualRate,
    monthlyRate,
    monthlyPayment: Math.round(monthlyPayment * 100) / 100,
    totalToPay: Math.round(totalToPay * 100) / 100,
    totalInterest: Math.round(totalInterest * 100) / 100,
    cft: Math.round(cft * 10000) / 10000,
  };
}
