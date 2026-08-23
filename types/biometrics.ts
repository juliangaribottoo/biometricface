import { z } from "zod";

/** Estados permitidos del flujo progresivo de verificación biométrica. */
export type BiometricVerificationStatus =
  | "IDLE"
  | "PASSIVE_VERIFICATION"
  | "APPROVED"
  | "ACTIVE_RETRY_MODAL"
  | "LOCKED_MANUAL_VALIDATION"
  | "SUBMITTING_N8N_REVIEW"
  | "PERMANENT_LOCK_MAIL_REQUIRED";

/** Fotograma efímero obtenido de una cámara para una única validación. */
export interface BiometricCapturePayload {
  attempt: "passive" | "active";
  capturedAt: string;
  imageDataUrl: string;
  mimeType: "image/jpeg";
}

/** Carga de llamada única para la verificación de identidad y gesto por el agente IA en n8n. */
export interface N8nSingleShotPayload {
  event: "n8n_single_shot_identity_verification";
  correlationId: string;
  occurredAt: string;
  userId?: string;
  userEmail?: string;
  fullName?: string;
  referencePhoto?: string;
  frontPhoto: string;
  gesturePhoto: string;
  gestureInstruction: string;
}

/** Mensaje intercambiado con el equipo de validación manual. */
export interface ChatMessage {
  id: string;
  sender: "customer" | "validator" | "system";
  body: string;
  createdAt: string;
  attachments: ChatAttachment[];
}

/** Adjunto de imagen permitido en una conversación de validación. */
export interface ChatAttachment {
  id: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
  source: "base64" | "blob";
  data: string | Blob;
}

/** Carga serializable y minimizada lista para enviar al webhook de n8n. */
export interface N8nWebhookPayload {
  event: "manual_biometric_validation_required";
  correlationId: string;
  occurredAt: string;
  verificationStatus: "LOCKED_MANUAL_VALIDATION";
  messages: Array<Omit<ChatMessage, "attachments"> & { attachments: SerializedChatAttachment[] }>;
}

/** Representación JSON de un adjunto de chat. */
export interface SerializedChatAttachment {
  id: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
  source: "base64";
  data: string;
}

const acceptedImageMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;
const maxAttachmentBytes = 5 * 1024 * 1024;
const base64ImagePattern = /^data:(image\/(?:jpeg|png|webp));base64,[A-Za-z0-9+/]*={0,2}$/;

/** Valida imágenes Base64 de chat, con MIME permitido y tamaño máximo de 5 MB. */
export const base64ChatAttachmentSchema = z.object({
  id: z.string().uuid(),
  fileName: z.string().trim().min(1).max(120).regex(/^[\w .()\-]+$/),
  mimeType: z.enum(acceptedImageMimeTypes),
  sizeBytes: z.number().int().positive().max(maxAttachmentBytes),
  source: z.literal("base64"),
  data: z.string().max(Math.ceil(maxAttachmentBytes * 1.37) + 128).regex(base64ImagePattern),
}).superRefine((attachment, context) => {
  const declaredMime = attachment.data.match(/^data:([^;]+);base64,/i)?.[1];
  if (declaredMime !== attachment.mimeType) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "El MIME declarado no coincide con el contenido." });
  }
});

/** Valida imágenes Blob de chat, con MIME permitido y tamaño máximo de 5 MB. */
export const blobChatAttachmentSchema = z.object({
  id: z.string().uuid(),
  fileName: z.string().trim().min(1).max(120).regex(/^[\w .()\-]+$/),
  mimeType: z.enum(acceptedImageMimeTypes),
  sizeBytes: z.number().int().positive().max(maxAttachmentBytes),
  source: z.literal("blob"),
  data: z.custom<Blob>((value) => typeof Blob !== "undefined" && value instanceof Blob, "Se requiere un Blob de imagen."),
}).superRefine((attachment, context) => {
  if (attachment.data.size !== attachment.sizeBytes || attachment.data.type !== attachment.mimeType) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "El Blob no coincide con sus metadatos seguros." });
  }
});

/** Esquema discriminado para todos los adjuntos admitidos por el chat. */
export const chatAttachmentSchema = z.union([base64ChatAttachmentSchema, blobChatAttachmentSchema]);

/** Error base para rechazos o errores en una comprobación biométrica. */
export class BiometricValidationError extends Error {
  public constructor(message: string, public readonly code = "BIOMETRIC_VALIDATION_FAILED") {
    super(message);
    this.name = "BiometricValidationError";
  }
}

/** Error que representa una denegación de permisos o una cámara no disponible. */
export class CameraAccessDeniedError extends Error {
  public constructor(message: string, public readonly code = "CAMERA_ACCESS_DENIED") {
    super(message);
    this.name = "CameraAccessDeniedError";
  }
}

/** Error para impedir que una transacción avance fuera de un estado aprobado. */
export class FinancialTransactionError extends Error {
  public constructor(message: string, public readonly code = "FINANCIAL_TRANSACTION_REJECTED") {
    super(message);
    this.name = "FinancialTransactionError";
  }
}
