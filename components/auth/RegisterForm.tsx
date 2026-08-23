"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, Eye, EyeOff, Lock, Mail, ScanFace, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FacialCapture } from "@/components/auth/FacialCapture";
import {
  REGISTER_DETAILS_FIELDS,
  RegisterFormValues,
  registerSchema,
} from "@/lib/validations";
import { AuthError, registerUser } from "@/lib/store";
import { AuthFormSharedProps } from "@/components/auth/types";

type Step = "details" | "facial";

export function RegisterForm({
  showPassword,
  setShowPassword,
  serverError,
  setServerError,
  isSubmitting,
  setIsSubmitting,
  onSuccess,
}: AuthFormSharedProps) {
  const [step, setStep] = React.useState<Step>("details");

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: "onBlur",
    defaultValues: { facialPhoto: "" },
  });

  const password = watch("password") || "";
  const facialPhoto = watch("facialPhoto") || "";
  const strength = getPasswordStrength(password);

  async function goToFacialStep() {
    // Validamos solo los campos del paso 1 antes de avanzar; el campo
    // facialPhoto se valida por separado al confirmar la captura.
    const valid = await trigger(REGISTER_DETAILS_FIELDS);
    if (valid) setStep("facial");
  }

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      await registerUser(values);
      onSuccess();
    } catch (err) {
      setServerError(
        err instanceof AuthError ? err.message : "Ocurrió un error de red. Probá de nuevo."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <StepIndicator step={step} />

      <AnimatePresence mode="wait">
        {step === "details" ? (
          <motion.div
            key="details"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <div>
              <Label htmlFor="fullName">Nombre completo</Label>
              <Input
                id="fullName"
                type="text"
                autoComplete="name"
                placeholder="Juana Pérez"
                icon={<User className="h-4 w-4" />}
                error={errors.fullName?.message}
                {...register("fullName")}
              />
            </div>
            <div>
              <Label htmlFor="reg-email">Email</Label>
              <Input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="vos@ejemplo.com"
                icon={<Mail className="h-4 w-4" />}
                error={errors.email?.message}
                {...register("email")}
              />
            </div>
            <div>
              <Label htmlFor="reg-password">Contraseña</Label>
              <Input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Mín. 8 caracteres"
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
              {password.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5">
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className={`h-1 flex-1 rounded-full transition-colors ${
                        i < strength.score ? strength.color : "bg-white/10"
                      }`}
                    />
                  ))}
                  <span className="ml-1 text-[11px] font-medium text-slate-500">
                    {strength.label}
                  </span>
                </div>
              )}
            </div>
            <div>
              <Label htmlFor="confirmPassword">Confirmar contraseña</Label>
              <Input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Repetí tu contraseña"
                icon={<Lock className="h-4 w-4" />}
                error={errors.confirmPassword?.message}
                {...register("confirmPassword")}
              />
            </div>

            <div className="flex items-start gap-2 pt-1">
              <input
                id="acceptTerms"
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/5 accent-brand-500"
                {...register("acceptTerms")}
              />
              <label htmlFor="acceptTerms" className="text-xs leading-relaxed text-slate-400">
                Acepto los términos y condiciones y la política de privacidad.
              </label>
            </div>
            {errors.acceptTerms && (
              <p className="text-xs font-medium text-red-400">{errors.acceptTerms.message}</p>
            )}

            <Button type="button" size="lg" className="w-full" onClick={goToFacialStep}>
              Continuar
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="facial"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <button
              type="button"
              onClick={() => setStep("details")}
              className="flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-200"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Volver a tus datos
            </button>

            <div className="text-center">
              <h3 className="text-sm font-semibold text-white">Verificación de identidad</h3>
              <p className="mt-1 text-xs text-slate-400">
                Centrá tu rostro dentro del óvalo y asegurate de tener buena luz.
              </p>
            </div>

            <FacialCapture
              value={facialPhoto || null}
              errorMessage={errors.facialPhoto?.message}
              onCapture={(dataUrl) => {
                setValue("facialPhoto", dataUrl, { shouldValidate: true });
              }}
              onClear={() => {
                setValue("facialPhoto", "", { shouldValidate: false });
              }}
            />

            {serverError && (
              <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400" role="alert">
                {serverError}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              isLoading={isSubmitting}
              disabled={!facialPhoto}
            >
              <ScanFace className="h-4 w-4" />
              Crear cuenta
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

function StepIndicator({ step }: { step: Step }) {
  return (
    <div className="flex items-center gap-2">
      <StepDot active label="Datos" done={step === "facial"} />
      <span className="h-px flex-1 bg-white/10" />
      <StepDot active={step === "facial"} label="Verificación facial" done={false} />
    </div>
  );
}

function StepDot({ active, done, label }: { active: boolean; done: boolean; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold transition-colors ${
          done
            ? "bg-emerald-500 text-white"
            : active
            ? "bg-brand-500 text-white"
            : "bg-white/10 text-slate-500"
        }`}
      >
        {done ? "✓" : active ? "•" : ""}
      </span>
      <span className={`text-[11px] font-medium ${active ? "text-slate-200" : "text-slate-500"}`}>
        {label}
      </span>
    </div>
  );
}

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const labels = ["Débil", "Débil", "Media", "Buena", "Fuerte"];
  const colors = ["bg-red-500", "bg-red-500", "bg-amber-500", "bg-emerald-500", "bg-emerald-500"];
  return { score, label: labels[score], color: colors[score] };
}
