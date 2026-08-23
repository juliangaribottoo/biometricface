"use client";

import * as React from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  Loader2,
  LockKeyhole,
  Mail,
  RefreshCw,
  ShieldAlert,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { BiometricLoanVerificationController } from "@/hooks/useBiometricLoanVerification";

export interface BiometricVerificationModalProps {
  verification: BiometricLoanVerificationController;
}

const CAPTURE_SIZE = 480;
const JPEG_QUALITY = 0.85;

export function BiometricVerificationModal({ verification }: BiometricVerificationModalProps) {
  const retryVideoRef = React.useRef<HTMLVideoElement>(null);
  const liveVideoRef = React.useRef<HTMLVideoElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const cameraStreamRef = React.useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [frontPhoto, setFrontPhoto] = React.useState<string | null>(null);
  const [gesturePhoto, setGesturePhoto] = React.useState<string | null>(null);
  const [activeStep, setActiveStep] = React.useState<"front" | "gesture">("front");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const isActiveRetry = verification.status === "ACTIVE_RETRY_MODAL";
  const isLockedManual = verification.status === "LOCKED_MANUAL_VALIDATION";
  const isSubmittingN8n = verification.status === "SUBMITTING_N8N_REVIEW";
  const isPermanentLock = verification.status === "PERMANENT_LOCK_MAIL_REQUIRED";

  // Inicialización de cámara activa para el modal guiado simple
  React.useEffect(() => {
    if (!isActiveRetry) return;
    void verification.startActiveCamera();
    return () => verification.stopActiveCamera();
  }, [isActiveRetry, verification.startActiveCamera, verification.stopActiveCamera]);

  React.useEffect(() => {
    const video = retryVideoRef.current;
    if (!video || !verification.activeStream) return;
    video.srcObject = verification.activeStream;
    void video.play().catch(() => undefined);
    return () => {
      video.srcObject = null;
    };
  }, [verification.activeStream]);

  // Inicialización de cámara en vivo para la validación en 2 pasos
  const stopLiveCamera = React.useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startLiveCamera = React.useCallback(async () => {
    setCameraError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Este navegador no soporta el uso de cámara.");
      return;
    }

    try {
      stopLiveCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });

      cameraStreamRef.current = stream;
      setCameraActive(true);

      // Esperar a que el video ref se monte si aún no lo estaba
      setTimeout(async () => {
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          await liveVideoRef.current.play().catch(() => undefined);
        }
      }, 50);
    } catch (err) {
      stopLiveCamera();
      setCameraError("No se pudo iniciar la cámara en vivo. Permití el acceso para continuar.");
    }
  }, [stopLiveCamera]);

  React.useEffect(() => {
    if (isLockedManual) {
      void startLiveCamera();
    } else {
      stopLiveCamera();
    }
    return () => stopLiveCamera();
  }, [isLockedManual, startLiveCamera, stopLiveCamera]);

  function captureLivePhoto(step: "front" | "gesture") {
    const video = liveVideoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;

    canvas.width = CAPTURE_SIZE;
    canvas.height = CAPTURE_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const videoSize = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - videoSize) / 2;
    const sy = (video.videoHeight - videoSize) / 2;

    ctx.translate(CAPTURE_SIZE, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, videoSize, videoSize, 0, 0, CAPTURE_SIZE, CAPTURE_SIZE);

    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);

    if (step === "front") {
      setFrontPhoto(dataUrl);
      setActiveStep("gesture");
    } else {
      setGesturePhoto(dataUrl);
    }
    setErrorMessage(null);
  }

  async function handleSubmitReview() {
    if (!frontPhoto || !gesturePhoto) {
      setErrorMessage("Por favor capturá ambas fotos con la cámara para proceder.");
      return;
    }
    stopLiveCamera();
    setErrorMessage(null);
    await verification.submitSingleShotReview(
      frontPhoto,
      gesturePhoto,
      "Foto 1: Rostro de frente | Foto 2: Gesto tapándose un ojo"
    );
  }

  // 1. Bloqueo permanente definitivo por seguridad (solicitud de reactivación por mail)
  if (isPermanentLock) {
    return (
      <section
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 p-5 backdrop-blur-xl"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="permanent-lock-title"
      >
        <div className="w-full max-w-md rounded-3xl border border-red-500/30 bg-surface-card p-6 text-center shadow-premium">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-500/15 text-red-400">
            <ShieldAlert className="h-8 w-8" />
          </div>

          <h2 id="permanent-lock-title" className="mt-4 text-xl font-bold text-white">
            Cuenta Bloqueada por Seguridad
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {verification.lockReason ||
              "No fue posible validar la coincidencia del rostro con la cuenta o el gesto de prueba."}
          </p>

          <div className="mt-5 rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-left">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              ¿Cómo reactivar tu cuenta?
            </p>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Por protocolo de seguridad bancaria, la cuenta requiere verificación asistida. Enviá un correo a nuestro equipo con el asunto &quot;Reactivación de cuenta&quot;.
            </p>
          </div>

          <div className="mt-6">
            <a
              href="mailto:soporte@novabank.com?subject=Solicitud%20de%20Reactivaci%C3%B3n%20de%20Cuenta&body=Hola%20equipo%20de%20soporte,%20solicito%20la%20reactivaci%C3%B3n%20de%20mi%20cuenta."
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:bg-red-500"
            >
              <Mail className="h-4 w-4" />
              Contactar a soporte por Email
            </a>
          </div>
        </div>
      </section>
    );
  }

  // 2. Modal de 1 solo llamado a n8n con Cámara en Vivo (Fotos de frente + Gesto)
  if (isLockedManual || isSubmittingN8n) {
    return (
      <section
        className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="manual-validation-title"
      >
        <div className="w-full max-w-lg rounded-3xl border border-amber-400/30 bg-surface-card p-6 shadow-premium">
          <div className="flex items-start gap-3 border-b border-white/10 pb-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-amber-300">
              <LockKeyhole className="h-5 w-5" />
            </span>
            <div>
              <h2 id="manual-validation-title" className="font-semibold text-white">
                Verificación de Identidad con Cámara en Vivo
              </h2>
              <p className="text-xs text-slate-400">
                Se requiere capturar en vivo tu rostro y un gesto de prueba (sin subir archivos).
              </p>
            </div>
          </div>

          {isSubmittingN8n ? (
            <div className="my-8 flex flex-col items-center justify-center text-center space-y-4 py-8">
              <Loader2 className="h-10 w-10 animate-spin text-brand-400" />
              <div>
                <p className="text-sm font-medium text-white">
                  Verificando identidad con Agente IA y AWS Rekognition...
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Comparando el rostro con la cuenta de perfil y validando el gesto de prueba.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Visor de cámara en vivo */}
              <div className="relative mx-auto aspect-[4/3] w-full max-w-[340px] overflow-hidden rounded-2xl border border-white/10 bg-black">
                <video
                  ref={liveVideoRef}
                  muted
                  playsInline
                  className="h-full w-full scale-x-[-1] object-cover"
                />

                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-400 p-4 text-center">
                    <Camera className="h-6 w-6 text-slate-500" />
                    <span>{cameraError || "Iniciando cámara en vivo…"}</span>
                    {cameraError && (
                      <Button type="button" variant="outline" size="sm" onClick={() => void startLiveCamera()}>
                        Reintentar cámara
                      </Button>
                    )}
                  </div>
                )}

                {/* Instrucción visual sobre el visor */}
                {cameraActive && (
                  <div className="absolute top-2 left-2 right-2 flex justify-between items-center rounded-xl bg-black/60 px-3 py-1.5 backdrop-blur">
                    <span className="text-[11px] font-medium text-amber-300 flex items-center gap-1">
                      {activeStep === "front" ? (
                        <>
                          <User className="h-3.5 w-3.5" /> Paso 1: Mirá de frente
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" /> Paso 2: Tapate 1 ojo
                        </>
                      )}
                    </span>
                    <span className="text-[10px] text-slate-400">Cámara en directo</span>
                  </div>
                )}
              </div>

              <canvas ref={canvasRef} className="hidden" />

              {/* Botones de captura en vivo */}
              <div className="flex gap-2 justify-center">
                <Button
                  type="button"
                  variant={activeStep === "front" ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => captureLivePhoto("front")}
                  disabled={!cameraActive}
                >
                  <Camera className="h-4 w-4" />
                  {frontPhoto ? "Repetir Foto 1 (Frente)" : "📸 Paso 1: Capturar Foto 1 (Rostro de frente) en vivo"}
                </Button>

                <Button
                  type="button"
                  variant={activeStep === "gesture" ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => captureLivePhoto("gesture")}
                  disabled={!cameraActive}
                >
                  <Eye className="h-4 w-4" />
                  {gesturePhoto ? "Repetir Foto 2 (Gesto)" : "👁️ Paso 2: Capturar Foto 2 (Gesto tapándote 1 ojo) en vivo"}
                </Button>
              </div>

              {/* Thumbnails de fotos en vivo tomadas */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2 text-center">
                  <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
                    <span>1. Rostro de frente</span>
                    {frontPhoto && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                  </div>
                  {frontPhoto ? (
                    <img src={frontPhoto} alt="Foto 1 capturada" className="h-20 w-full object-cover rounded-lg border border-emerald-500/40" />
                  ) : (
                    <div className="h-20 w-full rounded-lg border border-dashed border-white/10 flex items-center justify-center text-[10px] text-slate-500">
                      Pendiente captura
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2 text-center">
                  <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
                    <span>2. Tapándote 1 ojo</span>
                    {gesturePhoto && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                  </div>
                  {gesturePhoto ? (
                    <img src={gesturePhoto} alt="Foto 2 capturada" className="h-20 w-full object-cover rounded-lg border border-emerald-500/40" />
                  ) : (
                    <div className="h-20 w-full rounded-lg border border-dashed border-white/10 flex items-center justify-center text-[10px] text-slate-500">
                      Pendiente captura
                    </div>
                  )}
                </div>
              </div>

              {errorMessage && (
                <div className="flex items-center gap-2 rounded-xl bg-red-500/10 p-3 text-xs font-medium text-red-400">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <Button
                type="button"
                className="w-full"
                size="lg"
                onClick={() => void handleSubmitReview()}
                disabled={!frontPhoto || !gesturePhoto || isSubmittingN8n}
              >
                <CheckCircle2 className="h-4 w-4" />
                Enviar a validación IA (1 llamado)
              </Button>
            </div>
          )}
        </div>
      </section>
    );
  }

  // 3. Modal de reintento activo con cámara visible
  return (
    <Dialog open={isActiveRetry} onClose={() => undefined} title="Confirmá tu identidad" className="max-w-md">
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-slate-400">
          Ubicá tu rostro dentro del encuadre, con buena luz y sin cubrirlo. La imagen se usa solo para esta validación.
        </p>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black">
          <video ref={retryVideoRef} muted playsInline className="h-full w-full object-cover" aria-label="Vista previa de cámara" />
          {!verification.activeStream && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-slate-400">
              <Camera className="h-6 w-6" />
              Preparando cámara…
            </div>
          )}
        </div>
        <Button
          className="w-full"
          size="lg"
          onClick={() => void verification.submitActiveRetry()}
          isLoading={verification.isProcessing}
          disabled={!verification.activeStream}
        >
          Validar y continuar
        </Button>
      </div>
    </Dialog>
  );
}
