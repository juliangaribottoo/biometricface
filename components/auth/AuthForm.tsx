"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";

import { Tabs } from "@/components/ui/tabs";
import { LoginForm } from "@/components/auth/LoginForm";
import { RegisterForm } from "@/components/auth/RegisterForm";

type Mode = "login" | "register";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = React.useState<Mode>("login");
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  return (
    <div className="w-full max-w-md">
      <Tabs
        value={mode}
        onValueChange={(v) => {
          setMode(v as Mode);
          setServerError(null);
        }}
        tabs={[
          { value: "login", label: "Iniciar sesión" },
          { value: "register", label: "Registrarse" },
        ]}
        className="mb-8"
      />

      <motion.div
        key={mode}
        initial={{ opacity: 0, x: mode === "login" ? -12 : 12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
      >
        {mode === "login" ? (
          <LoginForm
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            serverError={serverError}
            setServerError={setServerError}
            isSubmitting={isSubmitting}
            setIsSubmitting={setIsSubmitting}
            onSuccess={() => router.push("/dashboard")}
          />
        ) : (
          <RegisterForm
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            serverError={serverError}
            setServerError={setServerError}
            isSubmitting={isSubmitting}
            setIsSubmitting={setIsSubmitting}
            onSuccess={() => router.push("/dashboard")}
          />
        )}
      </motion.div>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5" />
        Tus datos viajan cifrados y tu contraseña nunca se almacena en texto plano.
      </p>
    </div>
  );
}
