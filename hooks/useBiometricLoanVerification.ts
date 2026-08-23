"use client";

import * as React from "react";
import {
  BiometricCapturePayload,
  BiometricValidationError,
  BiometricVerificationStatus,
  CameraAccessDeniedError,
  ChatMessage,
  FinancialTransactionError,
  N8nWebhookPayload,
  SerializedChatAttachment,
  chatAttachmentSchema,
} from "@/types/biometrics";

const PASSIVE_CAPTURE_TIMEOUT_MS = 1_000;
const ACTIVE_CAPTURE_TIMEOUT_MS = 5_000;
const CAMERA_PERMISSION_TIMEOUT_MS = 15_000;

/** Dependencias configurables del flujo para integrar el proveedor KYC y n8n. */
export interface UseBiometricLoanVerificationOptions {
  /** Valida el fotograma en un servicio KYC de confianza; nunca debe registrar la imagen. */
  verifyCapture: (payload: BiometricCapturePayload) => Promise<{ approved: boolean }>;
  /** Se ejecuta solamente tras la aprobación biométrica, para originar el préstamo. */
  onApproved: () => Promise<void>;
  /** Webhook HTTPS opcional para crear un caso de revisión humana en n8n. */
  n8nWebhookUrl?: string;
  /** Datos opcionales del usuario logueado para la llamada única a n8n. */
  userEmail?: string;
  fullName?: string;
  referencePhoto?: string;
}

/** API expuesta por el flujo biométrico progresivo. */
export interface BiometricLoanVerificationController {
  status: BiometricVerificationStatus;
  activeStream: MediaStream | null;
  messages: ChatMessage[];
  isProcessing: boolean;
  lockReason: string | null;
  /** Inicia la captura silenciosa y procesa el préstamo si la validación es positiva. */
  startPassiveVerification: () => Promise<void>;
  /** Inicia la cámara visible del reintento guiado. */
  startActiveCamera: () => Promise<void>;
  /** Captura el fotograma visible, lo valida y bloquea la cuenta ante un segundo rechazo. */
  submitActiveRetry: () => Promise<void>;
  /** Envía en 1 solo llamado las fotos de frente y gesto para verificación con Agente IA en n8n y Rekognition. */
  submitSingleShotReview: (frontPhoto: string, gesturePhoto: string, gestureInstruction?: string) => Promise<void>;
  /** Detiene inmediatamente la cámara de reintento y libera sus pistas. */
  stopActiveCamera: () => void;
  /** Agrega un mensaje validado al caso de revisión manual. */
  sendChatMessage: (body: string, attachments?: ChatMessage["attachments"]) => void;
  /** Devuelve la carga JSON sanitizada apta para un webhook de n8n. */
  exportN8nPayload: () => N8nWebhookPayload | null;
}

/** Registra eventos técnicos sin biometría, PII, importes ni datos de tarjetas. */
function secureLog(event: string, code?: string): void {
  console.info(JSON.stringify({ component: "biometric-loan-verification", event, code, at: new Date().toISOString() }));
}

function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

function timeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new BiometricValidationError("La captura biométrica excedió el tiempo permitido.", "CAPTURE_TIMEOUT")), milliseconds);
    promise.then((value) => { window.clearTimeout(timer); resolve(value); }, (error: unknown) => { window.clearTimeout(timer); reject(error); });
  });
}

function createMessage(sender: ChatMessage["sender"], body: string): ChatMessage {
  return { id: crypto.randomUUID(), sender, body, createdAt: new Date().toISOString(), attachments: [] };
}

/** Convierte una excepción del navegador a un error seguro para la interfaz. */
function normalizeCameraError(error: unknown): Error {
  if (error instanceof BiometricValidationError) return error;
  if (error instanceof DOMException && ["NotAllowedError", "NotFoundError", "NotReadableError", "SecurityError"].includes(error.name)) {
    return new CameraAccessDeniedError("No fue posible acceder a la cámara para validar la operación.", error.name);
  }
  return new BiometricValidationError("No fue posible completar la verificación biométrica.");
}

async function waitForVideo(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;
  await new Promise<void>((resolve, reject) => {
    const onReady = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new BiometricValidationError("No se pudo leer el video de la cámara.")); };
    const cleanup = () => { video.removeEventListener("loadeddata", onReady); video.removeEventListener("error", onError); };
    video.addEventListener("loadeddata", onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}

async function captureFrame(stream: MediaStream): Promise<string> {
  const video = document.createElement("video");
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("aria-hidden", "true");
  video.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none";
  document.body.appendChild(video);
  try {
    video.srcObject = stream;
    await video.play();
    await waitForVideo(video);
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(video.videoWidth || 640, 640);
    canvas.height = Math.min(video.videoHeight || 480, 480);
    const context = canvas.getContext("2d", { willReadFrequently: false });
    if (!context) throw new BiometricValidationError("No se pudo crear el contexto de captura.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    video.pause();
    video.srcObject = null;
    video.remove();
  }
}

function toSerializableAttachment(attachment: ChatMessage["attachments"][number]): SerializedChatAttachment | null {
  if (attachment.source !== "base64") return null;
  return { id: attachment.id, fileName: attachment.fileName, mimeType: attachment.mimeType, sizeBytes: attachment.sizeBytes, source: "base64", data: attachment.data as string };
}

/** Gestiona captura efímera, reintento guiado, validación n8n en 1 llamado y bloqueo definitivo. */
export function useBiometricLoanVerification(options: UseBiometricLoanVerificationOptions): BiometricLoanVerificationController {
  const [status, setStatus] = React.useState<BiometricVerificationStatus>("IDLE");
  const [activeStream, setActiveStream] = React.useState<MediaStream | null>(null);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [lockReason, setLockReason] = React.useState<string | null>(null);
  const activeStreamRef = React.useRef<MediaStream | null>(null);
  const correlationIdRef = React.useRef<string | null>(null);

  const stopActiveCamera = React.useCallback(() => {
    stopStream(activeStreamRef.current);
    activeStreamRef.current = null;
    setActiveStream(null);
  }, []);

  React.useEffect(() => () => stopActiveCamera(), [stopActiveCamera]);

  const lockForManualValidation = React.useCallback(() => {
    stopActiveCamera();
    const correlationId = crypto.randomUUID();
    correlationIdRef.current = correlationId;
    const initialMessage = createMessage(
      "system",
      "Se requiere verificación de seguridad con Agente IA. Por favor capturá en vivo: 1) Foto de tu rostro de frente y 2) Foto realizando el gesto de prueba (ej. Tapándote un ojo)."
    );
    setMessages([initialMessage]);
    setStatus("LOCKED_MANUAL_VALIDATION");
    secureLog("manual_validation_locked");
  }, [stopActiveCamera]);

  const validate = React.useCallback(async (attempt: BiometricCapturePayload["attempt"], stream: MediaStream) => {
    const imageDataUrl = await timeout(captureFrame(stream), attempt === "passive" ? PASSIVE_CAPTURE_TIMEOUT_MS : ACTIVE_CAPTURE_TIMEOUT_MS);
    return options.verifyCapture({ attempt, capturedAt: new Date().toISOString(), imageDataUrl, mimeType: "image/jpeg" });
  }, [options]);

  const startPassiveVerification = React.useCallback(async () => {
    if (status === "LOCKED_MANUAL_VALIDATION" || status === "PERMANENT_LOCK_MAIL_REQUIRED" || isProcessing) {
      throw new FinancialTransactionError("La cuenta requiere verificación antes de operar.");
    }
    setStatus("PASSIVE_VERIFICATION");
    setIsProcessing(true);
    let stream: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new CameraAccessDeniedError("Este navegador no permite el uso de cámara.", "MEDIA_DEVICES_UNAVAILABLE");
      const requested = navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      let cameraTimer: number | undefined;
      try {
        stream = await Promise.race([
          requested,
          new Promise<MediaStream>((_, reject) => { cameraTimer = window.setTimeout(() => reject(new BiometricValidationError("La cámara tardó demasiado en responder.", "CAMERA_TIMEOUT")), CAMERA_PERMISSION_TIMEOUT_MS); }),
        ]);
      } catch (error) {
        requested.then(stopStream).catch(() => undefined);
        throw error;
      } finally {
        if (cameraTimer !== undefined) window.clearTimeout(cameraTimer);
      }
      const result = await validate("passive", stream);
      if (!result.approved) throw new BiometricValidationError("El control pasivo no fue aprobado.", "PASSIVE_REJECTED");
      await options.onApproved();
      setStatus("APPROVED");
      secureLog("passive_approved");
    } catch (error) {
      const normalized = normalizeCameraError(error);
      secureLog("passive_failed", (normalized as { code?: string }).code);
      setStatus("ACTIVE_RETRY_MODAL");
    } finally {
      stopStream(stream);
      setIsProcessing(false);
    }
  }, [isProcessing, options, status, validate]);

  const startActiveCamera = React.useCallback(async () => {
    if (status !== "ACTIVE_RETRY_MODAL") return;
    try {
      stopActiveCamera();
      if (!navigator.mediaDevices?.getUserMedia) throw new CameraAccessDeniedError("Este navegador no permite el uso de cámara.", "MEDIA_DEVICES_UNAVAILABLE");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      activeStreamRef.current = stream;
      setActiveStream(stream);
    } catch (error) {
      secureLog("active_camera_failed", (normalizeCameraError(error) as { code?: string }).code);
      await lockForManualValidation();
    }
  }, [lockForManualValidation, status, stopActiveCamera]);

  const submitActiveRetry = React.useCallback(async () => {
    const stream = activeStreamRef.current;
    if (!stream || isProcessing) return;
    setIsProcessing(true);
    try {
      const result = await validate("active", stream);
      if (!result.approved) throw new BiometricValidationError("El control activo no fue aprobado.", "ACTIVE_REJECTED");
      stopActiveCamera();
      await options.onApproved();
      setStatus("APPROVED");
      secureLog("active_approved");
    } catch (error) {
      secureLog("active_failed", (normalizeCameraError(error) as { code?: string }).code);
      await lockForManualValidation();
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, lockForManualValidation, options, stopActiveCamera, validate]);

  const submitSingleShotReview = React.useCallback(async (
    frontPhoto: string,
    gesturePhoto: string,
    gestureInstruction = "Foto tapándote un ojo"
  ) => {
    if (status !== "LOCKED_MANUAL_VALIDATION" || isProcessing) return;
    setIsProcessing(true);
    setStatus("SUBMITTING_N8N_REVIEW");

    try {
      const response = await fetch("/api/biometrics/n8n/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          correlationId: correlationIdRef.current || crypto.randomUUID(),
          userEmail: options.userEmail,
          fullName: options.fullName,
          referencePhoto: options.referencePhoto,
          frontPhoto,
          gesturePhoto,
          gestureInstruction,
        }),
      });

      const result = await response.json().catch(() => null);

      if (response.ok && result?.approved) {
        await options.onApproved();
        setStatus("APPROVED");
        secureLog("single_shot_n8n_approved");
      } else {
        const reason = result?.reason || "La verificación de identidad o el gesto de prueba no pudieron ser validados.";
        setLockReason(reason);
        setStatus("PERMANENT_LOCK_MAIL_REQUIRED");
        secureLog("single_shot_n8n_rejected_permanently");
      }
    } catch (error) {
      console.error("Error procesando verificación en 1 llamado:", error);
      setLockReason("Fallo de comunicación con la plataforma de verificación.");
      setStatus("PERMANENT_LOCK_MAIL_REQUIRED");
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, options, status]);

  const sendChatMessage = React.useCallback((body: string, attachments: ChatMessage["attachments"] = []) => {
    if (status !== "LOCKED_MANUAL_VALIDATION") return;
    const cleanBody = body.trim().slice(0, 1_000);
    if (!cleanBody && attachments.length === 0) return;
    const safeAttachments = attachments.filter((attachment) => chatAttachmentSchema.safeParse(attachment).success);
    const message = { ...createMessage("customer", cleanBody), attachments: safeAttachments };
    setMessages((current) => [...current, message]);
  }, [status]);

  const exportN8nPayload = React.useCallback((): N8nWebhookPayload | null => {
    if (status !== "LOCKED_MANUAL_VALIDATION" || !correlationIdRef.current) return null;
    return { event: "manual_biometric_validation_required", correlationId: correlationIdRef.current, occurredAt: new Date().toISOString(), verificationStatus: "LOCKED_MANUAL_VALIDATION", messages: messages.map((message) => ({ ...message, attachments: message.attachments.map(toSerializableAttachment).filter((item): item is SerializedChatAttachment => item !== null) })) };
  }, [messages, status]);

  return { status, activeStream, messages, isProcessing, lockReason, startPassiveVerification, startActiveCamera, submitActiveRetry, submitSingleShotReview, stopActiveCamera, sendChatMessage, exportN8nPayload };
}
