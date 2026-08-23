import { NextResponse } from "next/server";
import { z } from "zod";
import { compareFaces, detectFaceQuality } from "@/lib/aws-rekognition";

const captureSchema = z.object({
  attempt: z.enum(["passive", "active"]).optional(),
  capturedAt: z.string().optional(),
  referencePhoto: z.string().optional(),
  imageDataUrl: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
    .max(7_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]).optional(),
});

/**
 * Valida la calidad biométrica del rostro y la coincidencia con la foto de perfil registrada en la cuenta.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await request.json().catch(() => null);
  const parsed = captureSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { approved: false, error: "Formato de imagen inválido o datos corruptos." },
      { status: 400 }
    );
  }

  const { imageDataUrl, referencePhoto } = parsed.data;

  try {
    // 1. Validar calidad de la imagen capturada (presencia de 1 rostro, nitidez, pose, brillo)
    const result = await detectFaceQuality(imageDataUrl);

    if (!result.approved) {
      return NextResponse.json(
        {
          approved: false,
          reason: result.reason,
          details: result.details,
        },
        {
          status: 422,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    // 2. Si se provee la foto de perfil registrada en la cuenta, comparar la identidad con Rekognition CompareFaces
    if (referencePhoto) {
      const matchResult = await compareFaces(referencePhoto, imageDataUrl, 80);
      if (!matchResult.isMatch) {
        return NextResponse.json(
          {
            approved: false,
            reason: matchResult.reason || "El rostro capturado no coincide con la foto de perfil registrada en la cuenta.",
            details: { isMatch: false, similarity: matchResult.similarity },
          },
          {
            status: 422,
            headers: { "Cache-Control": "no-store" },
          }
        );
      }
    }

    return NextResponse.json(
      {
        approved: true,
        details: result.details,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Error en validación biométrica AWS Rekognition:", error);
    return NextResponse.json(
      { approved: false, error: "Error procesando validación biométrica AWS Rekognition." },
      { status: 502 }
    );
  }
}
