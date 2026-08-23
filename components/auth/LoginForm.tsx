"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoginFormValues, loginSchema } from "@/lib/validations";
import { AuthError, loginUser } from "@/lib/store";
import { AuthFormSharedProps } from "@/components/auth/types";

export function LoginForm({
  showPassword,
  setShowPassword,
  serverError,
  setServerError,
  isSubmitting,
  setIsSubmitting,
  onSuccess,
}: AuthFormSharedProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      await loginUser(values.email, values.password);
      onSuccess();
    } catch (err) {
      setServerError(err instanceof AuthError ? err.message : "Ocurrió un error de red. Probá de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="vos@ejemplo.com"
          icon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register("email")}
        />
      </div>
      <div>
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="••••••••"
          icon={<Lock className="h-4 w-4" />}
          error={errors.password?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-slate-500 hover:text-slate-300"
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          {...register("password")}
        />
      </div>

      {serverError && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400" role="alert">
          {serverError}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
        Ingresar
      </Button>

      <p className="text-center text-xs text-slate-500">
        ¿No tenés cuenta todavía? Registrate arriba — toma menos de un minuto.
      </p>
    </form>
  );
}
