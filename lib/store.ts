"use client";

import { hashBiometricReference, hashPassword, verifyPassword } from "@/lib/crypto";
import {
  LoanRequest,
  LoanSimulation,
  SessionUser,
  StoredUser,
  Transaction,
} from "@/types";

/**
 * Capa de "persistencia" simulada para el MVP, usando localStorage como
 * si fuera una base de datos. En un backend real esto sería reemplazado
 * por llamadas a una API (con Prisma ORM + una base de datos real),
 * manteniendo la misma interfaz pública (createUser, login, etc.)
 * para minimizar el refactor.
 */

const USERS_KEY = "fintech_users";
const SESSION_KEY = "fintech_session";
const TX_KEY = "fintech_transactions";
const LOANS_KEY = "fintech_loans";

function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function generateAccountNumber(): string {
  let number = "";
  for (let i = 0; i < 16; i++) {
    number += Math.floor(Math.random() * 10).toString();
  }
  return number;
}

function generateId(): string {
  return crypto.randomUUID();
}

function seedTransactions(userId: string): Transaction[] {
  const now = Date.now();
  const day = 1000 * 60 * 60 * 24;
  return [
    {
      id: generateId(),
      userId,
      type: "debit",
      description: "Supermercado Coto",
      amount: 15420,
      category: "Alimentos",
      date: new Date(now - day * 0.5).toISOString(),
    },
    {
      id: generateId(),
      userId,
      type: "credit",
      description: "Transferencia recibida - J. Pérez",
      amount: 45000,
      category: "Transferencia",
      date: new Date(now - day * 1.2).toISOString(),
    },
    {
      id: generateId(),
      userId,
      type: "debit",
      description: "Netflix",
      amount: 4990,
      category: "Suscripciones",
      date: new Date(now - day * 2).toISOString(),
    },
    {
      id: generateId(),
      userId,
      type: "debit",
      description: "Farmacity",
      amount: 8200,
      category: "Salud",
      date: new Date(now - day * 3.4).toISOString(),
    },
    {
      id: generateId(),
      userId,
      type: "credit",
      description: "Sueldo - Empresa SA",
      amount: 850000,
      category: "Ingreso",
      date: new Date(now - day * 5).toISOString(),
    },
  ];
}

export class AuthError extends Error {}

export async function registerUser(params: {
  fullName: string;
  email: string;
  password: string;
  facialPhoto: string;
}): Promise<SessionUser> {
  const users = readJSON<StoredUser[]>(USERS_KEY, []);

  const exists = users.some(
    (u) => u.email.toLowerCase() === params.email.toLowerCase()
  );
  if (exists) {
    throw new AuthError("Ya existe una cuenta registrada con ese email");
  }

  const passwordHash = await hashPassword(params.password);
  // Solo persistimos una huella no reversible de la foto (ver lib/crypto.ts).
  // El data URL original nunca llega a localStorage.
  const facialReferenceHash = await hashBiometricReference(params.facialPhoto);

  const newUser: StoredUser = {
    id: generateId(),
    fullName: params.fullName,
    email: params.email,
    passwordHash,
    accountNumber: generateAccountNumber(),
    balance: 250000,
    createdAt: new Date().toISOString(),
    facialVerified: true,
    facialReferenceHash,
    facialPhoto: params.facialPhoto,
  };

  writeJSON(USERS_KEY, [...users, newUser]);

  const transactions = readJSON<Transaction[]>(TX_KEY, []);
  writeJSON(TX_KEY, [...transactions, ...seedTransactions(newUser.id)]);

  const session = toSessionUser(newUser);
  writeJSON(SESSION_KEY, session);
  return session;
}

export async function loginUser(
  email: string,
  password: string
): Promise<SessionUser> {
  const users = readJSON<StoredUser[]>(USERS_KEY, []);
  const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());

  // Mensaje de error genérico a propósito (no revela si el email existe o no),
  // para mitigar enumeración de usuarios (OWASP: Identification & Auth Failures).
  const genericError = "Email o contraseña incorrectos";

  if (!user) {
    throw new AuthError(genericError);
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new AuthError(genericError);
  }

  const session = toSessionUser(user);
  writeJSON(SESSION_KEY, session);
  return session;
}

export function logoutUser(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
}

export function getSession(): SessionUser | null {
  return readJSON<SessionUser | null>(SESSION_KEY, null);
}

function toSessionUser(user: StoredUser): SessionUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    accountNumber: user.accountNumber,
    balance: user.balance,
    facialPhoto: user.facialPhoto,
  };
}

export function getTransactions(userId: string): Transaction[] {
  const all = readJSON<Transaction[]>(TX_KEY, []);
  return all
    .filter((t) => t.userId === userId)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export function getLoans(userId: string): LoanRequest[] {
  const all = readJSON<LoanRequest[]>(LOANS_KEY, []);
  return all
    .filter((l) => l.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function submitLoanRequest(
  userId: string,
  simulation: LoanSimulation
): LoanRequest {
  const loans = readJSON<LoanRequest[]>(LOANS_KEY, []);

  const newLoan: LoanRequest = {
    id: generateId(),
    userId,
    amount: simulation.amount,
    termMonths: simulation.termMonths,
    nominalAnnualRate: simulation.nominalAnnualRate,
    monthlyPayment: simulation.monthlyPayment,
    cft: simulation.cft,
    totalToPay: simulation.totalToPay,
    totalInterest: simulation.totalInterest,
    status: "approved",
    createdAt: new Date().toISOString(),
  };

  writeJSON(LOANS_KEY, [...loans, newLoan]);

  // Acreditamos el monto a la cuenta simulada y registramos el movimiento.
  const users = readJSON<StoredUser[]>(USERS_KEY, []);
  const updatedUsers = users.map((u) =>
    u.id === userId ? { ...u, balance: u.balance + simulation.amount } : u
  );
  writeJSON(USERS_KEY, updatedUsers);

  const session = getSession();
  if (session && session.id === userId) {
    writeJSON(SESSION_KEY, { ...session, balance: session.balance + simulation.amount });
  }

  const transactions = readJSON<Transaction[]>(TX_KEY, []);
  writeJSON(TX_KEY, [
    ...transactions,
    {
      id: generateId(),
      userId,
      type: "credit",
      description: `Préstamo acreditado (${simulation.termMonths} cuotas)`,
      amount: simulation.amount,
      category: "Préstamo",
      date: new Date().toISOString(),
    },
  ]);

  return newLoan;
}

export function refreshSessionBalance(): SessionUser | null {
  const session = getSession();
  if (!session) return null;
  const users = readJSON<StoredUser[]>(USERS_KEY, []);
  const user = users.find((u) => u.id === session.id);
  if (!user) return session;
  const refreshed = toSessionUser(user);
  writeJSON(SESSION_KEY, refreshed);
  return refreshed;
}
