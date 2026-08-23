"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import { getTransactions } from "@/lib/store";
import { Transaction } from "@/types";

export function RecentActivity({ userId }: { userId: string }) {
  const [transactions, setTransactions] = React.useState<Transaction[] | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setTransactions(getTransactions(userId).slice(0, 5));
    }, 500); // Simula latencia de red para demostrar el estado de carga.
    return () => clearTimeout(timer);
  }, [userId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Actividad reciente</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {transactions === null &&
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-2.5 w-1/3" />
              </div>
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}

        {transactions?.length === 0 && (
          <p className="py-6 text-center text-sm text-slate-500">
            Todavía no tenés movimientos.
          </p>
        )}

        {transactions?.map((tx, i) => (
          <motion.div
            key={tx.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.04 }}
            className="flex items-center gap-3 border-b border-white/5 py-3 last:border-none"
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                tx.type === "credit" ? "bg-emerald-500/15 text-emerald-400" : "bg-white/10 text-slate-300"
              }`}
            >
              {tx.type === "credit" ? (
                <ArrowDownLeft className="h-4 w-4" />
              ) : (
                <ArrowUpRight className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-200">{tx.description}</p>
              <p className="text-xs text-slate-500">
                {new Date(tx.date).toLocaleDateString("es-AR", { day: "2-digit", month: "short" })} ·{" "}
                {tx.category}
              </p>
            </div>
            <span
              className={`shrink-0 text-sm font-semibold ${
                tx.type === "credit" ? "text-emerald-400" : "text-slate-200"
              }`}
            >
              {tx.type === "credit" ? "+" : "-"}
              {formatCurrency(tx.amount)}
            </span>
          </motion.div>
        ))}
      </CardContent>
    </Card>
  );
}
