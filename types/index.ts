export interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  accountNumber: string;
  balance: number;
  createdAt: string;
  /** true si el usuario completó el paso de verificación facial en el registro. */
  facialVerified: boolean;
  /** Huella no reversible (hash) de la imagen capturada. */
  facialReferenceHash: string;
  /** Imagen facial original de referencia capturada durante el registro. */
  facialPhoto?: string;
}

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  accountNumber: string;
  balance: number;
  /** Foto biométrica de referencia registrada en la cuenta para validaciones de identidad. */
  facialPhoto?: string;
}

export type TransactionType = "credit" | "debit";

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  description: string;
  amount: number;
  date: string;
  category: string;
}

export type LoanStatus = "pending" | "approved";

export interface LoanRequest {
  id: string;
  userId: string;
  amount: number;
  termMonths: number;
  nominalAnnualRate: number;
  monthlyPayment: number;
  cft: number;
  totalToPay: number;
  totalInterest: number;
  status: LoanStatus;
  createdAt: string;
}

export interface LoanSimulation {
  amount: number;
  termMonths: number;
  nominalAnnualRate: number;
  monthlyRate: number;
  monthlyPayment: number;
  totalToPay: number;
  totalInterest: number;
  cft: number;
}
