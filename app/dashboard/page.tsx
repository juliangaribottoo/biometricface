"use client";

import { AuthGuard } from "@/components/auth/AuthGuard";
import { Header } from "@/components/dashboard/Header";
import { AccountCard } from "@/components/dashboard/AccountCard";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { RecentActivity } from "@/components/dashboard/RecentActivity";

export default function DashboardPage() {
  return (
    <AuthGuard>
      {(user) => (
        <main className="mx-auto min-h-screen max-w-md space-y-6 bg-surface px-5 pb-16 pt-6">
          <Header user={user} />

          <div>
            <h1 className="text-xl font-semibold text-white">Hola, {user.fullName.split(" ")[0]} 👋</h1>
            <p className="text-sm text-slate-400">Este es el resumen de tu cuenta.</p>
          </div>

          <AccountCard user={user} />
          <QuickActions />
          <RecentActivity userId={user.id} />
        </main>
      )}
    </AuthGuard>
  );
}
