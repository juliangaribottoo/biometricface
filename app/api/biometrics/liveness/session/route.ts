import { NextResponse } from "next/server";
import {
  createLivenessSession,
  getLivenessSessionResults,
} from "@/lib/aws-rekognition";

/**
 * Endpoint para gestionar sesiones de AWS Rekognition Face Liveness.
 * POST: Inicializa una nueva sesión de prueba de vida activa y retorna el sessionId.
 * GET: Consulta los resultados de una sesión mediante ?sessionId=xxx.
 */
export async function POST(): Promise<NextResponse> {
  try {
    const sessionId = await createLivenessSession();
    return NextResponse.json({ sessionId }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Error al crear sesión Face Liveness:", error);
    return NextResponse.json(
      { error: "No se pudo iniciar la sesión de prueba de vida biométrica." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("sessionId");

  if (!sessionId) {
    return NextResponse.json(
      { error: "Se requiere el parámetro sessionId." },
      { status: 400 }
    );
  }

  try {
    const result = await getLivenessSessionResults(sessionId);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Error al consultar resultado de Face Liveness:", error);
    return NextResponse.json(
      { error: "No se pudo consultar el resultado de la prueba de vida." },
      { status: 500 }
    );
  }
}
