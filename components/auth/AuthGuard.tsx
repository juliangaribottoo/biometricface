"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { getSession } from "@/lib/store";
import { SessionUser } from "@/types";

/**
 * Guard de rutas del lado del cliente. Como este MVP no tiene backend,
 * la sesión vive en localStorage; por eso la protección de /dashboard
 * y sus sub-rutas se resuelve acá en vez de en middleware.ts (que corre
 * en el servidor y no tiene acceso a localStorage).
 */
export function AuthGuard({ children }: { children: (user: SessionUser) => React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = React.useState<SessionUser | null | "loading">("loading");

  React.useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace("/");
      return;
    }
    setUser(session);
  }, [router]);

  if (user === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-brand-400" />
      </div>
    );
  }

  if (!user) return null;

  return <>{children(user)}</>;
}
