"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sun,
  VideoOff,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ALLOWED_FACIAL_IMAGE_MIME,
  MAX_FACIAL_IMAGE_BYTES,
  getBase64ImageSizeInBytes,
} from "@/lib/validations";
import { initAmplifyClient } from "@/lib/amplify-config";

/**
 * Estados posibles del ciclo de vida de la cámara.
 * - idle: todavía no se pidió permiso (pantalla de consentimiento).
 * - requesting: se está esperando la respuesta del navegador.
 * - streaming: la cámara está activa y transmitiendo.
 * - captured: ya se tomó la foto; el stream está apagado.
 * - verifying: la foto está siendo analizada por AWS Rekognition.
 * - denied: el usuario rechazó el permiso.
 * - not-found: no se detectó ningún dispositivo de cámara.
 * - unsupported: el navegador no soporta la MediaDevices API.
 * - error: cualquier otro error inesperado al iniciar el stream.
 */
type CaptureState =
  | "idle"
  | "requesting"
  | "streaming"
  | "captured"
  | "verifying"
  | "denied"
  | "not-found"
  | "unsupported"
  | "error";

interface FacialCaptureProps {
  /** Data URL (Base64) ya confirmada por el usuario, o null si no hay ninguna. */
  value: string | null;
  /** Se dispara cuando el usuario confirma una captura válida por AWS Rekognition. */
  onCapture: (dataUrl: string) => void;
  /** Se dispara cuando el usuario descarta la foto confirmada para repetirla. */
  onClear: () => void;
  errorMessage?: string;
}

const CAPTURE_SIZE = 480; // Lienzo cuadrado para el snapshot final.
const JPEG_QUALITY = 0.85;
const BRIGHTNESS_SAMPLE_MS = 700;
const LOW_LIGHT_THRESHOLD = 70; // Escala 0-255 sobre el promedio de luminancia.

export function FacialCapture({ value, onCapture, onClear, errorMessage }: FacialCaptureProps) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const brightnessIntervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  const [state, setState] = React.useState<CaptureState>(value ? "captured" : "idle");
  const [previewDataUrl, setPreviewDataUrl] = React.useState<string | null>(value);
  const [captureError, setCaptureError] = React.useState<string | null>(null);
  const [lowLight, setLowLight] = React.useState(false);
  const [rekognitionSuccess, setRekognitionSuccess] = React.useState(!!value);

  React.useEffect(() => {
    initAmplifyClient();
  }, []);

  /** Apaga estrictamente todos los tracks del MediaStream activo. */
  const stopStream = React.useCallback(() => {
    if (brightnessIntervalRef.current) {
      clearInterval(brightnessIntervalRef.current);
      brightnessIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  React.useEffect(() => {
    return () => stopStream();
  }, [stopStream]);

  function measureBrightness() {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;

    const sampleCanvas = document.createElement("canvas");
    const sampleSize = 32;
    sampleCanvas.width = sampleSize;
    sampleCanvas.height = sampleSize;
    const ctx = sampleCanvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, sampleSize, sampleSize);
    const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

    let total = 0;
    for (let i = 0; i < data.length; i += 4) {
      total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    const average = total / (data.length / 4);
    setLowLight(average < LOW_LIGHT_THRESHOLD);
  }

  async function requestCamera() {
    setCaptureError(null);
    setRekognitionSuccess(false);
    setState("requesting");

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setState("streaming");
      brightnessIntervalRef.current = setInterval(measureBrightness, BRIGHTNESS_SAMPLE_MS);
    } catch (err) {
      stopStream();
      if (err instanceof DOMException) {
        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
          setState("denied");
          return;
        }
        if (err.name === "NotFoundError" || err.name === "OverconstrainedError") {
          setState("not-found");
          return;
        }
      }
      setState("error");
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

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
    stopStream();

    const sizeInBytes = getBase64ImageSizeInBytes(dataUrl);
    if (sizeInBytes > MAX_FACIAL_IMAGE_BYTES) {
      setCaptureError("La imagen capturada superó el tamaño máximo permitido. Probá de nuevo.");
      setState("idle");
      return;
    }
    if (!ALLOWED_FACIAL_IMAGE_MIME.includes("image/jpeg")) {
      setCaptureError("Formato de imagen no soportado.");
      setState("idle");
      return;
    }

    setPreviewDataUrl(dataUrl);
    setState("captured");
    setRekognitionSuccess(false);
  }

  function retake() {
    setPreviewDataUrl(null);
    setCaptureError(null);
    setRekognitionSuccess(false);
    onClear();
    requestCamera();
  }

  async function confirmCapture() {
    if (!previewDataUrl) return;

    setCaptureError(null);
    setState("verifying");

    try {
      const response = await fetch("/api/biometrics/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attempt: "passive",
          capturedAt: new Date().toISOString(),
          imageDataUrl: previewDataUrl,
          mimeType: "image/jpeg",
        }),
      });

      const result = await response.json().catch(() => null);

      if (response.ok && result?.approved) {
        setRekognitionSuccess(true);
        setState("captured");
        onCapture(previewDataUrl);
      } else {
        const errorMsg =
          result?.reason || result?.error || "La verificación facial con AWS Rekognition falló.";
        setCaptureError(errorMsg);
        setRekognitionSuccess(false);
        setState("captured");
      }
    } catch {
      setCaptureError("Error de red al validar la imagen biométrica. Intentá nuevamente.");
      setRekognitionSuccess(false);
      setState("captured");
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative mx-auto flex aspect-square w-full max-w-[280px] items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-black/40">
        {/* Video en vivo */}
        <video
          ref={videoRef}
          muted
          playsInline
          className={cn(
            "h-full w-full scale-x-[-1] object-cover transition-opacity duration-300",
            state === "streaming" ? "opacity-100" : "opacity-0"
          )}
        />

        {/* Óvalo guía visual, visible solo mientras hay stream activo */}
        {state === "streaming" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className={cn(
                "h-[76%] w-[62%] rounded-[50%] border-2 transition-colors duration-300",
                lowLight ? "border-amber-400/70" : "border-emerald-400/70"
              )}
            />
          </div>
        )}

        {/* Preview congelado tras la captura */}
        {(state === "captured" || state === "verifying") && previewDataUrl && (
          <img
            src={previewDataUrl}
            alt="Foto de verificación capturada"
            className="h-full w-full object-cover"
          />
        )}

        {/* Placeholder de consentimiento */}
        {state === "idle" && (
          <div className="flex flex-col items-center gap-2 px-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-500/15 text-brand-300">
              <Camera className="h-6 w-6" />
            </span>
            <p className="text-xs text-slate-400">
              Necesitamos activar tu cámara para validar tu identidad con AWS Rekognition.
            </p>
          </div>
        )}

        {state === "requesting" && (
          <div className="flex flex-col items-center gap-2">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-brand-400" />
            <p className="text-xs text-slate-400">Solicitando acceso a la cámara…</p>
          </div>
        )}

        {state === "verifying" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 backdrop-blur-sm">
            <Loader2 className="h-8 w-8 animate-spin text-brand-400" />
            <p className="text-xs font-medium text-white">Validando con AWS Rekognition…</p>
          </div>
        )}

        {(state === "denied" || state === "not-found" || state === "unsupported" || state === "error") && (
          <div className="flex flex-col items-center gap-2 px-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
              {state === "denied" ? (
                <CameraOff className="h-6 w-6" />
              ) : state === "not-found" ? (
                <VideoOff className="h-6 w-6" />
              ) : (
                <AlertTriangle className="h-6 w-6" />
              )}
            </span>
            <p className="text-xs text-slate-400">{getStateMessage(state)}</p>
          </div>
        )}

        {/* Indicador de luz, solo durante el streaming */}
        <AnimatePresence>
          {state === "streaming" && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={cn(
                "absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium backdrop-blur",
                lowLight ? "bg-amber-500/20 text-amber-300" : "bg-emerald-500/20 text-emerald-300"
              )}
            >
              <Sun className="h-3 w-3" />
              {lowLight ? "Poca luz — acercate a una fuente de luz" : "Iluminación adecuada"}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <canvas ref={canvasRef} className="hidden" />

      {(captureError || errorMessage) && (
        <p className="text-center text-xs font-medium text-red-400" role="alert">
          {captureError || errorMessage}
        </p>
      )}

      {rekognitionSuccess && (
        <p className="text-center text-xs font-medium text-emerald-400">
          ✓ Rostro verificado exitosamente con AWS Rekognition.
        </p>
      )}

      <div className="flex justify-center gap-3">
        {state === "idle" && (
          <Button type="button" onClick={requestCamera} className="w-full max-w-[280px]">
            <Camera className="h-4 w-4" />
            Activar cámara
          </Button>
        )}

        {state === "requesting" && (
          <Button type="button" variant="secondary" disabled className="w-full max-w-[280px]">
            Conectando…
          </Button>
        )}

        {state === "streaming" && (
          <Button type="button" onClick={capturePhoto} className="w-full max-w-[280px]">
            <Camera className="h-4 w-4" />
            Tomar foto
          </Button>
        )}

        {state === "captured" && (
          <div className="flex w-full max-w-[280px] gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={retake}>
              <RefreshCw className="h-4 w-4" />
              Repetir
            </Button>
            <Button
              type="button"
              className="flex-1"
              onClick={confirmCapture}
              disabled={rekognitionSuccess && previewDataUrl === value}
            >
              <Check className="h-4 w-4" />
              {rekognitionSuccess && previewDataUrl === value ? "Verificado" : "Validar foto"}
            </Button>
          </div>
        )}

        {(state === "denied" || state === "not-found" || state === "unsupported" || state === "error") && (
          <Button type="button" variant="outline" onClick={requestCamera} className="w-full max-w-[280px]">
            <RefreshCw className="h-4 w-4" />
            Reintentar
          </Button>
        )}
      </div>

      <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
        <ShieldCheck className="h-3 w-3 shrink-0" />
        La imagen es validada directamente por AWS Rekognition para la prueba de calidad biométrica.
      </p>
    </div>
  );
}

function getStateMessage(state: CaptureState): string {
  switch (state) {
    case "denied":
      return "Bloqueaste el acceso a la cámara. Habilitalo desde la configuración del navegador para continuar.";
    case "not-found":
      return "No detectamos ninguna cámara conectada a este dispositivo.";
    case "unsupported":
      return "Tu navegador no soporta el acceso a la cámara. Probá con Chrome, Edge o Safari actualizados.";
    default:
      return "No pudimos acceder a la cámara. Revisá los permisos e intentá de nuevo.";
  }
}
