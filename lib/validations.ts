import { z } from "zod";

/**
 * Esquemas Zod con sanitización estricta:
 * - trim() elimina espacios que podrían usarse para bypass de validaciones.
 * - regex explícitos evitan caracteres de control / inyección en campos de texto.
 * - límites de longitud (min/max) mitigan payloads anormales (DoS a nivel de input).
 */

const emailSchema = z
  .string()
  .trim()
  .min(1, "El email es obligatorio")
  .max(254, "El email es demasiado largo")
  .email("Ingresá un email válido")
  .toLowerCase();

const strongPasswordSchema = z
  .string()
  .min(8, "Mínimo 8 caracteres")
  .max(72, "Máximo 72 caracteres")
  .regex(/[a-z]/, "Debe incluir al menos una minúscula")
  .regex(/[A-Z]/, "Debe incluir al menos una mayúscula")
  .regex(/[0-9]/, "Debe incluir al menos un número")
  .regex(/[^A-Za-z0-9]/, "Debe incluir al menos un símbolo");

/**
 * Validación del paso de captura facial (KYC).
 * Se acepta únicamente un data URL Base64 con MIME type de imagen permitido
 * y por debajo del tamaño máximo, replicando en el cliente las mismas
 * reglas que debería aplicar el backend real antes de aceptar el payload.
 */
export const MAX_FACIAL_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB
export const ALLOWED_FACIAL_IMAGE_MIME = ["image/jpeg", "image/png"] as const;

export function getBase64ImageSizeInBytes(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] ?? "";
  return Math.ceil((base64.length * 3) / 4);
}

const facialPhotoSchema = z
  .string()
  .min(1, "La verificación facial es obligatoria para crear tu cuenta")
  .refine((value) => /^data:image\/(jpeg|png);base64,/.test(value), {
    message: "El formato de la foto capturada no es válido",
  })
  .refine((value) => getBase64ImageSizeInBytes(value) <= MAX_FACIAL_IMAGE_BYTES, {
    message: "La foto capturada supera el tamaño máximo permitido (2MB)",
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "La contraseña es obligatoria").max(72),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, "Ingresá tu nombre completo")
      .max(80, "Nombre demasiado largo")
      .regex(/^[a-zA-ZÀ-ÿñÑ\s]+$/, "Solo se permiten letras y espacios"),
    email: emailSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Confirmá tu contraseña"),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: "Debés aceptar los términos y condiciones" }),
    }),
    facialPhoto: facialPhotoSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

/** Campos del paso 1 (datos personales), usados para validar antes de avanzar al paso de foto. */
export const REGISTER_DETAILS_FIELDS = [
  "fullName",
  "email",
  "password",
  "confirmPassword",
  "acceptTerms",
] as const;

export const loanRequestSchema = z.object({
  amount: z.number().min(50000).max(5000000),
  termMonths: z.number().int().min(3).max(60),
});

export type LoanRequestValues = z.infer<typeof loanRequestSchema>;
