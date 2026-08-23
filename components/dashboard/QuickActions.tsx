"use client";

import { motion } from "framer-motion";
import { ArrowLeftRight, HandCoins, QrCode, Smartphone } from "lucide-react";
import Link from "next/link";

const actions = [
  { icon: ArrowLeftRight, label: "Transferir", href: "#" },
  { icon: QrCode, label: "Pagar QR", href: "#" },
  { icon: Smartphone, label: "Recargar", href: "#" },
  { icon: HandCoins, label: "Préstamo", href: "/dashboard/prestamo" },
];

export function QuickActions() {
  return (
    <div className="grid grid-cols-4 gap-3">
      {actions.map((action, i) => (
        <motion.div
          key={action.label}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 * i }}
        >
          <Link
            href={action.href}
            className="group flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-surface-card p-4 text-center transition-colors hover:border-brand-400/40 hover:bg-white/[0.04]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-500/15 text-brand-300 transition-colors group-hover:bg-brand-500 group-hover:text-white">
              <action.icon className="h-5 w-5" />
            </span>
            <span className="text-xs font-medium text-slate-300">{action.label}</span>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}
