"use client";

import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { AuthForm } from "@/components/auth/AuthForm";

export default function LandingPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-surface px-6 py-12">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-brand-500/20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-72 w-72 rounded-full bg-brand-700/20 blur-[100px]" />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-8 flex flex-col items-center"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500 shadow-glow">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Nova Bank</h1>
          <p className="mt-1 text-sm text-slate-400">Tu banco, sin fricción.</p>
        </motion.div>

        <AuthForm />
      </div>
    </main>
  );
}
