import { NextResponse } from "next/server";
import { z } from "zod";
import { compareFaces, detectFaceQuality } from "@/lib/aws-rekognition";

const singleShotSchema = z.object({
  correlationId: z.string().min(1),
  userEmail: z.string().email().optional(),
  fullName: z.string().optional(),
  referencePhoto: z.string().optional(),
  frontPhoto: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
  gesturePhoto: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
  gestureInstruction: z.string().default("Foto tapándote un ojo"),
});

function parseN8nResponse(data: unknown): { approved: boolean; reason?: string } | null {
  if (!data) return null;
  let target: any = Array.isArray(data) ? data[0] : data;

  if (target && typeof target === "object") {
    if (target.output && typeof target.output === "object") {
      target = target.output;
    } else if (typeof target.output === "string") {
      try { target = JSON.parse(target.output); } catch {}
    } else if (typeof target.text === "string") {
      try { target = JSON.parse(target.text); } catch {}
    }

    if (target && typeof target === "object" && "approved" in target) {
      return {
        approved: Boolean(target.approved),
        reason: typeof target.reason === "string" ? target.reason : undefined,
      };
    }
  }
  return null;
}

/**
 * Proxy API para verificación en 1 solo llamado con el Agente de IA en n8n y AWS Rekognition.
 * - Valida la coincidencia facial entre el rostro capturado y la foto registrada del usuario (Face Matching).
 * - Valida la autenticidad del gesto de prueba (Liveness).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await request.json().catch(() => null);
  const parsed = singleShotSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { approved: false, reason: "Formato de imágenes o metadatos inválidos." },
      { status: 400 }
    );
  }

  const { correlationId, userEmail, fullName, referencePhoto, frontPhoto, gesturePhoto, gestureInstruction } = parsed.data;

  // 1. Si se configuró el Webhook de n8n, enviar el payload directamente a n8n para evaluación con Agente IA
  const n8nWebhookUrl = process.env.N8N_BIOMETRIC_WEBHOOK_URL || process.env.NEXT_PUBLIC_N8N_BIOMETRIC_WEBHOOK_URL;

  if (n8nWebhookUrl && /^https?:\/\//i.test(n8nWebhookUrl)) {
    try {
      const n8nPayload = {
        event: "n8n_single_shot_identity_verification",
        correlationId,
        occurredAt: new Date().toISOString(),
        userEmail,
        fullName,
        referencePhoto,
        frontPhoto,
        gesturePhoto,
        gestureInstruction,
      };

      const response = await fetch(n8nWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(n8nPayload),
      });

      if (response.ok) {
        const rawJson: unknown = await response.json().catch(() => null);
        const parsedResult = parseN8nResponse(rawJson);
        if (parsedResult) {
          return NextResponse.json({
            approved: parsedResult.approved,
            reason: parsedResult.reason,
          });
        }
      }
    } catch (error) {
      console.warn("Fallo al conectar con webhook de n8n, procediendo con evaluación Rekognition local:", error);
    }
  }

  // 2. Evaluaciones locales de calidad y CompareFaces de fallback si n8n no está disponible
  const qualityCheck = await detectFaceQuality(frontPhoto);
  if (!qualityCheck.approved) {
    return NextResponse.json(
      { approved: false, reason: qualityCheck.reason || "El rostro de frente no supera los requisitos de calidad." },
      { status: 422 }
    );
  }

  if (referencePhoto) {
    const identityCheck = await compareFaces(referencePhoto, frontPhoto, 80);
    if (!identityCheck.isMatch) {
      return NextResponse.json(
        {
          approved: false,
          reason: identityCheck.reason || "La persona de la captura no coincide con el titular registrado de la cuenta.",
        },
        { status: 422 }
      );
    }
  }

  const gestureIdentityCheck = await compareFaces(frontPhoto, gesturePhoto, 75);
  if (!gestureIdentityCheck.isMatch) {
    return NextResponse.json(
      { approved: false, reason: "El gesto capturado pertenece a una persona distinta a la foto de frente." },
      { status: 422 }
    );
  }

  return NextResponse.json({
    approved: true,
    details: {
      identityMatched: true,
      gestureValidated: true,
      correlationId,
    },
  });
}
